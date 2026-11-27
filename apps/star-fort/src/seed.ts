import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { DOMAIN_NAMES } from './domain/config';
import type { ControlStatus, Schema } from './model';

function dayOffset(now: Date, daysDelta: number): string {
  return new Date(now.getTime() + daysDelta * 86_400_000).toISOString().slice(0, 10);
}

const DOMAIN_CODES = ['IAM', 'NET', 'DAT', 'END', 'LOG', 'SUP'];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const now = ctx.now;
  const domainRepo = store.repo('ControlDomain');
  const controlRepo = store.repo('Control');
  const sprintRepo = store.repo('Sprint');
  const itemRepo = store.repo('SprintItem');
  const snapRepo = store.repo('ScoreSnapshot');

  // 6 domains (bastions)
  const domains = [];
  for (let i = 0; i < DOMAIN_NAMES.length; i++) {
    const d = await domainRepo.create({
      name: DOMAIN_NAMES[i],
      targetPct: 80,
      sortOrder: i + 1,
    });
    domains.push(d);
  }

  // 48 controls (8 per domain):
  // - Domain 5 (Supply Chain) is under the 50% floor (~38%)
  // - 2 exceptions (1 expiring in 9 days, 1 expiring in 45 days)
  // - Mix of done, in_sprint, todo, blocked
  const owners = [
    { sub: 'demo-owner', name: 'Devon Park' },
    { sub: 'demo-owner2', name: 'Nadia Okafor' },
    { sub: 'demo-lead', name: 'Clara Vance' },
  ];

  const createdControls = [];
  for (let di = 0; di < domains.length; di++) {
    const dom = domains[di];
    const prefix = DOMAIN_CODES[di];
    const isWeak = di === 5; // Supply Chain under 50% floor

    for (let ci = 0; ci < 8; ci++) {
      const owner = owners[(di + ci) % owners.length];
      const maxPoints = 8 + ((di * 3 + ci * 5) % 14); // 8..21 pts
      const effortHours = 4 + ((di + ci * 3) % 12); // 4..15 hrs
      const exposure = 1 + ((di * 2 + ci) % 5); // 1..5

      let status: ControlStatus = 'todo';
      let currentPoints = 0;
      let evidence: string | null = null;
      let exceptionReason: string | null = null;
      let exceptionUntil: string | null = null;

      if (isWeak) {
        if (ci < 3) {
          status = 'done';
          currentPoints = maxPoints;
          evidence = `Verified ${prefix}-0${ci + 1} in SBOM pipeline`;
        } else if (ci === 3) {
          status = 'in_sprint';
          currentPoints = Math.round(maxPoints * 0.3);
        } else {
          status = 'todo';
          currentPoints = 0;
        }
      } else {
        if (ci < 4) {
          status = 'done';
          currentPoints = maxPoints;
          evidence = `Automated check passed for ${prefix}-0${ci + 1}`;
        } else if (ci === 4) {
          status = 'in_sprint';
          currentPoints = Math.round(maxPoints * 0.4);
        } else if (ci === 5 && di === 0) {
          status = 'exception';
          currentPoints = 0;
          exceptionReason = 'Legacy SSO bridge awaiting Q3 cutover';
          exceptionUntil = dayOffset(now, 9); // Expiring in 9 days
        } else if (ci === 5 && di === 2) {
          status = 'exception';
          currentPoints = 0;
          exceptionReason = 'Partner key rotation window';
          exceptionUntil = dayOffset(now, 45);
        } else if (ci === 7 && di === 1) {
          status = 'blocked';
          currentPoints = Math.round(maxPoints * 0.2);
        } else {
          status = 'todo';
          currentPoints = Math.round(maxPoints * 0.15);
        }
      }

      const c = await controlRepo.create({
        domainId: dom.id,
        code: `${prefix}-0${ci + 1}`,
        title: `${dom.name} control ${ci + 1}: harden posture baseline`,
        maxPoints,
        currentPoints,
        effortHours,
        exposure,
        status,
        ownerSub: owner.sub,
        ownerName: owner.name,
        evidence,
        exceptionReason,
        exceptionUntil,
      });
      createdControls.push(c);
    }
  }

  // 5 sprints of history (4 completed + 1 current fitting capacity)
  const sprints = [];
  for (let s = 4; s >= 0; s--) {
    const sp = await sprintRepo.create({
      label: `Sprint ${26 - s}`,
      startsOn: dayOffset(now, -s * 14 - 7),
      endsOn: dayOffset(now, -s * 14 + 7),
      capacityHours: 48,
      leadSub: 'demo-lead',
    });
    sprints.push(sp);
  }

  // Sprint items: historical closed items for velocity + current sprint items fitting 48h capacity
  const doneControls = createdControls.filter((c) => c.status === 'done');
  for (let si = 0; si < 4; si++) {
    const sp = sprints[si];
    const slice = doneControls.slice(si * 3, si * 3 + 3);
    for (const c of slice) {
      await itemRepo.create({
        sprintId: sp.id,
        controlId: c.id,
        ownerSub: c.ownerSub,
        plannedHours: c.effortHours,
        closedOn: sp.endsOn,
      });
    }
  }

  const currentSprint = sprints[4];
  const inSprintControls = createdControls.filter((c) => c.status === 'in_sprint');
  let usedHours = 0;
  for (const c of inSprintControls) {
    if (usedHours + c.effortHours <= currentSprint.capacityHours) {
      await itemRepo.create({
        sprintId: currentSprint.id,
        controlId: c.id,
        ownerSub: c.ownerSub,
        plannedHours: c.effortHours,
        closedOn: null,
      });
      usedHours += c.effortHours;
    }
  }

  // 60 days of daily score snapshots across 6 domains, with 1 clear regression (> 2 pts drop)
  const baseScores = [72, 68, 70, 66, 64, 38];
  for (let day = 59; day >= 0; day--) {
    const on = dayOffset(now, -day);
    for (let di = 0; di < domains.length; di++) {
      let pct = baseScores[di] - Math.floor(day / 15) * 1.5;
      // Inject a 4.2-point regression on Network Perimeter 3 days ago
      if (di === 1 && day <= 3) {
        pct -= 4.2;
      }
      await snapRepo.create({
        on,
        domainId: domains[di].id,
        pct: Math.round(pct * 10) / 10,
      });
    }
  }
}

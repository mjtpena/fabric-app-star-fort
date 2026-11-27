import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  type Control,
  type ControlDomain,
  type Schema,
  type ScoreSnapshot,
  type Sprint,
  type SprintItem,
} from '../model';
import { parseSnapshotsCsv, type SnapshotCsvResult } from './rules';

export interface StarFortSnapshot {
  domains: ControlDomain[];
  controls: Control[];
  sprints: Sprint[];
  sprintItems: SprintItem[];
  snapshots: ScoreSnapshot[];
}

export async function loadSnapshot(store: DataStore<Schema>): Promise<StarFortSnapshot> {
  const [domains, controls, sprints, sprintItems, snapshots] = await Promise.all([
    store.repo('ControlDomain').list(),
    store.repo('Control').list(),
    store.repo('Sprint').list(),
    store.repo('SprintItem').list(),
    store.repo('ScoreSnapshot').list(),
  ]);
  return {
    domains: [...domains].sort((a, b) => a.sortOrder - b.sortOrder),
    controls: [...controls].sort((a, b) => a.code.localeCompare(b.code)),
    sprints: [...sprints].sort((a, b) => b.startsOn.localeCompare(a.startsOn)),
    sprintItems,
    snapshots: [...snapshots].sort((a, b) => a.on.localeCompare(b.on)),
  };
}

/** Rule 4 (AC1): Close a control with non-empty evidence; sets currentPoints = maxPoints. */
export async function closeControlWithEvidence(
  store: DataStore<Schema>,
  me: Person,
  control: Control,
  evidence: string,
): Promise<Control> {
  if (!me.isAdmin && control.ownerSub !== me.sub) {
    throw new PermissionError('Only the control owner or Security lead can close this control.');
  }
  const trimmed = evidence.trim();
  if (!trimmed) {
    throw new RuleError('Evidence is required to close a control.');
  }
  if (trimmed.length > limits.evidenceMax) {
    throw new RuleError(`Evidence must be at most ${limits.evidenceMax} characters.`);
  }
  return store.repo('Control').update(control.id, {
    status: 'done',
    currentPoints: Math.max(control.currentPoints, control.maxPoints),
    evidence: trimmed,
  });
}

/** Grant or renew a time-boxed exception (Security lead only). */
export async function grantException(
  store: DataStore<Schema>,
  me: Person,
  control: Control,
  reason: string,
  untilIso: string,
): Promise<Control> {
  if (!me.isAdmin) {
    throw new PermissionError('Only the Security lead can grant or renew exceptions.');
  }
  const trimmed = reason.trim();
  if (!trimmed || trimmed.length > limits.exceptionReasonMax) {
    throw new RuleError(`Exception reason must be 1–${limits.exceptionReasonMax} characters.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(untilIso)) {
    throw new RuleError('Exception expiry date must be YYYY-MM-DD.');
  }
  return store.repo('Control').update(control.id, {
    status: 'exception',
    exceptionReason: trimmed,
    exceptionUntil: untilIso,
  });
}

/** Apply a planned sprint selection (Security lead only). */
export async function applySprintPlan(
  store: DataStore<Schema>,
  me: Person,
  sprint: Sprint,
  controlIds: string[],
  allControls: Control[],
): Promise<void> {
  if (!me.isAdmin) {
    throw new PermissionError('Only the Security lead can plan sprints.');
  }
  const controlRepo = store.repo('Control');
  const itemRepo = store.repo('SprintItem');
  const byId = new Map(allControls.map((c) => [c.id, c]));

  for (const cid of controlIds) {
    const c = byId.get(cid);
    if (!c) continue;
    if (c.status === 'todo') {
      await controlRepo.update(c.id, { status: 'in_sprint' });
    }
    await itemRepo.create({
      sprintId: sprint.id,
      controlId: c.id,
      ownerSub: c.ownerSub,
      plannedHours: c.effortHours,
      closedOn: null,
    });
  }
}

/** Import daily score snapshots CSV (`on,domain,pct`), Security lead only. */
export async function importSnapshotsCsv(
  store: DataStore<Schema>,
  me: Person,
  domains: ControlDomain[],
  csvText: string,
): Promise<{ imported: number; parsed: SnapshotCsvResult }> {
  if (!me.isAdmin) {
    throw new PermissionError('Only the Security lead can import score snapshots.');
  }
  const parsed = parseSnapshotsCsv(csvText, domains);
  const repo = store.repo('ScoreSnapshot');
  let imported = 0;
  for (const row of parsed.valid) {
    await repo.create({
      on: row.on,
      domainId: row.domainId,
      pct: row.pct,
    });
    imported += 1;
  }
  return { imported, parsed };
}

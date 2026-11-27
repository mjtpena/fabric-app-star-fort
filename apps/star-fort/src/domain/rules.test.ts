import { describe, expect, it } from 'vitest';

import type { Control, ControlDomain, ScoreSnapshot } from '../model';
import {
  buildTodayAlerts,
  computeDomainScore,
  controlAchievedShare,
  detectRegressions,
  parseSnapshotsCsv,
  planSprint,
  priorityIndex,
} from './rules';

const DOMAINS: ControlDomain[] = [
  { id: 'd1', name: 'Identity & Access', targetPct: 80, sortOrder: 1 },
  { id: 'd2', name: 'Supply Chain', targetPct: 80, sortOrder: 2 },
];

function makeControl(overrides: Partial<Control> = {}): Control {
  return {
    id: 'c1',
    domainId: 'd1',
    code: 'IAM-01',
    title: 'Enforce phishing-resistant MFA',
    maxPoints: 20,
    currentPoints: 10,
    effortHours: 8,
    exposure: 4,
    status: 'todo',
    ownerSub: 'demo-owner',
    ownerName: 'Devon Park',
    evidence: null,
    exceptionReason: null,
    exceptionUntil: null,
    ...overrides,
  };
}

describe('Star Fort domain rules', () => {
  it('Rule 1 (AC4): exceptions above 5% of domain maxPoints do not shrink denominator further', () => {
    // Domain has 100 maxPoints total; 10 points are in exception (> 5% cap = 5 pts).
    // Denominator should shrink by only 5 (to 95), not 10 (to 90).
    const controls: Control[] = [
      makeControl({ id: 'c1', maxPoints: 90, currentPoints: 76, status: 'done' }),
      makeControl({
        id: 'c2',
        maxPoints: 10,
        currentPoints: 0,
        status: 'exception',
        exceptionReason: 'Legacy ERP',
        exceptionUntil: '2026-12-31',
      }),
    ];
    const score = computeDomainScore(DOMAINS[0], controls, '2026-05-01');
    expect(score.excludedExceptionPoints).toBe(5);
    expect(score.cappedExceptionPoints).toBe(5);
    expect(score.effectiveMaxPoints).toBe(95);
    expect(score.pct).toBe(80); // 76 / 95 = 80%
  });

  it('Rule 2 (AC5): priorityIndex and controlAchievedShare agree', () => {
    const c = makeControl({ maxPoints: 20, currentPoints: 5, exposure: 5, effortHours: 10 });
    // remaining = 15, weight[5] = 5, effort = 10 => 75 / 10 = 7.5
    expect(priorityIndex(c)).toBe(7.5);
    expect(controlAchievedShare(c)).toBe(0.25);
  });

  it('Rule 3 (AC2): planned sprint always includes a control from every domain under 50% within capacity', () => {
    const controls: Control[] = [
      // d1 is at 80% (above floor) with a super high priority control
      makeControl({ id: 'c1', domainId: 'd1', maxPoints: 80, currentPoints: 80, status: 'done' }),
      makeControl({ id: 'c2', domainId: 'd1', maxPoints: 20, currentPoints: 0, effortHours: 4, exposure: 5, status: 'todo' }),
      // d2 is at 30% (under 50% floor) with a lower priority control
      makeControl({ id: 'c3', domainId: 'd2', maxPoints: 30, currentPoints: 30, status: 'done' }),
      makeControl({ id: 'c4', domainId: 'd2', maxPoints: 70, currentPoints: 0, effortHours: 12, exposure: 1, status: 'todo' }),
    ];
    const plan = planSprint(DOMAINS, controls, 20, '2026-05-01');
    expect(plan.floorDomainsCovered).toContain('d2');
    expect(plan.selectedControlIds).toContain('c4');
    expect(plan.totalHours).toBeLessThanOrEqual(20);
  });

  it('Rule 4 (AC3): snapshot falling > 2 pts day-on-day raises a regression flag in Today', () => {
    const snapshots: ScoreSnapshot[] = [
      { id: 's1', on: '2026-05-01', domainId: 'd1', pct: 74 },
      { id: 's2', on: '2026-05-02', domainId: 'd1', pct: 70.5 }, // -3.5 pts > 2
    ];
    const flags = detectRegressions(DOMAINS, snapshots);
    expect(flags).toHaveLength(1);
    expect(flags[0].dropPts).toBe(3.5);

    const alerts = buildTodayAlerts(DOMAINS, [], [], [], snapshots, '2026-05-03');
    expect(alerts.some((a) => a.kind === 'regression' && a.domainId === 'd1')).toBe(true);
  });

  it('CSV snapshot parser rejects unknown domain and keeps valid rows', () => {
    const csv = ['on,domain,pct', '2026-05-03,Identity & Access,72.5', '2026-05-03,Unknown Bastion,60'].join('\n');
    const res = parseSnapshotsCsv(csv, DOMAINS);
    expect(res.valid).toHaveLength(1);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].reason).toContain('Unknown domain');
  });
});

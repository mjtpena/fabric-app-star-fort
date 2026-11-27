import type { Control, ControlDomain, ScoreSnapshot, Sprint, SprintItem } from '../model';
import {
  EXCEPTION_CAP,
  EXCEPTION_EXPIRY_WARN_DAYS,
  EXPOSURE_WEIGHT,
  FLOOR_PCT,
  MAX_DOMAIN_SPRINT_SHARE,
  REGRESSION_DROP_PTS,
  VELOCITY_SPRINT_WINDOW,
} from './config';

export interface DomainScoreResult {
  domainId: string;
  domainName: string;
  targetPct: number;
  pct: number;
  currentPoints: number;
  effectiveMaxPoints: number;
  rawMaxPoints: number;
  excludedExceptionPoints: number;
  cappedExceptionPoints: number;
  underFloor: boolean;
}

export interface PostureSummary {
  domains: DomainScoreResult[];
  meanPct: number;
  weakest: DomainScoreResult | null;
  targetPct: number;
}

export interface RegressionFlag {
  domainId: string;
  domainName: string;
  on: string;
  prevPct: number;
  currPct: number;
  dropPts: number;
}

export interface SprintPlanProposal {
  selectedControlIds: string[];
  totalHours: number;
  capacityHours: number;
  floorDomainsCovered: string[];
}

export interface ForecastResult {
  velocityPtsPerSprint: number;
  fastestSprints: number | null;
  slowestSprints: number | null;
  remainingPts: number;
}

export interface TodayAlert {
  id: string;
  domainId?: string;
  controlId?: string;
  title: string;
  detail: string;
  severity: 'bad' | 'warn' | 'info';
  kind: 'floor' | 'regression' | 'expiring_exception' | 'over_capacity';
}

export interface CsvRowError {
  line: number;
  raw: string;
  reason: string;
}

export interface SnapshotCsvResult {
  valid: Array<{ on: string; domainName: string; domainId: string; pct: number }>;
  errors: CsvRowError[];
}

/** Rule 1: Domain score with 5% exception denominator cap (active exceptions only). */
export function computeDomainScore(
  domain: ControlDomain,
  controls: Control[],
  nowIso: string,
): DomainScoreResult {
  const domControls = controls.filter((c) => c.domainId === domain.id);
  const rawMaxPoints = round2(domControls.reduce((s, c) => s + c.maxPoints, 0));
  const nowDay = nowIso.slice(0, 10);

  let activeExceptionPts = 0;
  let currentPoints = 0;
  for (const c of domControls) {
    const isActiveException =
      c.status === 'exception' && (!c.exceptionUntil || c.exceptionUntil.slice(0, 10) >= nowDay);
    if (isActiveException) {
      activeExceptionPts += c.maxPoints;
    } else {
      currentPoints += c.currentPoints;
    }
  }

  const maxAllowedExclusion = round2(rawMaxPoints * EXCEPTION_CAP);
  const excludedExceptionPoints = round2(Math.min(activeExceptionPts, maxAllowedExclusion));
  const cappedExceptionPoints = round2(Math.max(0, activeExceptionPts - maxAllowedExclusion));
  const effectiveMaxPoints = round2(Math.max(1, rawMaxPoints - excludedExceptionPoints));
  const pct = rawMaxPoints > 0 ? round2((currentPoints / effectiveMaxPoints) * 100) : 100;

  return {
    domainId: domain.id,
    domainName: domain.name,
    targetPct: domain.targetPct,
    pct: Math.min(100, pct),
    currentPoints: round2(currentPoints),
    effectiveMaxPoints,
    rawMaxPoints,
    excludedExceptionPoints,
    cappedExceptionPoints,
    underFloor: pct < FLOOR_PCT,
  };
}

/** Compute overall posture: mean and weakest domain (headline). */
export function computePosture(
  domains: ControlDomain[],
  controls: Control[],
  nowIso: string,
): PostureSummary {
  const sorted = [...domains].sort((a, b) => a.sortOrder - b.sortOrder);
  const scores = sorted.map((d) => computeDomainScore(d, controls, nowIso));
  const meanPct =
    scores.length > 0 ? round2(scores.reduce((s, d) => s + d.pct, 0) / scores.length) : 0;
  const weakest =
    scores.length > 0 ? scores.reduce((min, d) => (d.pct < min.pct ? d : min), scores[0]) : null;
  const targetPct = weakest ? weakest.targetPct : 80;

  return { domains: scores, meanPct, weakest, targetPct };
}

/** Rule 2: Priority index = (maxPoints - currentPoints) * EXPOSURE_WEIGHT[exposure] / effortHours. */
export function priorityIndex(control: Control): number {
  const remaining = Math.max(0, control.maxPoints - control.currentPoints);
  const weight = EXPOSURE_WEIGHT[control.exposure] ?? 1;
  const hours = Math.max(0.5, control.effortHours);
  return round2((remaining * weight) / hours);
}

/** Achieved share (0..1) for a control — shared between Fort SVG and List view (AC5). */
export function controlAchievedShare(control: Control): number {
  if (control.maxPoints <= 0) return 1;
  return round2(Math.max(0, Math.min(1, control.currentPoints / control.maxPoints)));
}

/**
 * Rule 3: Plan a sprint within capacityHours.
 * - Any domain under FLOOR_PCT (50%) must get at least one control (if available & fits).
 * - No domain takes more than 40% of capacityHours unless forced by the floor rule.
 * - Remaining capacity filled by highest priorityIndex.
 */
export function planSprint(
  domains: ControlDomain[],
  controls: Control[],
  capacityHours: number,
  nowIso: string,
): SprintPlanProposal {
  const posture = computePosture(domains, controls, nowIso);
  const candidates = controls
    .filter((c) => c.status === 'todo' || c.status === 'in_sprint')
    .sort((a, b) => priorityIndex(b) - priorityIndex(a));

  const selected: Control[] = [];
  const selectedIds = new Set<string>();
  const domainHours = new Map<string, number>();
  let totalHours = 0;
  const maxPerDomain = capacityHours * MAX_DOMAIN_SPRINT_SHARE;
  const floorDomainsCovered: string[] = [];

  // Pass 1: floor domains (< 50%) get their highest-priority control first
  const floorDomains = posture.domains.filter((d) => d.underFloor);
  for (const fd of floorDomains) {
    const pick = candidates.find(
      (c) => c.domainId === fd.domainId && !selectedIds.has(c.id) && totalHours + c.effortHours <= capacityHours,
    );
    if (pick) {
      selected.push(pick);
      selectedIds.add(pick.id);
      totalHours = round2(totalHours + pick.effortHours);
      domainHours.set(pick.domainId, round2((domainHours.get(pick.domainId) ?? 0) + pick.effortHours));
      floorDomainsCovered.push(fd.domainId);
    }
  }

  // Pass 2: fill remaining capacity by priorityIndex respecting 40% per-domain cap
  for (const c of candidates) {
    if (selectedIds.has(c.id)) continue;
    if (totalHours + c.effortHours > capacityHours) continue;
    const domUsed = domainHours.get(c.domainId) ?? 0;
    if (domUsed + c.effortHours > maxPerDomain) continue;
    selected.push(c);
    selectedIds.add(c.id);
    totalHours = round2(totalHours + c.effortHours);
    domainHours.set(c.domainId, round2(domUsed + c.effortHours));
  }

  return {
    selectedControlIds: selected.map((c) => c.id),
    totalHours,
    capacityHours,
    floorDomainsCovered,
  };
}

/** Rule 4: Detect day-on-day regressions > 2 points in daily domain snapshots. */
export function detectRegressions(
  domains: ControlDomain[],
  snapshots: ScoreSnapshot[],
): RegressionFlag[] {
  const domainById = new Map(domains.map((d) => [d.id, d]));
  const byDomain = new Map<string, ScoreSnapshot[]>();
  for (const s of snapshots) {
    const list = byDomain.get(s.domainId) ?? [];
    list.push(s);
    byDomain.set(s.domainId, list);
  }

  const flags: RegressionFlag[] = [];
  for (const [domainId, list] of byDomain.entries()) {
    const sorted = [...list].sort((a, b) => a.on.localeCompare(b.on));
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const dropPts = round2(prev.pct - curr.pct);
      if (dropPts > REGRESSION_DROP_PTS) {
        flags.push({
          domainId,
          domainName: domainById.get(domainId)?.name ?? domainId,
          on: curr.on.slice(0, 10),
          prevPct: prev.pct,
          currPct: curr.pct,
          dropPts,
        });
      }
    }
  }
  return flags.sort((a, b) => b.on.localeCompare(a.on));
}

/** Rule 5: Forecast sprints to target for weakest domain based on last 3 sprints' realised points. */
export function forecastWeakestDomain(
  posture: PostureSummary,
  sprints: Sprint[],
  sprintItems: SprintItem[],
  controls: Control[],
): ForecastResult {
  const controlById = new Map(controls.map((c) => [c.id, c]));
  const recentSprints = [...sprints]
    .sort((a, b) => b.endsOn.localeCompare(a.endsOn))
    .slice(0, VELOCITY_SPRINT_WINDOW);

  const sprintPoints = recentSprints.map((sp) => {
    const items = sprintItems.filter((si) => si.sprintId === sp.id && si.closedOn);
    return items.reduce((s, si) => s + (controlById.get(si.controlId)?.maxPoints ?? 0), 0);
  });

  const validVel = sprintPoints.filter((v) => v > 0);
  const velocityPtsPerSprint =
    validVel.length > 0 ? round2(validVel.reduce((s, v) => s + v, 0) / validVel.length) : 0;

  if (!posture.weakest) {
    return { velocityPtsPerSprint, fastestSprints: null, slowestSprints: null, remainingPts: 0 };
  }

  const targetPts = (posture.weakest.targetPct / 100) * posture.weakest.effectiveMaxPoints;
  const remainingPts = round2(Math.max(0, targetPts - posture.weakest.currentPoints));
  if (remainingPts <= 0) {
    return { velocityPtsPerSprint, fastestSprints: 0, slowestSprints: 0, remainingPts: 0 };
  }
  if (validVel.length === 0) {
    return { velocityPtsPerSprint: 0, fastestSprints: null, slowestSprints: null, remainingPts };
  }

  const maxV = Math.max(...validVel);
  const minV = Math.min(...validVel);
  return {
    velocityPtsPerSprint,
    fastestSprints: Math.ceil(remainingPts / maxV),
    slowestSprints: Math.ceil(remainingPts / minV),
    remainingPts,
  };
}

/** Build ranked Today panel items (3–5 clickable items). */
export function buildTodayAlerts(
  domains: ControlDomain[],
  controls: Control[],
  sprints: Sprint[],
  sprintItems: SprintItem[],
  snapshots: ScoreSnapshot[],
  nowIso: string,
): TodayAlert[] {
  const alerts: TodayAlert[] = [];
  const posture = computePosture(domains, controls, nowIso);
  const nowMs = new Date(nowIso).getTime();

  // 1. Domains under floor (<50%)
  for (const d of posture.domains) {
    if (d.underFloor) {
      alerts.push({
        id: `floor-${d.domainId}`,
        domainId: d.domainId,
        title: `Under 50% floor: ${d.domainName}`,
        detail: `${d.pct}% score (target ${d.targetPct}%) — must be included in next sprint`,
        severity: 'bad',
        kind: 'floor',
      });
    }
  }

  // 2. Regressions (>2pt drop)
  const regressions = detectRegressions(domains, snapshots);
  for (const r of regressions.slice(0, 2)) {
    alerts.push({
      id: `reg-${r.domainId}-${r.on}`,
      domainId: r.domainId,
      title: `Regression: ${r.domainName}`,
      detail: `Dropped ${r.dropPts} pts (${r.prevPct}% → ${r.currPct}%) on ${r.on}`,
      severity: 'bad',
      kind: 'regression',
    });
  }

  // 3. Exceptions expiring within 14 days
  for (const c of controls) {
    if (c.status === 'exception' && c.exceptionUntil) {
      const daysLeft = Math.ceil((new Date(c.exceptionUntil).getTime() - nowMs) / 86_400_000);
      if (daysLeft >= 0 && daysLeft <= EXCEPTION_EXPIRY_WARN_DAYS) {
        alerts.push({
          id: `exc-${c.id}`,
          domainId: c.domainId,
          controlId: c.id,
          title: `Exception expiring in ${daysLeft}d: ${c.code}`,
          detail: `${c.title} · expires ${c.exceptionUntil.slice(0, 10)}`,
          severity: 'warn',
          kind: 'expiring_exception',
        });
      }
    }
  }

  // 4. Current sprint hours over capacity
  const latestSprint = [...sprints].sort((a, b) => b.startsOn.localeCompare(a.startsOn))[0];
  if (latestSprint) {
    const planned = sprintItems
      .filter((si) => si.sprintId === latestSprint.id)
      .reduce((s, si) => s + si.plannedHours, 0);
    if (planned > latestSprint.capacityHours) {
      alerts.push({
        id: `cap-${latestSprint.id}`,
        title: `Sprint over capacity: ${latestSprint.label}`,
        detail: `${planned}h planned vs ${latestSprint.capacityHours}h capacity`,
        severity: 'warn',
        kind: 'over_capacity',
      });
    }
  }

  return alerts.slice(0, 5);
}

/** Parse daily score snapshots CSV (`on,domain,pct`) with row errors. */
export function parseSnapshotsCsv(csvText: string, domains: ControlDomain[]): SnapshotCsvResult {
  const valid: SnapshotCsvResult['valid'] = [];
  const errors: CsvRowError[] = [];
  const domainByName = new Map(domains.map((d) => [d.name.toLowerCase(), d]));

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return { valid, errors };

  const start = lines[0].toLowerCase().startsWith('on,') ? 1 : 0;
  for (let i = start; i < lines.length; i++) {
    const raw = lines[i];
    const line = i + 1;
    const parts = raw.split(',').map((p) => p.trim());
    if (parts.length !== 3) {
      errors.push({ line, raw, reason: 'Expected 3 columns: on,domain,pct' });
      continue;
    }
    const [on, domainName, pctRaw] = parts;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) {
      errors.push({ line, raw, reason: `Invalid date "${on}" (use YYYY-MM-DD)` });
      continue;
    }
    const dom = domainByName.get(domainName.toLowerCase());
    if (!dom) {
      errors.push({ line, raw, reason: `Unknown domain "${domainName}"` });
      continue;
    }
    const pct = Number(pctRaw);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      errors.push({ line, raw, reason: `Invalid pct "${pctRaw}" (0–100)` });
      continue;
    }
    valid.push({ on, domainName: dom.name, domainId: dom.id, pct });
  }

  return { valid, errors };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

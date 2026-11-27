import type { ControlStatus } from '../model';

/** Maximum share of a domain's maxPoints that active exceptions may remove from the denominator. */
export const EXCEPTION_CAP = 0.05;

/** Exposure weights for priority index calculation (exposure 1..5). */
export const EXPOSURE_WEIGHT: Record<number, number> = {
  1: 1,
  2: 1.5,
  3: 2,
  4: 3,
  5: 5,
};

/** Domains below this score percentage must receive at least one control in a planned sprint. */
export const FLOOR_PCT = 50;

/** Maximum share of sprint capacity a single domain may take unless forced by the floor rule. */
export const MAX_DOMAIN_SPRINT_SHARE = 0.4;

/** Day-on-day drop in percentage points that triggers a regression flag. */
export const REGRESSION_DROP_PTS = 2;

/** Days before exception expiry to surface a warning in Today. */
export const EXCEPTION_EXPIRY_WARN_DAYS = 14;

/** Number of recent sprints used for velocity & target date forecast. */
export const VELOCITY_SPRINT_WINDOW = 3;

export const STATUS_LABELS: Record<ControlStatus, string> = {
  todo: 'To do',
  in_sprint: 'In sprint',
  done: 'Done',
  exception: 'Exception',
  blocked: 'Blocked',
};

export const DOMAIN_NAMES = [
  'Identity & Access',
  'Network Perimeter',
  'Data Protection',
  'Endpoint & Workload',
  'Logging & Detection',
  'Supply Chain',
] as const;

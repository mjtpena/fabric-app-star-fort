import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type ControlStatus = 'todo' | 'in_sprint' | 'done' | 'exception' | 'blocked';

export interface ControlDomain {
  id: string;
  name: string;
  targetPct: number;
  sortOrder: number;
}

export interface Control {
  id: string;
  domainId: string;
  code: string;
  title: string;
  maxPoints: number;
  currentPoints: number;
  effortHours: number;
  exposure: number;
  status: ControlStatus;
  ownerSub: string;
  ownerName: string;
  evidence: string | null;
  exceptionReason: string | null;
  exceptionUntil: string | null;
}

export interface Sprint {
  id: string;
  label: string;
  startsOn: string;
  endsOn: string;
  capacityHours: number;
  leadSub: string;
}

export interface SprintItem {
  id: string;
  sprintId: string;
  controlId: string;
  ownerSub: string;
  plannedHours: number;
  closedOn: string | null;
}

export interface ScoreSnapshot {
  id: string;
  on: string;
  domainId: string;
  pct: number;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  ControlDomain: ControlDomain;
  Control: Control;
  Sprint: Sprint;
  SprintItem: SprintItem;
  ScoreSnapshot: ScoreSnapshot;
};

export const limits = {
  domainNameMax: 40,
  codeMax: 20,
  titleMin: 3,
  titleMax: 120,
  evidenceMax: 300,
  exceptionReasonMax: 300,
  sprintLabelMax: 20,
} as const;

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  ControlDomain: {
    name: 'ControlDomain',
    fields: { id: 'uuid', name: 'text', targetPct: 'int', sortOrder: 'int' },
  },
  Control: {
    name: 'Control',
    fields: {
      id: 'uuid',
      domainId: 'uuid',
      code: 'text',
      title: 'text',
      maxPoints: 'decimal',
      currentPoints: 'decimal',
      effortHours: 'decimal',
      exposure: 'int',
      status: 'set',
      ownerSub: 'text',
      ownerName: 'text',
      evidence: 'text',
      exceptionReason: 'text',
      exceptionUntil: 'date',
    },
  },
  Sprint: {
    name: 'Sprint',
    fields: {
      id: 'uuid',
      label: 'text',
      startsOn: 'date',
      endsOn: 'date',
      capacityHours: 'decimal',
      leadSub: 'text',
    },
  },
  SprintItem: {
    name: 'SprintItem',
    fields: {
      id: 'uuid',
      sprintId: 'uuid',
      controlId: 'uuid',
      ownerSub: 'text',
      plannedHours: 'decimal',
      closedOn: 'date',
    },
  },
  ScoreSnapshot: {
    name: 'ScoreSnapshot',
    fields: { id: 'uuid', on: 'date', domainId: 'uuid', pct: 'decimal' },
  },
};

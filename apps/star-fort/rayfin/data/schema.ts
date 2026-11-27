import { AppMarker } from './AppMarker.js';
import { Control } from './Control.js';
import { ControlDomain } from './ControlDomain.js';
import { Person } from './Person.js';
import { ScoreSnapshot } from './ScoreSnapshot.js';
import { Sprint } from './Sprint.js';
import { SprintItem } from './SprintItem.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  ControlDomain: ControlDomain;
  Control: Control;
  Sprint: Sprint;
  SprintItem: SprintItem;
  ScoreSnapshot: ScoreSnapshot;
};

export const schema = [Person, AppMarker, ControlDomain, Control, Sprint, SprintItem, ScoreSnapshot];

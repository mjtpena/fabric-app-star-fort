/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-lead', name: 'Clara Vance', email: 'clara@example.com', isAdmin: true, role: 'Security lead' },
  { sub: 'demo-owner', name: 'Devon Park', email: 'devon@example.com', isAdmin: false, role: 'Control owner' },
  { sub: 'demo-owner2', name: 'Nadia Okafor', email: 'nadia@example.com', isAdmin: false, role: 'Control owner' },
  { sub: 'demo-auditor', name: 'Martin Chen', email: 'martin@example.com', isAdmin: false, role: 'Auditor' },
];

export const config: AppConfig<Schema> = {
  appId: 'star-fort',
  title: 'Star Fort',
  tagline: 'Security posture sprint planner',
  accent: 'slate',
  logoPaths: [
    'M12 2l2.6 5.4L20.5 6l-3.1 5.2L20.5 16l-5.9-1.4L12 20l-2.6-5.4L3.5 16l3.1-4.8L3.5 6l5.9 1.4L12 2Z',
    'M12 8.5l2.5 3.5-2.5 3.5-2.5-3.5L12 8.5Z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Bastion plan', end: true },
    { to: '/muster', label: 'Muster' },
    { to: '/mortar', label: 'Mortar' },
    { to: '/moat-gauge', label: 'Moat gauge' },
    { to: '/postern', label: 'Postern' },
    { to: '/about', label: 'About' },
  ],
};

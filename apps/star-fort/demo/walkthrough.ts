import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  appId: 'star-fort',
  title: 'Star Fort — Security Posture Sprint Planner',
  scenes: [
    {
      path: '/',
      say: 'A star fort is only as strong as its weakest bastion — an average wall height never stopped a breach.',
    },
    {
      say: 'Security posture scores have the same trap: a 64 percent average hides a domain sitting under 50 percent.',
    },
    {
      say: 'Here is the Star Fort bastion plan. Six points represent six control domains, built from stone blocks.',
    },
    {
      say: 'Each stone block shows achieved points; missing points glow red in proportion to exposure.',
    },
    {
      say: 'Controls in the active sprint carry timber scaffolding, and the moat gauge tracks the weakest bastion against target.',
    },
    {
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Sprint/ }).click();
      },
      say: 'Switching the lens to Sprint isolates the scaffolded masonry currently being reinforced.',
    },
    {
      act: async (page) => {
        await page.getByRole('button', { name: /Under 50% floor:/ }).first().click();
      },
      say: 'Clicking the Today alert focuses Supply Chain, which sits below the 50 percent floor.',
    },
    {
      act: async (page) => {
        await page.getByRole('radio', { name: 'Auditor' }).click();
      },
      say: 'View-As switches cleanly between Security lead, Control owner, and read-only Auditor.',
    },
    {
      path: '/muster',
      say: 'In Muster, the sprint planner ranks controls by exposure-weighted risk points per hour.',
    },
    {
      say: 'Every domain under 50 percent is guaranteed a control in the plan while respecting sprint capacity.',
    },
    {
      path: '/mortar',
      say: 'In Mortar, closing a control requires verifiable evidence before its stone block turns solid.',
    },
    {
      path: '/moat-gauge',
      say: 'Moat gauge imports daily score snapshots and flags any day-on-day drop greater than two points.',
    },
    {
      path: '/postern',
      say: 'Postern manages time-boxed exceptions, capped at 5 percent of a domain denominator.',
    },
    {
      path: '/',
      say: 'Star Fort turns a 300-item security backlog into disciplined, evidence-backed posture sprints.',
    },
  ],
};

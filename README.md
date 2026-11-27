# Star Fort

A security posture sprint planner: controls ranked by risk points removed per hour weighted by exposure, a sprint that lifts the weakest domain first, evidence-gated closures, and daily regression detection.

![Screenshot](apps/star-fort/docs/screenshot.png)


## This repository

```text
apps/star-fort/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem and security standard

A posture score creeps from 61 to 64 while a 300-item backlog sits untouched, the weakest domain is ignored because the mean looks fine, and accepted risks linger forever. Star Fort aligns with NIST CSF and CIS Controls continuous posture governance:

- **Weakest-domain headline & 5% exception cap**: Active exceptions cannot shrink a domain's denominator by more than 5%, and expire on `exceptionUntil`.
- **Priority index**: `(maxPoints − currentPoints) × EXPOSURE_WEIGHT[exposure] / effortHours` (weights 1, 1.5, 2, 3, 5).
- **Floor-first sprint plan**: Any domain under 50% must get at least one control within sprint capacity; no domain exceeds 40% of hours unless forced by the floor rule.
- **Evidence gate & regressions**: Closing a control requires non-empty evidence; day-on-day drops > 2 points raise a regression alert.

## What it looks like

The centrepiece is a top-down six-point star fort rendered in crisp SVG with stone masonry courses (one block per control, width proportional to `maxPoints`, missing share glowing red by exposure, timber scaffolding for in-sprint controls) and a moat water-level gauge tracking the weakest domain against target. Lenses switch between Coverage, Exposure, Effort, Sprint, and Owner; ViewToggle opens an accessible table. Tools: **Muster**, **Mortar**, **Moat gauge**, and **Postern**.

## Prerequisites

- Microsoft Fabric workspace on a capacity with the Fabric Apps workload enabled
- Workspace Edit permission
- Node.js 20+

## Run locally

```bash
# From repo root
npm install

# Demo mode (in-memory store, deterministic seed, persona switcher)
cd apps/star-fort
npm run dev

# Connected to Fabric
npm run dev:fabric
```

## Deploy

```bash
cd apps/star-fort
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/star-fort
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Clara Vance`, Security lead) is the admin role in demo mode.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `ControlDomain` | Six security bastions with target % | Read all authenticated; admin-gated in domain |
| `Control` | Posture controls with points, exposure, evidence & exceptions | Read all authenticated; write restricted to `claims.sub.eq(item.ownerSub)` |
| `Sprint` | Posture sprints with capacity hours | Read all authenticated; write restricted to `claims.sub.eq(item.leadSub)` |
| `SprintItem` | Planned & closed sprint items | Read all authenticated; write restricted to `claims.sub.eq(item.ownerSub)` |
| `ScoreSnapshot` | Daily domain posture scores | Read all authenticated; import lead-only in domain |

## Known limits

- Lead-only sprint planning, exception grants, and snapshot imports are enforced in `src/domain/store.ts`.

## Later

- Automated Microsoft Defender for Cloud / Secure Score snapshot connector
- Ticket sync for evidence links

## Gallery

- **Title:** 12 Days of Fabric Apps: Day 11.6 – Star Fort
- **Blurb:** Average security posture scores hide weak domains while 300-item backlogs sit untouched. Star Fort maps six security domains onto a top-down star fort: every control is a stone block whose missing masonry glows red by exposure, timber scaffolding marks the active sprint, and the moat gauge tracks your weakest bastion against target. Built on Microsoft Fabric Apps with floor-first sprint planning, evidence-gated closures, 5% exception caps, and daily regression detection for AI at Work.
- **Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).

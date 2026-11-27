import { useMemo, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  EmptyState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
} from '@x10/shared/ui';

import { STATUS_LABELS } from '../domain/config';
import {
  buildTodayAlerts,
  computePosture,
  controlAchievedShare,
  detectRegressions,
  priorityIndex,
} from '../domain/rules';
import { loadSnapshot } from '../domain/store';
import { BastionPlanSvg, type FortLens } from '../fort/BastionPlanSvg';
import type { Schema } from '../model';

const LENSES: Array<{ value: FortLens; label: string; key: string }> = [
  { value: 'coverage', label: 'Coverage', key: '1' },
  { value: 'exposure', label: 'Exposure', key: '2' },
  { value: 'effort', label: 'Effort', key: '3' },
  { value: 'sprint', label: 'Sprint', key: '4' },
  { value: 'owner', label: 'Owner', key: '5' },
];

const ROLES = [
  { value: 'lead', label: 'Security lead' },
  { value: 'owner', label: 'Owner' },
  { value: 'auditor', label: 'Auditor' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<FortLens>('coverage');
  const [roleView, setRoleView] = useState<string>(me.isAdmin ? 'lead' : 'owner');
  const [focusedDomainId, setFocusedDomainId] = useState<string | null>(null);

  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  usePolling(snapshot.reload, 5000);

  useHotkeys({
    '1': () => setLens('coverage'),
    '2': () => setLens('exposure'),
    '3': () => setLens('effort'),
    '4': () => setLens('sprint'),
    '5': () => setLens('owner'),
    v: () => setRoleView((r) => (r === 'lead' ? 'owner' : r === 'owner' ? 'auditor' : 'lead')),
    Escape: () => setFocusedDomainId(null),
  });

  const nowIso = useMemo(() => new Date().toISOString(), []);

  const legendItems = [
    { label: 'Solid stone = achieved points', color: '#475569' },
    { label: 'Red glow = missing points × exposure', color: '#dc5242' },
    { label: 'Timber scaffold = in current sprint', color: '#d99b43' },
    { label: 'Moat water = weakest bastion vs target', color: '#4a86b8' },
  ];

  return (
    <AppShell immersive>
      <DataState state={snapshot} empty={<EmptyState title="No control domains" />}>
        {(data) => {
          const visibleControls =
            roleView === 'owner' && !me.isAdmin
              ? data.controls.filter((c) => c.ownerSub === me.sub)
              : data.controls;
          const posture = computePosture(data.domains, data.controls, nowIso);
          const regressions = detectRegressions(data.domains, data.snapshots);
          const todayRaw = buildTodayAlerts(
            data.domains,
            data.controls,
            data.sprints,
            data.sprintItems,
            data.snapshots,
            nowIso,
          );
          const todayItems = todayRaw.map((t) => ({
            id: t.id,
            title: t.title,
            meta: t.detail,
            severity: t.severity,
          }));
          const focusedDomain = focusedDomainId
            ? data.domains.find((d) => d.id === focusedDomainId) ?? null
            : null;
          const domainById = new Map(data.domains.map((d) => [d.id, d.name]));

          return (
            <StagePage
              label="Star Fort bastion plan"
              view={view}
              title="Security posture bastions"
              meta={`Weakest: ${posture.weakest?.domainName ?? '—'} (${posture.weakest?.pct ?? 0}%) · Mean ${posture.meanPct}%`}
              breadcrumb={[
                { label: 'Star Fort', onClick: () => setFocusedDomainId(null) },
                ...(focusedDomain ? [{ label: focusedDomain.name }] : []),
              ]}
              topRight={
                <ViewToggle value={view} onChange={setView} stageLabel="Bastion plan" glass={view === 'stage'} />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as FortLens)} />}
              legend={<Legend title="Fort key" items={legendItems} collapsible />}
              bottomRight={<ViewAsSwitch options={ROLES} value={roleView} onChange={setRoleView} />}
              side={
                <TodayPanel
                  bare
                  items={todayItems}
                  onSelect={(item) => {
                    const found = todayRaw.find((t) => t.id === item.id);
                    if (found?.domainId) setFocusedDomainId(found.domainId);
                  }}
                />
              }
              sideCount={todayItems.length}
              stage={
                <BastionPlanSvg
                  domains={data.domains}
                  controls={visibleControls}
                  posture={posture}
                  regressions={regressions}
                  lens={lens}
                  focusedDomainId={focusedDomainId}
                  onSelectDomain={setFocusedDomainId}
                />
              }
              list={
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Code</Th>
                        <Th>Domain</Th>
                        <Th>Control</Th>
                        <Th>Status</Th>
                        <Th numeric>Achieved</Th>
                        <Th numeric>Exposure</Th>
                        <Th numeric>Priority</Th>
                        <Th>Owner</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {visibleControls.map((c) => {
                        const share = Math.round(controlAchievedShare(c) * 100);
                        return (
                          <Tr key={c.id}>
                            <Td className="font-mono font-medium">{c.code}</Td>
                            <Td>{domainById.get(c.domainId) ?? '—'}</Td>
                            <Td>{c.title}</Td>
                            <Td>
                              <Badge
                                tone={
                                  c.status === 'done'
                                    ? 'ok'
                                    : c.status === 'blocked'
                                      ? 'bad'
                                      : c.status === 'in_sprint'
                                        ? 'info'
                                        : c.status === 'exception'
                                          ? 'warn'
                                          : 'neutral'
                                }
                              >
                                {STATUS_LABELS[c.status]}
                              </Badge>
                            </Td>
                            <Td numeric>{share}%</Td>
                            <Td numeric>{c.exposure}/5</Td>
                            <Td numeric>{priorityIndex(c)}</Td>
                            <Td>{c.ownerName}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              }
            />
          );
        }}
      </DataState>
    </AppShell>
  );
}

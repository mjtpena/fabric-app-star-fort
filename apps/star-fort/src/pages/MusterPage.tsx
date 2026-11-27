import { useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Progress,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { computePosture, forecastWeakestDomain, planSprint, priorityIndex } from '../domain/rules';
import { applySprintPlan, loadSnapshot } from '../domain/store';
import type { Control, ControlDomain, Schema, Sprint } from '../model';

export function MusterPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  const [capacityInput, setCapacityInput] = useState('48');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const nowIso = useMemo(() => new Date().toISOString(), []);

  const handleApply = async (sprint: Sprint, controlIds: string[], allControls: Control[]) => {
    setMessage(null);
    setErrMsg(null);
    setBusy(true);
    try {
      await applySprintPlan(store, me, sprint, controlIds, allControls);
      setMessage(`Planned ${controlIds.length} controls into ${sprint.label}.`);
      await snapshot.reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not apply sprint plan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Muster"
          subtitle="Plan the security sprint by priority index, lifting every bastion under the 50% floor first."
        />

        {message && <Callout tone="ok">{message}</Callout>}
        {errMsg && <InlineError error={errMsg} />}

        <DataState state={snapshot} empty={<EmptyState title="No sprints configured" />}>
          {(data) => {
            const currentSprint = data.sprints[0];
            const cap = Math.max(8, Number(capacityInput) || currentSprint?.capacityHours || 48);
            const posture = computePosture(data.domains, data.controls, nowIso);
            const plan = planSprint(data.domains, data.controls, cap, nowIso);
            const forecast = forecastWeakestDomain(posture, data.sprints, data.sprintItems, data.controls);
            const domainById = new Map<string, ControlDomain>(data.domains.map((d) => [d.id, d]));
            const selectedSet = new Set(plan.selectedControlIds);
            const selectedControls = data.controls.filter((c) => selectedSet.has(c.id));

            return (
              <>
                <StatStrip>
                  <Stat label="Weakest bastion" value={`${posture.weakest?.pct ?? 0}%`} />
                  <Stat label="Planned hours" value={`${plan.totalHours}h / ${cap}h`} />
                  <Stat label="Floor domains covered" value={String(plan.floorDomainsCovered.length)} />
                  <Stat
                    label="Forecast to target"
                    value={
                      forecast.fastestSprints != null && forecast.slowestSprints != null
                        ? `${forecast.fastestSprints}–${forecast.slowestSprints} sprints`
                        : '—'
                    }
                  />
                </StatStrip>

                <Section title="Capacity & auto-plan">
                  <div className="flex flex-wrap items-end gap-4">
                    <Field label="Sprint capacity (hours)" htmlFor="cap-hours" className="w-48">
                      <Input
                        id="cap-hours"
                        type="number"
                        min="8"
                        max="200"
                        value={capacityInput}
                        onChange={(e) => setCapacityInput(e.target.value)}
                      />
                    </Field>
                    {currentSprint && (
                      <Button
                        disabled={!me.isAdmin || busy || selectedControls.length === 0}
                        onClick={() => void handleApply(currentSprint, plan.selectedControlIds, data.controls)}
                      >
                        {busy ? 'Applying…' : `Commit to ${currentSprint.label}`}
                      </Button>
                    )}
                  </div>
                  <div className="mt-4">
                    <Progress value={Math.min(100, Math.round((plan.totalHours / cap) * 100))} />
                  </div>
                </Section>

                <Section title={`Proposed sprint controls (${selectedControls.length})`}>
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Code</Th>
                          <Th>Domain</Th>
                          <Th>Control</Th>
                          <Th numeric>Effort (h)</Th>
                          <Th numeric>Exposure</Th>
                          <Th numeric>Priority</Th>
                          <Th>Floor rule</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {selectedControls.map((c) => {
                          const isFloor = plan.floorDomainsCovered.includes(c.domainId);
                          return (
                            <Tr key={c.id}>
                              <Td className="font-mono font-medium">{c.code}</Td>
                              <Td>{domainById.get(c.domainId)?.name ?? '—'}</Td>
                              <Td>{c.title}</Td>
                              <Td numeric>{c.effortHours}h</Td>
                              <Td numeric>{c.exposure}/5</Td>
                              <Td numeric>{priorityIndex(c)}</Td>
                              <Td>
                                {isFloor ? <Badge tone="warn">Under 50% floor</Badge> : <span className="text-muted">—</span>}
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}

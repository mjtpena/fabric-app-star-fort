import { useState } from 'react';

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
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { STATUS_LABELS } from '../domain/config';
import { closeControlWithEvidence, loadSnapshot } from '../domain/store';
import type { Control, Schema } from '../model';

export function MortarPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  const [evidenceById, setEvidenceById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleClose = async (control: Control) => {
    setMessage(null);
    setErrMsg(null);
    setBusyId(control.id);
    try {
      await closeControlWithEvidence(store, me, control, evidenceById[control.id] ?? '');
      setMessage(`Closed ${control.code} with evidence; stone block is now solid.`);
      await snapshot.reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not close control.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Mortar"
          subtitle="Close open controls with verifiable evidence to solidify the bastion wall."
        />

        {message && <Callout tone="ok">{message}</Callout>}
        {errMsg && <InlineError error={errMsg} />}

        <DataState state={snapshot} empty={<EmptyState title="No open controls" />}>
          {(data) => {
            const openControls = data.controls.filter((c) => c.status !== 'done');
            const domainById = new Map(data.domains.map((d) => [d.id, d.name]));
            return (
              <Section title={`Open controls (${openControls.length})`}>
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Code</Th>
                        <Th>Domain</Th>
                        <Th>Status</Th>
                        <Th numeric>Points</Th>
                        <Th>Evidence</Th>
                        <Th>Action</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {openControls.map((c) => {
                        const canClose = me.isAdmin || c.ownerSub === me.sub;
                        return (
                          <Tr key={c.id}>
                            <Td className="font-mono font-medium">{c.code}</Td>
                            <Td>{domainById.get(c.domainId) ?? '—'}</Td>
                            <Td>
                              <Badge tone={c.status === 'in_sprint' ? 'info' : c.status === 'blocked' ? 'bad' : 'neutral'}>
                                {STATUS_LABELS[c.status]}
                              </Badge>
                            </Td>
                            <Td numeric>
                              {c.currentPoints}/{c.maxPoints}
                            </Td>
                            <Td>
                              <Field label={`Evidence for ${c.code}`} htmlFor={`ev-${c.id}`} className="mb-0">
                                <Input
                                  id={`ev-${c.id}`}
                                  placeholder="PR link, ticket, or scan ID"
                                  value={evidenceById[c.id] ?? ''}
                                  onChange={(e) =>
                                    setEvidenceById((prev) => ({ ...prev, [c.id]: e.target.value }))
                                  }
                                />
                              </Field>
                            </Td>
                            <Td>
                              <Button
                                size="sm"
                                disabled={!canClose || busyId === c.id}
                                onClick={() => void handleClose(c)}
                              >
                                Close control
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}

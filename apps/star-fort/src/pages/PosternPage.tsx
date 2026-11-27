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
  Select,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { grantException, loadSnapshot } from '../domain/store';
import type { Control, Schema } from '../model';

export function PosternPage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  const [selectedId, setSelectedId] = useState('');
  const [reason, setReason] = useState('');
  const [until, setUntil] = useState(() =>
    new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleGrant = async (e: React.FormEvent, controls: Control[]) => {
    e.preventDefault();
    const target = controls.find((c) => c.id === selectedId) ?? controls[0];
    if (!target) return;
    setMessage(null);
    setErrMsg(null);
    setBusy(true);
    try {
      await grantException(store, me, target, reason, until);
      setMessage(`Granted time-boxed exception on ${target.code} until ${until}.`);
      setReason('');
      await snapshot.reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not grant exception.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Postern"
          subtitle="Grant or renew time-boxed exceptions (capped at 5% of a domain's points)."
        />

        {message && <Callout tone="ok">{message}</Callout>}
        {errMsg && <InlineError error={errMsg} />}

        <DataState state={snapshot} empty={<EmptyState title="No controls" />}>
          {(data) => {
            const exceptions = data.controls.filter((c) => c.status === 'exception');
            const domainById = new Map(data.domains.map((d) => [d.id, d.name]));
            return (
              <>
                <Section title="Grant or renew exception">
                  <form
                    onSubmit={(e) => void handleGrant(e, data.controls)}
                    className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    <Field label="Control" htmlFor="exc-control">
                      <Select
                        id="exc-control"
                        value={selectedId || data.controls[0]?.id || ''}
                        onChange={(e) => setSelectedId(e.target.value)}
                      >
                        {data.controls.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} · {domainById.get(c.domainId)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Reason" htmlFor="exc-reason" className="sm:col-span-2">
                      <Input
                        id="exc-reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Compensating control & migration date"
                        required
                      />
                    </Field>
                    <Field label="Expires on" htmlFor="exc-until">
                      <Input
                        id="exc-until"
                        type="date"
                        value={until}
                        onChange={(e) => setUntil(e.target.value)}
                        required
                      />
                    </Field>
                    <div>
                      <Button type="submit" disabled={!me.isAdmin || busy}>
                        {busy ? 'Saving…' : 'Grant exception'}
                      </Button>
                    </div>
                  </form>
                </Section>

                <Section title={`Active exceptions (${exceptions.length})`}>
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Code</Th>
                          <Th>Domain</Th>
                          <Th numeric>Points</Th>
                          <Th>Reason</Th>
                          <Th>Expires</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {exceptions.map((c) => (
                          <Tr key={c.id}>
                            <Td className="font-mono font-medium">{c.code}</Td>
                            <Td>{domainById.get(c.domainId) ?? '—'}</Td>
                            <Td numeric>{c.maxPoints}</Td>
                            <Td>{c.exceptionReason ?? '—'}</Td>
                            <Td>
                              <Badge tone="warn">{c.exceptionUntil?.slice(0, 10) ?? '—'}</Badge>
                            </Td>
                          </Tr>
                        ))}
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

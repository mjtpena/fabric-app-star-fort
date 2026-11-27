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
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { detectRegressions, type CsvRowError } from '../domain/rules';
import { importSnapshotsCsv, loadSnapshot } from '../domain/store';
import type { ControlDomain, Schema } from '../model';

const SAMPLE_CSV = `on,domain,pct
2026-11-27,Identity & Access,74.5
2026-11-27,Unknown Bastion,60.0
2026-11-27,Supply Chain,41.0`;

export function MoatGaugePage() {
  const { store, me } = useApp<Schema>();
  const snapshot = useAsync(() => loadSnapshot(store), [store]);
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState<number | null>(null);
  const [rowErrors, setRowErrors] = useState<CsvRowError[]>([]);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleImport = async (e: React.FormEvent, domains: ControlDomain[]) => {
    e.preventDefault();
    setErrMsg(null);
    setImported(null);
    setRowErrors([]);
    setBusy(true);
    try {
      const res = await importSnapshotsCsv(store, me, domains, csv);
      setImported(res.imported);
      setRowErrors(res.parsed.errors);
      await snapshot.reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="Moat gauge"
          subtitle="Import daily domain score snapshots (on,domain,pct) and inspect regressions (>2 pt drop)."
        />

        <DataState state={snapshot} empty={<EmptyState title="No domains" />}>
          {(data) => {
            const regressions = detectRegressions(data.domains, data.snapshots);
            return (
              <>
                <Section title="Import daily snapshots CSV">
                  <form onSubmit={(e) => void handleImport(e, data.domains)} className="space-y-4">
                    <Field label="CSV payload (on,domain,pct)" htmlFor="snap-csv">
                      <TextArea
                        id="snap-csv"
                        rows={5}
                        value={csv}
                        onChange={(e) => setCsv(e.target.value)}
                        className="font-mono text-xs"
                      />
                    </Field>
                    <Button type="submit" disabled={!me.isAdmin || busy}>
                      {busy ? 'Importing…' : 'Import snapshots'}
                    </Button>
                    {errMsg && <InlineError error={errMsg} />}
                    {imported !== null && (
                      <Callout tone="ok">
                        Imported {imported} snapshot{imported === 1 ? '' : 's'}.
                        {rowErrors.length > 0 ? ` ${rowErrors.length} row(s) skipped.` : ''}
                      </Callout>
                    )}
                    {rowErrors.length > 0 && (
                      <TableWrap>
                        <Table>
                          <thead>
                            <Tr>
                              <Th>Line</Th>
                              <Th>Row</Th>
                              <Th>Error</Th>
                            </Tr>
                          </thead>
                          <tbody>
                            {rowErrors.map((re) => (
                              <Tr key={re.line}>
                                <Td className="font-mono">{re.line}</Td>
                                <Td className="font-mono text-xs">{re.raw}</Td>
                                <Td>
                                  <Badge tone="bad">{re.reason}</Badge>
                                </Td>
                              </Tr>
                            ))}
                          </tbody>
                        </Table>
                      </TableWrap>
                    )}
                  </form>
                </Section>

                <Section title={`Detected regressions (${regressions.length})`}>
                  {regressions.length === 0 ? (
                    <Callout tone="ok">No day-on-day drops exceeding 2 points.</Callout>
                  ) : (
                    <TableWrap>
                      <Table>
                        <thead>
                          <Tr>
                            <Th>Date</Th>
                            <Th>Domain</Th>
                            <Th numeric>Previous</Th>
                            <Th numeric>Current</Th>
                            <Th numeric>Drop</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {regressions.map((r) => (
                            <Tr key={`${r.domainId}-${r.on}`}>
                              <Td className="font-mono">{r.on}</Td>
                              <Td className="font-medium">{r.domainName}</Td>
                              <Td numeric>{r.prevPct}%</Td>
                              <Td numeric>{r.currPct}%</Td>
                              <Td numeric>
                                <Badge tone="bad">-{r.dropPts} pts</Badge>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  )}
                </Section>
              </>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}

import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  EXCEPTION_CAP,
  EXCEPTION_EXPIRY_WARN_DAYS,
  FLOOR_PCT,
  MAX_DOMAIN_SPRINT_SHARE,
  REGRESSION_DROP_PTS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title="About Star Fort"
          subtitle="Security posture sprint planner anchored on the weakest bastion."
        />

        <Section title="What it solves">
          <p className="text-sm leading-relaxed text-muted">
            Posture averages hide weak domains while 300-item backlogs sit untouched and accepted risks linger forever.
            Star Fort ranks controls by risk points removed per hour weighted by exposure, forces every sprint to lift
            domains below the 50% floor, requires evidence to close controls, and catches daily regressions.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Threshold</Th>
                  <Th>Effect</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td>Exception denominator cap</Td>
                  <Td className="font-mono">{Math.round(EXCEPTION_CAP * 100)}% of domain points</Td>
                  <Td>Active exceptions above 5% cannot shrink the denominator further.</Td>
                </Tr>
                <Tr>
                  <Td>Weakest domain floor</Td>
                  <Td className="font-mono">&lt; {FLOOR_PCT}%</Td>
                  <Td>Any domain under 50% must get at least one control in every planned sprint.</Td>
                </Tr>
                <Tr>
                  <Td>Domain sprint cap</Td>
                  <Td className="font-mono">{Math.round(MAX_DOMAIN_SPRINT_SHARE * 100)}% of hours</Td>
                  <Td>Prevents one domain from monopolising sprint capacity unless forced by floor.</Td>
                </Tr>
                <Tr>
                  <Td>Regression flag</Td>
                  <Td className="font-mono">&gt; {REGRESSION_DROP_PTS} pts / day</Td>
                  <Td>Day-on-day drop greater than 2 points raises a regression alert in Today.</Td>
                </Tr>
                <Tr>
                  <Td>Exception expiry warning</Td>
                  <Td className="font-mono">{EXCEPTION_EXPIRY_WARN_DAYS} days</Td>
                  <Td>Surfaces expiring exceptions in Today before they lapse.</Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="neutral">
          Supports security posture governance aligned with NIST CSF and CIS Controls; not formal compliance or audit
          advice.
        </Callout>
      </div>
    </AppShell>
  );
}

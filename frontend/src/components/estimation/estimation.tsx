'use client';

import { Download } from 'lucide-react';
import { AdjustPrice } from './adjust-price';
import { Badge, Button, Card, ErrorState, Spinner, Stat, Table } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { useAction, useGet } from '@/hooks';
import { money, number } from '@/lib/utils';
import { api, query } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Estimate, Preview, Project } from '@/types';

export const previewPath = (id: string) => `/projects/${id}/estimate/preview`;

/** Compact live figures, always computed by the server. */
export function LiveSummary({ projectId }: { projectId: string }) {
  const { data, error } = useGet<Preview>(previewPath(projectId));
  return (
    <Card title="Live estimate">
      {error ? (
        <ErrorState error={error} />
      ) : !data ? (
        <Spinner />
      ) : (
        <dl className="space-y-2 text-sm">
          {[
            ['Total hours', number(data.cost.totalHours, 'h')],
            ['Internal cost', money(data.cost.baseProjectCost, data.cost.currency)],
            ['Client quotation', money(data.cost.quotation, data.cost.currency)],
            ['Monthly recurring', money(data.cost.monthlyRecurring, data.cost.currency)],
            ['Completion', data.schedule.completionDate ?? '—'],
            ['Working days', number(data.schedule.totalWorkingDays)],
            ['Warnings', number(data.warnings.length)],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

export function EstimationSection({ project }: { project: Project }) {
  const can = useCan();
  const { act, pending } = useAction();
  const { data, error, refetch } = useGet<Preview>(previewPath(project.id));
  if (error) return <ErrorState error={error} retry={() => refetch()} />;
  if (!data) return <Spinner />;
  const { cost, schedule, warnings } = data;
  const amount = (v: number) => money(v, cost.currency);
  const rows: [string, number, boolean?][] = [
    ['Panel development', cost.panelDevelopmentCost],
    [`API integration development (${cost.apiHours}h)`, cost.apiDevelopmentCost],
    ['Additional tasks', cost.additionalTaskCost],
    ['Base development cost', cost.baseDevelopmentCost, true],
    ['API one-time setup', cost.apiSetupCost],
    ['Infrastructure', cost.infrastructureCost],
    ['Other expenses (incl. PM overhead)', cost.otherExpenses],
    ['Internal development cost', cost.baseProjectCost, true],
    [`Contingency (${cost.contingencyPct}%)`, cost.contingencyCost],
    [`Profit margin (${cost.profitPct}%)`, cost.profitMargin],
    ...(cost.priceAdjustment
      ? ([[cost.priceAdjustment > 0 ? 'Price increase' : 'Discount', cost.priceAdjustment]] as [string, number][])
      : []),
    ['Final client quotation', cost.quotation, true],
  ];
  const buckets: Record<string, string> = {
    design: 'Design', server: 'Server', hosting: 'Hosting', qa: 'QA & testing', deployment: 'Deployment', projectManagement: 'Project management', other: 'Other',
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Client quotation" value={amount(cost.quotation)} />
        <Stat label="Internal cost" value={amount(cost.baseProjectCost)} hint={`${cost.totalHours} hours`} />
        <Stat label="Completion date" value={schedule.completionDate ?? 'Unschedulable'} hint={`${schedule.totalWorkingDays} working days`} />
        <Stat label="Recurring" value={`${amount(cost.monthlyRecurring)} /mo`} hint={`${amount(cost.annualRecurring)} per year`} />
      </div>
      {can('projects:write') && ['DRAFT', 'ESTIMATED', 'SENT', 'REJECTED'].includes(project.status) && (
        <AdjustPrice key={`${project.priceAdjustmentMode}${project.priceAdjustmentValue}`} project={project} before={cost.quotationBeforeAdjustment ?? cost.quotation} currency={cost.currency} />
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Cost calculation">
          <Table
            rows={rows}
            rowKey={(r) => r[0]}
            columns={[
              { header: 'Item', cell: ([label, , strong]) => <span className={strong ? 'font-semibold' : ''}>{label}</span> },
              { header: 'Amount', align: 'right', cell: ([, value, strong]) => <span className={strong ? 'font-semibold' : ''}>{amount(value)}</span> },
            ]}
          />
        </Card>
        <div className="space-y-4">
          <Card title="Cost by category">
            <Table
              rows={Object.entries(cost.breakdown)}
              rowKey={([k]) => k}
              columns={[
                { header: 'Category', cell: ([k]) => buckets[k] ?? k },
                { header: 'Amount', align: 'right', cell: ([, v]) => amount(v) },
              ]}
            />
          </Card>
          <Card title="API expenses">
            <p className="text-sm">
              Development {amount(cost.apiDevelopmentCost)} + setup {amount(cost.apiSetupCost)} = <b>{amount(cost.apiTotalCost)}</b>
              <br />
              <span className="text-muted">
                Subscriptions: {amount(cost.apiMonthlyRecurring)} per month, {amount(cost.apiAnnualRecurring)} per year
              </span>
            </p>
          </Card>
          {!!warnings.length && (
            <Card title="Warnings">
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
      <Card title="Cost lines">
        <Table
          rows={cost.lines}
          rowKey={(_, i) => String(i)}
          columns={[
            { header: 'Work', cell: (l) => l.label },
            { header: 'Developer', cell: (l) => l.developerName ?? '—' },
            { header: 'Hours', align: 'right', cell: (l) => l.hours || '—' },
            { header: 'Rate', align: 'right', cell: (l) => (l.rate ? amount(l.rate) : '—') },
            { header: 'Amount', align: 'right', cell: (l) => amount(l.amount) },
          ]}
        />
      </Card>
      {can('estimates:write') && (
        <Button
          loading={pending}
          onClick={() => act(() => api.post(`/projects/${project.id}/estimates`, {}), 'Estimate saved')}
        >
          Save as estimate version
        </Button>
      )}
      <EstimateHistory project={project} />
    </div>
  );
}

export function EstimateHistory({ project }: { project: Project }) {
  const can = useCan();
  const { act } = useAction();
  const { data } = useGet<Estimate[]>(`/projects/${project.id}/estimates${query({ pageSize: 100 })}`);
  if (!data) return <Spinner />;

  const report = (estimateId: string, format: string, kind: 'ESTIMATION' | 'QUOTATION' = 'ESTIMATION') =>
    act(async () => {
      const { id } = await api.post<{ id: string }>('/reports', { estimateId, format, kind });
      await api.download(`/reports/${id}/download`);
    }, kind === 'QUOTATION' ? 'Quotation PDF ready' : `${format} report generated`);

  return (
    <Card title="Saved estimates & reports">
      <Table
        rows={data}
        rowKey={(e) => e.id}
        empty="Save an estimate to generate reports"
        columns={[
          { header: 'Version', cell: (e) => `v${e.version}${e.label ? ` · ${e.label}` : ''}` },
          { header: 'Quotation', align: 'right', cell: (e) => money(e.quotation, e.project.currency) },
          { header: 'Hours', align: 'right', cell: (e) => e.totalHours },
          { header: 'Delivery', cell: (e) => e.completionDate ?? '—' },
          { header: 'Status', cell: (e) => <Badge value={e.status} /> },
          {
            header: 'Actions',
            align: 'right',
            cell: (e) => (
              <span className="inline-flex flex-wrap justify-end gap-1">
                {can('estimates:approve') && e.status !== 'APPROVED' && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (await confirm('Approve estimate', `Version ${e.version} becomes the project baseline.`, 'Approve'))
                        act(() => api.post(`/estimates/${e.id}/approve`), 'Estimate approved');
                    }}
                  >
                    Approve
                  </Button>
                )}
                {can('reports:read') && (
                  <Button size="sm" variant={e.status === 'APPROVED' ? 'outline' : 'primary'} onClick={() => report(e.id, 'PDF', 'QUOTATION')}>
                    <Download className="h-3 w-3" /> Client quotation
                  </Button>
                )}
                {can('reports:read') &&
                  ['PDF', 'XLSX', 'CSV'].map((f) => (
                    <Button key={f} variant="outline" size="sm" onClick={() => report(e.id, f)}>
                      <Download className="h-3 w-3" /> {f === 'XLSX' ? 'Excel' : f} (internal)
                    </Button>
                  ))}
              </span>
            ),
          },
        ]}
      />
    </Card>
  );
}

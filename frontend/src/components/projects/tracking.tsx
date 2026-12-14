'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, ErrorState, Input, Spinner, Stat, Table } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { EditButton } from '@/components/ui/data-list';
import { FormDialog } from '@/components/ui/form';
import { useAction, useGet } from '@/hooks';
import { money, number, options, today, words } from '@/lib/utils';
import { actualSchema } from '@/schemas';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Project, Tracking } from '@/types';
import { useDevelopers } from './sections';

export function TrackingSection({ project }: { project: Project }) {
  const can = useCan();
  const { act, submit } = useAction();
  const developers = useDevelopers();
  const [editing, setEditing] = useState<Tracking['entries'][number] | 'new' | null>(null);
  const { data, error, refetch } = useGet<Tracking>(`/projects/${project.id}/tracking`);
  if (error) return <ErrorState error={error} retry={() => refetch()} />;
  if (!data) return <Spinner />;
  const canWrite = can('actuals:write');
  const costs = can('estimates:read');
  const amount = (v: number | null | undefined) => money(v, data.currency);
  const base = `/projects/${project.id}`;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">Baseline: {data.baseline}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Progress" value={`${data.progressPct}%`} hint={`${data.completedPanels} completed · ${data.pendingPanels} pending panels`} />
        <Stat label="Actual vs estimated hours" value={`${data.actualHours} / ${data.estimatedHours}`} hint={`Variance ${data.hoursVariance}h`} />
        <Stat
          label="Deadline"
          value={data.actualCompletionDate ?? data.estimatedDeadline ?? '—'}
          hint={data.timeVarianceDays === null ? `Estimated ${data.estimatedDeadline ?? '—'}` : `${data.timeVarianceDays} working days ${data.timeVarianceDays > 0 ? 'late' : 'early'}`}
        />
        {costs && (
          <>
            <Stat label="Actual vs estimated cost" value={amount(data.actualCost)} hint={`Estimated ${amount(data.estimatedCost)}`} />
            <Stat label="Budget variance" value={amount(data.budgetVariance)} hint={`Cost overrun ${amount(data.costOverrun)}`} />
            <Stat label="Forecast at completion" value={amount(data.forecastAtCompletion)} />
            <Stat label="Developer cost" value={amount(data.actualDeveloperCost)} />
            <Stat label="Other expenses" value={amount(data.actualExpenses)} />
          </>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Panel progress">
          <Table
            rows={data.panels}
            rowKey={(p) => p.id}
            columns={[
              { header: 'Panel', cell: (p) => p.name },
              { header: 'Est. hours', align: 'right', cell: (p) => p.estimatedHours },
              {
                header: 'Complete %',
                align: 'right',
                cell: (p) =>
                  canWrite ? (
                    <Input
                      key={p.progressPct}
                      aria-label={`${p.name} progress`}
                      type="number"
                      min={0}
                      max={100}
                      className="ml-auto w-20"
                      defaultValue={p.progressPct}
                      onBlur={(e) => {
                        const value = Math.round(Number(e.target.value));
                        if (value !== p.progressPct) act(() => api.patch(`${base}/progress/${p.id}`, { progressPct: value }), 'Progress updated');
                      }}
                    />
                  ) : (
                    `${p.progressPct}%`
                  ),
              },
            ]}
          />
        </Card>
        <Card title="Developer productivity (earned ÷ actual hours)">
          <Table
            rows={data.developers}
            rowKey={(d) => d.developerId}
            columns={[
              { header: 'Developer', cell: (d) => d.name },
              { header: 'Estimated', align: 'right', cell: (d) => d.estimatedHours },
              { header: 'Earned', align: 'right', cell: (d) => d.earnedHours },
              { header: 'Actual', align: 'right', cell: (d) => d.actualHours },
              { header: 'Productivity', align: 'right', cell: (d) => number(d.productivity, '×') },
            ]}
          />
        </Card>
      </div>

      <Card
        title="Actual hours & expenses"
        actions={
          canWrite && (
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> Record actual
            </Button>
          )
        }
      >
        <Table
          rows={data.entries}
          rowKey={(e) => e.id}
          empty="Nothing recorded yet"
          columns={[
            { header: 'Date', cell: (e) => e.date },
            { header: 'Type', cell: (e) => words(e.type) },
            { header: 'Developer', cell: (e) => e.developerName ?? '—' },
            { header: 'Panel', cell: (e) => e.panelName ?? '—' },
            { header: 'Note', cell: (e) => e.description ?? '' },
            { header: 'Hours', align: 'right', cell: (e) => e.hours || '—' },
            ...(costs ? [{ header: 'Amount', align: 'right' as const, cell: (e: Tracking['entries'][number]) => amount(e.amount) }] : []),
            {
              header: '',
              align: 'right',
              cell: (e) =>
                canWrite && (
                  <span className="inline-flex">
                  {(costs || e.type === 'LABOR') && <EditButton label={`entry of ${e.date}`} onClick={() => setEditing(e)} />}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete entry"
                    onClick={async () => {
                      if (await confirm('Delete entry', `${words(e.type)} on ${e.date}`)) act(() => api.delete(`${base}/actuals/${e.id}`), 'Deleted');
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  </span>
                ),
            },
          ]}
        />
      </Card>
      <FormDialog
        key={editing === 'new' || !editing ? 'new' : editing.id}
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Record actual' : 'Edit actual'}
        schema={actualSchema}
        defaults={
          editing && editing !== 'new'
            ? { ...editing, hours: editing.type === 'LABOR' ? Number(editing.hours) : null, amount: editing.type === 'EXPENSE' ? Number(editing.amount) : null }
            : { type: 'LABOR', date: today() }
        }
        fields={[
          { name: 'type', label: 'Type', type: 'select', options: options(costs ? ['LABOR', 'EXPENSE'] : ['LABOR']) },
          { name: 'date', label: 'Date', type: 'date' },
          { name: 'developerId', label: 'Developer', type: 'select', blank: 'None', options: developers },
          { name: 'panelId', label: 'Panel', type: 'select', blank: 'None', options: data.panels.map((p) => ({ value: p.id, label: p.name })) },
          { name: 'hours', label: 'Hours (labour)', type: 'number' },
          { name: 'amount', label: `Amount (expense, ${data.currency})`, type: 'number' },
          { name: 'description', label: 'Note', type: 'textarea' },
        ]}
        onSubmit={async (values) => {
          const body = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null && v !== ''));
          await submit(() => (editing === 'new' ? api.post(`${base}/actuals`, body) : api.patch(`${base}/actuals/${(editing as { id: string }).id}`, body)), 'Recorded');
          setEditing(null);
        }}
      />
    </div>
  );
}

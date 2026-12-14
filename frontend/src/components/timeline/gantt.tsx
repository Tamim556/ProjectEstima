'use client';

import { useEffect, useRef, useState } from 'react';
import { EditButton } from '@/components/ui/data-list';
import { Button, Card, Empty, ErrorState, Input, Select, Spinner, Table } from '@/components/ui';
import { useAction, useGet } from '@/hooks';
import { query, api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Project, Schedule } from '@/types';

interface Bar {
  id: string;
  name: string;
  start: string;
  end: string;
  progress: number;
  dependencies: string;
  custom_class?: string;
}

const safeId = (key: string) => key.replace(/[^a-zA-Z0-9]/g, '_');

function toBars(schedule: Schedule, mode: string): Bar[] {
  const done = <T extends { start: string | null; end: string | null }>(list: T[]) =>
    list.filter((x): x is T & { start: string; end: string } => !!x.start && !!x.end);
  if (mode === 'panel')
    return done(schedule.panels).map((p) => ({ id: safeId(p.panelId), name: `${p.name} (${p.hours}h)`, start: p.start, end: p.end, progress: 0, dependencies: '' }));
  if (mode === 'developer')
    return done(schedule.items)
      .sort((a, b) => a.developerName.localeCompare(b.developerName) || a.start.localeCompare(b.start))
      .map((i) => ({
        id: safeId(i.key),
        name: `${i.developerName}: ${i.taskName}`,
        start: i.start,
        end: i.end,
        progress: 0,
        dependencies: '',
        custom_class: i.critical ? 'critical' : '',
      }));
  const tasks = done(schedule.tasks);
  const known = new Set(tasks.map((t) => t.key));
  return tasks.map((t) => ({
    id: safeId(t.key),
    name: `${t.name} – ${t.developers.join(', ')}`,
    start: t.start,
    end: t.end,
    progress: 0,
    dependencies: t.dependsOn.filter((k) => known.has(k)).map(safeId).join(','),
    custom_class: t.critical ? 'critical' : '',
  }));
}

function Chart({ bars, view }: { bars: Bar[]; view: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current!;
    let cancelled = false;
    // Loaded on demand: the library touches the DOM at import time.
    import('frappe-gantt').then(({ default: Gantt }) => {
      if (cancelled) return;
      element.innerHTML = '';
      new Gantt(element, bars, { view_mode: view, readonly: true, today_button: false, popup_on: 'hover' });
    });
    return () => {
      cancelled = true;
      element.innerHTML = '';
    };
  }, [bars, view]);
  return <div ref={host} className="gantt-host overflow-x-auto" />;
}

export function TimelineSection({ project }: { project: Project }) {
  const can = useCan();
  const { act, pending } = useAction();
  const [mode, setMode] = useState('task');
  const [view, setView] = useState('Day');
  const [start, setStart] = useState(project.startDate);
  const { data, error, refetch } = useGet<Schedule>(`/projects/${project.id}/schedule${query({ startDate: start })}`, !!start);
  if (error) return <ErrorState error={error} retry={() => refetch()} />;
  if (!data) return <Spinner />;
  const bars = toBars(data, mode);
  const risks = [...data.risks, ...(data.warnings ?? [])];

  return (
    <div className="space-y-4">
      <Card
        title="Project timeline"
        actions={
          <>
            <label className="flex items-center gap-2 text-xs text-muted">
              Start date
              <Input type="date" className="w-40" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            {can('projects:write') && start !== project.startDate && (
              <Button size="sm" loading={pending} onClick={() => act(() => api.patch(`/projects/${project.id}`, { startDate: start }), 'Start date updated')}>
                Save start date
              </Button>
            )}
            <Select aria-label="Group by" className="w-40" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="panel">Panel-wise</option>
              <option value="task">Task-wise</option>
              <option value="developer">Developer-wise</option>
            </Select>
            <Select aria-label="Zoom" className="w-28" value={view} onChange={(e) => setView(e.target.value)}>
              <option>Day</option>
              <option>Week</option>
              <option>Month</option>
            </Select>
          </>
        }
      >
        <p className="mb-3 text-sm">
          {data.schedulable ? (
            <>
              <b>{data.startDate ?? '—'}</b> → <b>{data.completionDate ?? '—'}</b> · {data.totalWorkingDays} working days ·{' '}
              {data.totalCalendarDays} calendar days
            </>
          ) : (
            <span className="text-danger">This plan cannot be scheduled. See the risks below.</span>
          )}
        </p>
        {bars.length ? <Chart bars={bars} view={view} /> : <Empty>Add panels with hours to see a timeline</Empty>}
        <p className="mt-2 text-xs text-muted">Orange bars are on the critical path: {data.criticalPath.join(' → ') || '—'}</p>
      </Card>
      {!!risks.length && (
        <Card title="Potential delays & warnings">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {[...new Set(risks)].map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Card>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Panel completion">
          <Table
            rows={data.panels}
            rowKey={(p) => p.panelId}
            columns={[
              { header: 'Panel', cell: (p) => p.name },
              { header: 'Hours', align: 'right', cell: (p) => p.hours },
              { header: 'Start', cell: (p) => p.start ?? '—' },
              { header: 'Completion', cell: (p) => p.end ?? '—' },
            ]}
          />
        </Card>
        <Card title="Developer work schedule">
          <Table
            rows={data.developers}
            rowKey={(d) => d.name}
            columns={[
              { header: 'Developer', cell: (d) => d.name },
              { header: 'Hours', align: 'right', cell: (d) => d.hours },
              { header: 'From', cell: (d) => d.start ?? '—' },
              { header: 'To', cell: (d) => d.end ?? '—' },
              { header: 'Utilisation', align: 'right', cell: (d) => `${d.utilizationPct}%` },
            ]}
          />
        </Card>
      </div>
      <Dependencies project={project} />
    </div>
  );
}

interface TaskGraph {
  tasks: { id: string; name: string }[];
  dependencies: { id: string; predecessorId: string; successorId: string; lagDays: number }[];
}

function Dependencies({ project }: { project: Project }) {
  const can = useCan();
  const { act } = useAction();
  const { data } = useGet<TaskGraph>(`/projects/${project.id}/tasks`);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [lag, setLag] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  if (!data) return null;
  const name = (id: string) => data.tasks.find((t) => t.id === id)?.name ?? '?';
  const canWrite = can('projects:write');
  const reset = () => {
    setEditing(null);
    setFrom('');
    setTo('');
    setLag(0);
  };
  const picker = (value: string, set: (v: string) => void, label: string) => (
    <Select aria-label={label} className="w-64" value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}…</option>
      {data.tasks.map((t) => (
        <option key={t.id} value={t.id}>{t.name}</option>
      ))}
    </Select>
  );
  return (
    <Card title="Extra task dependencies">
      <p className="mb-3 text-xs text-muted">QA already follows development within a panel, and deployment follows QA.</p>
      {canWrite && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {picker(from, setFrom, 'Finish this first')}
          {picker(to, setTo, 'Then start this')}
          <label className="flex items-center gap-2 text-xs text-muted">
            Lag (working days)
            <Input type="number" min={0} className="w-20" value={lag} onChange={(e) => setLag(Number(e.target.value))} />
          </label>
          <Button
            size="sm"
            disabled={!from || !to || from === to}
            onClick={() => {
              const body = { predecessorId: from, successorId: to, lagDays: lag };
              const base = `/projects/${project.id}/dependencies`;
              act(async () => {
                await (editing ? api.patch(`${base}/${editing}`, body) : api.post(base, body));
                reset();
              }, editing ? 'Dependency saved' : 'Dependency added');
            }}
          >
            {editing ? 'Save dependency' : 'Add dependency'}
          </Button>
          {editing && (
            <Button variant="outline" size="sm" onClick={reset}>
              Cancel
            </Button>
          )}
        </div>
      )}
      <Table
        rows={data.dependencies}
        rowKey={(d) => d.id}
        empty="No extra dependencies"
        columns={[
          { header: 'Predecessor', cell: (d) => name(d.predecessorId) },
          { header: 'Successor', cell: (d) => name(d.successorId) },
          { header: 'Lag', align: 'right', cell: (d) => d.lagDays },
          {
            header: '',
            align: 'right',
            cell: (d) =>
              canWrite && (
                <span className="inline-flex items-center">
                  <EditButton
                    label="dependency"
                    onClick={() => {
                      setEditing(d.id);
                      setFrom(d.predecessorId);
                      setTo(d.successorId);
                      setLag(d.lagDays);
                    }}
                  />
                  <Button variant="ghost" size="sm" onClick={() => act(() => api.delete(`/projects/${project.id}/dependencies/${d.id}`), 'Removed')}>
                    Remove
                  </Button>
                </span>
              ),
          },
        ]}
      />
    </Card>
  );
}

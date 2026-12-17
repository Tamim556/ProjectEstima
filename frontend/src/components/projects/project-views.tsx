'use client';

import { Check, Lock, Plus, Trash2, Wand2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { EstimateHistory, EstimationSection, LiveSummary } from '@/components/estimation/estimation';
import { ScenariosSection } from '@/components/estimation/scenarios';
import { TimelineSection } from '@/components/timeline/gantt';
import { Badge, Button, Card, Dialog, ErrorState, PageHeader, Select, Spinner } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { ActiveStatus, DataList, EditButton } from '@/components/ui/data-list';
import { useAction, useGet, usePaged } from '@/hooks';
import { cn, money, words } from '@/lib/utils';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Project } from '@/types';
import { PROJECT_STATUSES, PROJECT_TYPES, ProjectForm } from './project-form';
import { DELIVERY_STATUSES, DeliveryLocked, QuotationCard, WorkflowBar } from './quotation';
import { ApisSection, ExpensesSection, PanelsSection, TeamSection } from './sections';
import { TrackingSection } from './tracking';

export function ProjectList() {
  const can = useCan();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [editing, setEditing] = useState<Project | null>(null);
  const list = usePaged<Project>('/projects', { status, type });
  const { act } = useAction();
  const remove = async (p: Project) => {
    if (await confirm('Delete project', `${p.name} will be removed from all lists. This cannot be undone from the app.`))
      act(async () => {
        await api.delete(`/projects/${p.id}`);
        setEditing(null);
      }, 'Project deleted');
  };
  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project has a price and a delivery date. Click a name to open it."
        actions={
          can('projects:write') && (
            <Link href="/projects/new" className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-text">
              <Plus className="h-4 w-4" /> New estimation
            </Link>
          )
        }
      />
      <DataList
        list={list}
        filters={
          <>
            <Select aria-label="Status" className="w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>{words(s)}</option>
              ))}
            </Select>
            <Select aria-label="Type" className="w-48" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {PROJECT_TYPES.map((s) => (
                <option key={s} value={s}>{words(s)}</option>
              ))}
            </Select>
          </>
        }
        columns={[
          {
            header: 'Project',
            cell: (p) => (
              <Link href={`/projects/${p.id}`} className="block hover:underline">
                <span className="font-medium">{p.name}</span>
                <span className="block text-xs text-muted">{p.code} · {p.clientName}</span>
              </Link>
            ),
          },
          { header: 'Manager', cell: (p) => p.manager?.name ?? '—' },
          { header: 'Panels', align: 'right', cell: (p) => p._count.panels },
          ...(can('estimates:read')
            ? [{ header: 'Est. budget', align: 'right' as const, cell: (p: Project) => money(p.estimatedBudget, p.currency) }]
            : []),
          { header: 'Start', cell: (p) => p.startDate },
          { header: 'Est. deadline', cell: (p) => p.estimatedDeadline ?? '—' },
          { header: 'Priority', cell: (p) => words(p.priority) },
          { header: 'Status', cell: (p) => <Badge value={p.status} /> },
          { header: 'Active', cell: (p) => <ActiveStatus name={p.name} active={p.isActive} path={`/projects/${p.id}`} editable={can('projects:write')} /> },
          ...(can('projects:write') || can('projects:delete')
            ? [
                {
                  header: '',
                  align: 'right' as const,
                  cell: (p: Project) => (
                    <div className="flex justify-end gap-1">
                      {can('projects:write') && <EditButton label={p.name} onClick={() => setEditing(p)} />}
                      {can('projects:delete') && (
                        <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => remove(p)}>
                          <Trash2 className="h-4 w-4 text-danger" />
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
      <Dialog open={!!editing} onClose={() => setEditing(null)} title="Edit project" wide>
        {editing && (
          <>
            <nav aria-label="Other things to edit" className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Also edit:</span>
              {[
                ['panels', 'Panels'],
                ['apis', 'APIs'],
                ['team', 'Developers (Team)'],
                ['expenses', 'Tasks & expenses'],
                ['timeline', 'Timeline'],
                ['tracking', 'Tracking'],
              ].map(([tab, label]) => (
                <Link key={tab} href={`/projects/${editing.id}?tab=${tab}`} className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-medium text-primary">
                  {label}
                </Link>
              ))}
            </nav>
            <ProjectForm key={editing.id} project={editing} onSaved={() => setEditing(null)} onCancel={() => setEditing(null)} />
          </>
        )}
      </Dialog>
    </>
  );
}

export function NewProject() {
  const router = useRouter();
  return (
    <>
      <PageHeader title="New project estimation" description="Start with the basics. You can change everything later." />
      <Steps step={1} />
      <Card title="Step 1: Project information" className="max-w-3xl">
        <ProjectForm submitLabel="Create and continue" onSaved={(p) => router.push(`/projects/${p.id}/wizard?step=2`)} />
      </Card>
    </>
  );
}

const STEPS = ['Project', 'Panels', 'APIs', 'Extra costs', 'Price & deadline', 'Send quotation'];

function Steps({ step, id }: { step: number; id?: string }) {
  return (
    <ol className="mb-4 flex flex-wrap gap-2 text-xs">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const body = (
          <span
            aria-current={n === step ? 'step' : undefined}
            className={cn('flex items-center gap-1 rounded-full border border-border px-3 py-1', n === step && 'border-primary font-semibold text-primary')}
          >
            {n < step ? <Check className="h-3 w-3" /> : `${n}.`} {label}
          </span>
        );
        return <li key={label}>{id ? <Link href={`/projects/${id}/wizard?step=${n}`}>{body}</Link> : body}</li>;
      })}
    </ol>
  );
}

export function Wizard({ id, step }: { id: string; step: number }) {
  const router = useRouter();
  const can = useCan();
  const { data: project, error } = useGet<Project>(`/projects/${id}`);
  if (error) return <ErrorState error={error} />;
  if (!project) return <Spinner />;
  const go = (n: number) => router.push(`/projects/${id}/wizard?step=${n}`);
  const canWrite = can('projects:write') && !['COMPLETED', 'CANCELLED'].includes(project.status);

  return (
    <>
      <PageHeader title={`Quotation wizard: ${project.name}`} description={project.code} />
      <Steps step={step} id={id} />
      <div className={cn('grid items-start gap-4', can('estimates:read') && step < 5 && 'xl:grid-cols-[minmax(0,1fr)_17rem]')}>
        <div className="min-w-0 space-y-4">
          {step === 1 && (
            <Card title="Step 1: Project information">
              <ProjectForm project={project} submitLabel="Save and continue" onSaved={() => go(2)} />
            </Card>
          )}
          {step === 2 && <PanelsSection project={project} canWrite={canWrite} />}
          {step === 3 && <ApisSection project={project} canWrite={canWrite} />}
          {step === 4 && <ExpensesSection project={project} canWrite={canWrite} />}
          {step === 5 && (
            <>
              <EstimationSection project={project} />
              <TimelineSection project={project} />
            </>
          )}
          {step === 6 && (
            <>
              <QuotationCard project={project} />
              <p className="text-sm text-muted">Save a version on step 5, download the client quotation, and send it. When the client agrees, approve it here or on the project page.</p>
              <EstimateHistory project={project} />
            </>
          )}
          <div className="flex justify-between">
            <Button variant="outline" disabled={step <= 1} onClick={() => go(step - 1)}>
              Back
            </Button>
            {step < 6 ? (
              <Button onClick={() => go(step + 1)}>Next</Button>
            ) : (
              <Button onClick={() => router.push(`/projects/${id}`)}>Finish</Button>
            )}
          </div>
        </div>
        {can('estimates:read') && step < 5 && (
          <div className="xl:sticky xl:top-4">
            <LiveSummary projectId={id} />
          </div>
        )}
      </div>
    </>
  );
}

const NEXT_STATUS: Record<string, string[]> = {
  DRAFT: ['CANCELLED'],
  ESTIMATED: ['DRAFT', 'SENT', 'REJECTED', 'CANCELLED'],
  SENT: ['ESTIMATED', 'REJECTED', 'CANCELLED'],
  REJECTED: ['ESTIMATED', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  IN_PROGRESS: ['ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ON_HOLD: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['IN_PROGRESS'],
  CANCELLED: ['DRAFT'],
};

function Activity({ projectId }: { projectId: string }) {
  const { data } = useGet<{ id: string; action: string; createdAt: string; user: { name: string } | null }[]>(`/projects/${projectId}/activity`);
  if (!data?.length) return null;
  const describe = (action: string) => {
    const [method, path] = action.split(' ');
    const verb = { POST: 'Added', PATCH: 'Changed', PUT: 'Changed', DELETE: 'Removed' }[method] ?? method;
    const parts = path.split('/').filter((p) => p && p !== 'api' && !p.startsWith(':'));
    return `${verb} ${parts.length > 1 ? parts.slice(1).join(' ') : 'project'}`;
  };
  return (
    <Card title="Recent activity">
      <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
        {data.map((a) => (
          <li key={a.id}>
            <b>{a.user?.name ?? 'System'}</b> · {describe(a.action)}
            <div className="text-muted">{new Date(a.createdAt).toLocaleString()}</div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ProjectDetail({ id, tab }: { id: string; tab: string }) {
  const router = useRouter();
  const can = useCan();
  const { act } = useAction();
  const [editing, setEditing] = useState(false);
  const { data: project, error } = useGet<Project>(`/projects/${id}`);
  if (error) return <ErrorState error={error} />;
  if (!project) return <Spinner />;
  const canWrite = can('projects:write') && !['COMPLETED', 'CANCELLED'].includes(project.status);
  const costs = can('estimates:read');

  const delivering = DELIVERY_STATUSES.includes(project.status);
  // Quotation tabs first, then the delivery tabs that open once the client approves.
  const tabs = [
    ['overview', 'Overview', true, false],
    ['panels', 'Panels', true, false],
    ['apis', 'APIs', true, false],
    ['expenses', 'Tasks & expenses', true, false],
    ['estimate', 'Price', costs, false],
    ['timeline', 'Deadline', true, false],
    ['scenarios', 'What-if teams', costs, false],
    ['team', 'Team', true, true],
    ['tracking', 'Tracking', true, true],
  ] as const;
  const active = tabs.some(([key, , show]) => key === tab && show) ? tab : 'overview';
  const hints: Record<string, string> = {
    panels: 'Quotation 1: list the parts of the software and how long each takes.',
    apis: 'Quotation 2: add outside services such as SMS or payment. Skip if there are none.',
    expenses: 'Quotation 3: add other costs such as design, hosting or licences.',
    estimate: 'Quotation 4: check the price, save it and download the client quotation.',
    timeline: 'The estimated delivery date, worked out from the scope.',
    scenarios: 'Compare different teams before deciding.',
    team: 'Delivery: choose who works on each panel.',
    tracking: 'Delivery: record real hours and costs while the project runs.',
  };

  const facts: [string, React.ReactNode][] = [
    ['Client', project.clientName],
    ['Type', project.types.map(words).join(', ')],
    ['Manager', project.manager?.name ?? '—'],
    ['Priority', words(project.priority)],
    ['Currency', project.currency],
    ['Start date', project.startDate],
    ['Estimated deadline', project.estimatedDeadline ?? '—'],
    ['Actual completion', project.actualCompletionDate ?? '—'],
    ...(costs
      ? ([
          ['Estimated budget', money(project.estimatedBudget, project.currency)],
          ['Actual budget', money(project.actualBudget, project.currency)],
        ] as [string, string][])
      : []),
    ['Developers', project.developers.join(', ') || '—'],
  ];

  return (
    <>
      <PageHeader
        title={project.name}
        description={<span className="flex items-center gap-2">{project.code} <Badge value={project.status} />{!project.isActive && <Badge value="INACTIVE" />}</span>}
        actions={
          <>
            {can('projects:write') && (
              <>
                <Select
                  aria-label="Change status"
                  className="w-44"
                  value=""
                  onChange={async (e) => {
                    const status = e.target.value;
                    if (status && (await confirm('Change status', `Move this project to ${words(status)}?`, 'Change')))
                      act(() => api.patch(`/projects/${id}`, { status }), 'Status updated');
                  }}
                >
                  <option value="">Change status…</option>
                  {NEXT_STATUS[project.status]?.map((s) => (
                    <option key={s} value={s}>{words(s)}</option>
                  ))}
                </Select>
                <ActiveStatus name={project.name} active={project.isActive} path={`/projects/${id}`} editable />
                <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
                <Link href={`/projects/${id}/wizard?step=2`} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-text">
                  <Wand2 className="h-4 w-4" /> Wizard
                </Link>
              </>
            )}
            {can('projects:delete') && (
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                aria-label="Delete project"
                onClick={async () => {
                  if (await confirm('Delete project', `${project.name} will be removed from all lists.`))
                    act(async () => {
                      await api.delete(`/projects/${id}`);
                      router.replace('/projects');
                    }, 'Project deleted');
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </>
        }
      />
      <WorkflowBar project={project} />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
        {tabs.filter(([, , show]) => show).map(([key, label, , isDelivery], i, shown) => (
          <span key={key} className="flex items-center">
            {isDelivery && !shown[i - 1]?.[3] && <span aria-hidden className="mx-2 h-5 w-px bg-border" />}
            <Link
              href={`/projects/${id}?tab=${key}`}
              className={cn('flex items-center gap-1 whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm', active === key && 'border-primary font-semibold text-primary', isDelivery && !delivering && 'text-muted')}
            >
              {label}
              {isDelivery && !delivering && <Lock className="h-3 w-3" />}
            </Link>
          </span>
        ))}
      </nav>

      {hints[active] && <p className="mb-4 text-sm text-muted">{hints[active]}</p>}

      {active === 'overview' && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
          <QuotationCard project={project} />
          <Card title="Project overview">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            {project.description && <p className="mt-4 whitespace-pre-wrap text-sm">{project.description}</p>}
          </Card>
          </div>
          <div className="space-y-4">
            {costs && <LiveSummary projectId={id} />}
            {can('projects:write') && <Activity projectId={id} />}
          </div>
        </div>
      )}
      {active === 'panels' && <PanelsSection project={project} canWrite={canWrite} />}
      {active === 'apis' && <ApisSection project={project} canWrite={canWrite} />}
      {active === 'team' && (delivering ? <TeamSection project={project} canWrite={canWrite} /> : <DeliveryLocked project={project} />)}
      {active === 'expenses' && <ExpensesSection project={project} canWrite={canWrite} />}
      {active === 'estimate' && <EstimationSection project={project} />}
      {active === 'timeline' && <TimelineSection key={project.startDate} project={project} />}
      {active === 'scenarios' && <ScenariosSection project={project} />}
      {active === 'tracking' && (delivering ? <TrackingSection project={project} /> : <DeliveryLocked project={project} />)}

      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit project" wide>
        <ProjectForm project={project} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </Dialog>
    </>
  );
}

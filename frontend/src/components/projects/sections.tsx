'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Card, Column, ErrorState, Spinner, Table } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { Field, FormDialog } from '@/components/ui/form';
import { LoadBar } from '@/components/developers/developer-views';
import { useAction, useGet } from '@/hooks';
import { money, options, words } from '@/lib/utils';
import { assignmentSchema, expenseSchema, integrationSchema, panelSchema } from '@/schemas';
import { api, query } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Assignment, CatalogApi, Developer, Expense, Integration, Panel, Project, Workload } from '@/types';

const COMPLEXITY = options(['LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH']);
const ROLES = ['FRONTEND', 'BACKEND', 'FULL_STACK', 'QA', 'UI_UX', 'DEVOPS', 'PROJECT_MANAGER'];
const CATEGORIES = [
  'UI_UX_DESIGN', 'DATABASE_ARCHITECTURE', 'SYSTEM_ARCHITECTURE', 'DEVOPS_SETUP', 'SERVER_CONFIGURATION', 'HOSTING',
  'SECURITY_TESTING', 'QA_TESTING', 'DOCUMENTATION', 'DEPLOYMENT', 'PROJECT_MANAGEMENT', 'MAINTENANCE', 'CUSTOM',
];

/** Developer picker data; empty for roles that cannot list developers. */
export function useDevelopers() {
  const can = useCan();
  const result = useGet<Developer[]>(`/developers${query({ pageSize: 100, scope: 'all' })}`, can('developers:read'));
  return (result.data ?? []).map((d) => ({
    value: d.id,
    label: `${d.fullName} (${d.designation})${d.isActive ? '' : ' - inactive'}`,
    disabled: !d.isActive,
  }));
}

interface CrudProps<T> {
  title: string;
  path: string;
  columns: Column<T>[];
  fields: Field[];
  schema: any;
  defaults: Record<string, unknown>;
  canWrite: boolean;
  addLabel: string;
  note?: React.ReactNode;
}

/** List + add / edit / delete for one nested project resource. */
function Crud<T extends { id: string }>({ title, path, columns, fields, schema, defaults, canWrite, addLabel, note }: CrudProps<T>) {
  const { act, submit } = useAction();
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const { data, error, refetch } = useGet<T[]>(path);

  const all: Column<T>[] = canWrite
    ? [
        ...columns,
        {
          header: '',
          align: 'right',
          cell: (row) => (
            <span className="inline-flex">
              <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(row)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete"
                onClick={async () => {
                  if (await confirm(`Remove from ${title.toLowerCase()}`, 'This recalculates the estimate.'))
                    act(() => api.delete(`${path}/${row.id}`), 'Removed');
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </span>
          ),
        },
      ]
    : columns;

  return (
    <Card
      title={title}
      actions={
        canWrite && (
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> {addLabel}
          </Button>
        )
      }
    >
      {note}
      {!canWrite && (
        <p className="mb-3 rounded-lg bg-hover px-3 py-2 text-sm text-muted">
          You can view this list but not change it. Ask an administrator, or check that the project is not completed or cancelled.
        </p>
      )}
      {error ? <ErrorState error={error} retry={() => refetch()} /> : !data ? <Spinner /> : <Table columns={all} rows={data} rowKey={(r) => r.id} empty={canWrite ? `Nothing here yet. Click "${addLabel}" to start.` : 'Nothing here yet'} />}
      <FormDialog
        key={editing === 'new' || !editing ? 'new' : editing.id}
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? addLabel : 'Edit'}
        schema={schema}
        fields={fields}
        defaults={editing && editing !== 'new' ? (editing as unknown as Record<string, unknown>) : defaults}
        onSubmit={async (values) => {
          // Catalog defaults apply when these are left blank on a new integration.
          const body = editing === 'new' ? Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null && v !== undefined)) : values;
          await submit(() => (editing === 'new' ? api.post(path, body) : api.patch(`${path}/${(editing as T).id}`, body)));
          setEditing(null);
        }}
      />
    </Card>
  );
}

export function PanelsSection({ project, canWrite }: { project: Project; canWrite: boolean }) {
  const hours = (label: string, name: string, help: string): Field => ({ name, label, type: 'number', help });
  return (
    <Crud<Panel>
      title="Panels / modules"
      addLabel="Add panel"
      path={`/projects/${project.id}/panels`}
      canWrite={canWrite}
      schema={panelSchema}
      defaults={{ frontendComplexity: 'MEDIUM', backendComplexity: 'MEDIUM', databaseComplexity: 'MEDIUM', sortOrder: 0, screens: 0, crudModules: 0 }}
      fields={[
        { name: 'name', label: 'Panel name' },
        { name: 'frontendComplexity', label: 'Frontend complexity', type: 'select', options: COMPLEXITY },
        { name: 'backendComplexity', label: 'Backend complexity', type: 'select', options: COMPLEXITY },
        { name: 'databaseComplexity', label: 'Database complexity', type: 'select', options: COMPLEXITY },
        { name: 'screens', label: 'Number of screens', type: 'number' },
        { name: 'crudModules', label: 'Number of CRUD modules', type: 'number' },
        hours('Frontend hours', 'frontendHours', 'Blank: derived from screens'),
        hours('Backend hours', 'backendHours', 'Blank: derived from CRUD modules'),
        { name: 'sortOrder', label: 'Display order', type: 'number', advanced: true },
        { ...hours('QA (testing) hours', 'qaHours', 'Blank: calculated automatically'), advanced: true },
        { ...hours('Deployment hours', 'deploymentHours', 'Blank: none'), advanced: true },
        { name: 'requiresAuth', label: 'Requires authentication', type: 'checkbox' },
        { name: 'requiresRbac', label: 'Requires roles & permissions', type: 'checkbox' },
        { name: 'description', label: 'Description', type: 'textarea', advanced: true },
        { name: 'integrationRequirements', label: 'Integration requirements', type: 'textarea', advanced: true },
      ]}
      columns={[
        { header: 'Panel', cell: (p) => <span className="font-medium">{p.name}</span> },
        { header: 'FE / BE / DB', cell: (p) => [p.frontendComplexity, p.backendComplexity, p.databaseComplexity].map(words).join(' / ') },
        { header: 'Frontend h', align: 'right', cell: (p) => p.effectiveHours.FRONTEND },
        { header: 'Backend h', align: 'right', cell: (p) => p.effectiveHours.BACKEND },
        { header: 'QA h', align: 'right', cell: (p) => p.effectiveHours.QA },
        { header: 'Deploy h', align: 'right', cell: (p) => p.effectiveHours.DEPLOYMENT },
      ]}
      note={<p className="mb-2 text-xs text-muted">Hours shown include complexity multipliers and overheads.</p>}
    />
  );
}

export function ApisSection({ project, canWrite }: { project: Project; canWrite: boolean }) {
  const can = useCan();
  const developers = useDevelopers();
  const panels = useGet<Panel[]>(`/projects/${project.id}/panels`);
  const catalog = useGet<CatalogApi[]>(`/third-party-apis${query({ pageSize: 100, scope: 'all' })}`, can('estimates:read'));
  const fees = can('estimates:read');
  return (
    <Crud<Integration>
      title="Third-party API integrations"
      addLabel="Add integration"
      path={`/projects/${project.id}/apis`}
      canWrite={canWrite && fees}
      schema={integrationSchema}
      defaults={{}}
      fields={[
        { name: 'apiId', label: 'API from catalog', type: 'select', blank: 'Choose…', options: catalog.data?.map((a) => ({ value: a.id, label: `${a.name} – ${a.provider}${a.isActive ? '' : ' - inactive'}`, disabled: !a.isActive })) },
        { name: 'panelId', label: 'Panel', type: 'select', blank: 'Project-wide', options: panels.data?.map((p) => ({ value: p.id, label: p.name })) },
        { name: 'developerId', label: 'Developer', type: 'select', blank: 'Unassigned', options: developers },
        { name: 'hours', label: 'Integration hours', type: 'number', help: 'Blank: catalog value' },
        { name: 'setupCost', label: 'One-time setup cost', type: 'number', help: 'Blank: catalog value' },
        { name: 'monthlyCost', label: 'Monthly subscription', type: 'number', help: 'Blank: catalog value' },
        { name: 'annualCost', label: 'Annual subscription', type: 'number', help: 'Blank: catalog value' },
        { name: 'notes', label: 'Notes', type: 'textarea', advanced: true },
      ]}
      columns={[
        { header: 'API', cell: (a) => (<><span className="font-medium">{a.name}</span><span className="block text-xs text-muted">{a.provider}</span></>) },
        { header: 'Complexity', cell: (a) => words(a.complexity) },
        { header: 'Panel', cell: (a) => a.panelName ?? 'Project-wide' },
        { header: 'Developer', cell: (a) => a.developerName ?? 'Unassigned' },
        { header: 'Hours', align: 'right', cell: (a) => a.hours },
        ...(fees
          ? [
              { header: 'Setup', align: 'right' as const, cell: (a: Integration) => money(a.setupCost) },
              { header: 'Monthly', align: 'right' as const, cell: (a: Integration) => money(a.monthlyCost) },
              { header: 'Annual', align: 'right' as const, cell: (a: Integration) => money(a.annualCost) },
            ]
          : []),
      ]}
      note={
        <p className="mb-2 text-xs text-muted">
          Subscriptions are reported separately from development cost.{' '}
          {fees && <Link href="/apis" className="text-primary">Manage the catalog</Link>}
        </p>
      }
    />
  );
}

export function TeamSection({ project, canWrite }: { project: Project; canWrite: boolean }) {
  const can = useCan();
  const developers = useDevelopers();
  const panels = useGet<Panel[]>(`/projects/${project.id}/panels`);
  const range = query({ from: project.startDate, to: project.estimatedDeadline ?? project.startDate });
  const workload = useGet<Workload[]>(`/developers/workload${range}`, can('developers:read'));
  const end = new Date(`${project.startDate}T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth() + 3);
  return (
    <div className="space-y-4">
      <Crud<Assignment>
        title="Developer assignments"
        addLabel="Assign developer"
        path={`/projects/${project.id}/assignments`}
        canWrite={canWrite && can('assignments:write')}
        schema={assignmentSchema}
        defaults={{ role: 'FULL_STACK', allocationPct: 100, status: 'PLANNED', startDate: project.startDate, expectedEndDate: end.toISOString().slice(0, 10) }}
        fields={[
          { name: 'panelId', label: 'Panel', type: 'select', blank: 'Choose…', options: panels.data?.map((p) => ({ value: p.id, label: p.name })) },
          { name: 'developerId', label: 'Developer', type: 'select', blank: 'Choose…', options: developers },
          { name: 'role', label: 'Role', type: 'select', options: options(ROLES) },
          { name: 'allocationPct', label: 'Allocation %', type: 'number' },
          { name: 'assignedHours', label: 'Assigned hours', type: 'number', help: 'Blank: share the panel’s remaining hours' },
          { name: 'status', label: 'Status', type: 'select', options: options(['PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED']) },
          { name: 'startDate', label: 'Start date', type: 'date' },
          { name: 'expectedEndDate', label: 'Expected end date', type: 'date' },
        ]}
        columns={[
          { header: 'Panel', cell: (a) => a.panelName },
          { header: 'Developer', cell: (a) => <span className="font-medium">{a.developerName}</span> },
          { header: 'Role', cell: (a) => words(a.role) },
          { header: 'Hours', align: 'right', cell: (a) => a.assignedHours ?? 'Auto' },
          { header: 'Allocation', align: 'right', cell: (a) => `${a.allocationPct}%` },
          { header: 'Window', cell: (a) => `${a.startDate} → ${a.expectedEndDate}` },
          { header: 'Status', cell: (a) => <Badge value={a.status} /> },
        ]}
      />
      {workload.data && (
        <Card title="Developer availability during this project (peak allocation, all projects)">
          <Table
            rows={workload.data}
            rowKey={(w) => w.id}
            columns={[
              { header: 'Developer', cell: (w) => w.name },
              { header: 'Peak allocation', cell: (w) => <LoadBar pct={w.allocationPct} /> },
              { header: 'Remaining', align: 'right', cell: (w) => `${w.remainingPct}% (${w.remainingHoursPerDay}h/day)` },
              { header: 'Availability', cell: (w) => <Badge value={w.availability} /> },
            ]}
          />
        </Card>
      )}
    </div>
  );
}

export function ExpensesSection({ project, canWrite }: { project: Project; canWrite: boolean }) {
  const can = useCan();
  const developers = useDevelopers();
  const fees = can('estimates:read');
  return (
    <Crud<Expense>
      title="Additional tasks & expenses"
      addLabel="Add task or expense"
      path={`/projects/${project.id}/expenses`}
      canWrite={canWrite && fees}
      schema={expenseSchema}
      defaults={{ category: 'CUSTOM', estimatedHours: 0, fixedCost: 0, recurrence: 'ONE_TIME' }}
      fields={[
        { name: 'name', label: 'Task name' },
        { name: 'category', label: 'Category', type: 'select', options: options(CATEGORIES) },
        { name: 'developerId', label: 'Assigned developer', type: 'select', blank: 'Unassigned', options: developers },
        { name: 'estimatedHours', label: 'Estimated hours', type: 'number' },
        { name: 'hourlyRate', label: 'Hourly rate', type: 'number', help: 'Blank: developer or default rate', advanced: true },
        { name: 'fixedCost', label: 'Fixed cost', type: 'number', help: 'Licences, servers and other expenses' },
        { name: 'recurrence', label: 'Fixed cost recurs', type: 'select', options: options(['ONE_TIME', 'MONTHLY', 'ANNUAL']) },
        { name: 'startDate', label: 'Start date', type: 'date', advanced: true },
        { name: 'expectedDate', label: 'Expected completion', type: 'date', advanced: true },
        { name: 'description', label: 'Description', type: 'textarea' },
      ]}
      columns={[
        { header: 'Task', cell: (e) => <span className="font-medium">{e.name}</span> },
        { header: 'Category', cell: (e) => words(e.category) },
        { header: 'Developer', cell: (e) => e.developerName ?? '—' },
        { header: 'Hours', align: 'right', cell: (e) => e.estimatedHours },
        ...(fees
          ? [
              { header: 'Fixed cost', align: 'right' as const, cell: (e: Expense) => `${money(e.fixedCost)}${e.recurrence === 'ONE_TIME' ? '' : ` / ${words(e.recurrence)}`}` },
              { header: 'One-time total', align: 'right' as const, cell: (e: Expense) => money(e.totalCost, project.currency) },
            ]
          : []),
      ]}
    />
  );
}

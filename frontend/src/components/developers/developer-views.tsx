'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Card, Dialog, ErrorState, PageHeader, Select, Spinner, Stat, Table } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { ActiveStatus, DataList, EditButton } from '@/components/ui/data-list';
import { Field, FormDialog, SchemaForm } from '@/components/ui/form';
import { useAction, useGet, usePaged } from '@/hooks';
import { money, options, today, words } from '@/lib/utils';
import { developerSchema } from '@/schemas';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Developer } from '@/types';

const LEVELS = ['JUNIOR', 'MID', 'SENIOR', 'EXPERT'];
const AVAILABILITY = ['AVAILABLE', 'PARTIALLY_AVAILABLE', 'ON_LEAVE', 'UNAVAILABLE'];

export function LoadBar({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-2">
      <div role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Allocation" className="h-2 w-24 overflow-hidden rounded-full bg-hover">
        <div className="h-full rounded-full bg-(--series-1)" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className="text-xs tabular-nums">{pct}%</span>
    </div>
  );
}

function DeveloperForm({ developer, open, onClose }: { developer?: Developer; open: boolean; onClose: () => void }) {
  const { submit } = useAction();
  const departments = useGet<{ id: string; name: string }[]>('/departments', open);
  const settings = useGet<{ general: { workingDaysPerMonth: number }; calculation?: { dailyHours: number } }>('/settings', open);
  const fields: Field[] = [
    { name: 'fullName', label: 'Full name' },
    { name: 'employeeId', label: 'Employee ID' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', advanced: true, label: 'Phone' },
    { name: 'designation', label: 'Designation' },
    { name: 'departmentId', advanced: true, label: 'Department', type: 'select', blank: 'None', options: departments.data?.map((d) => ({ value: d.id, label: d.name })) },
    { name: 'skills', label: 'Skills / technologies', help: 'Comma separated', wide: true },
    { name: 'experienceLevel', label: 'Experience level', type: 'select', options: options(LEVELS) },
    { name: 'employmentType', label: 'Employment type', type: 'select', options: options(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']) },
    { name: 'monthlySalary', label: 'Monthly salary (base currency)', type: 'number', help: 'Hourly rate is calculated on save' },
    { name: 'workingDaysPerMonth', advanced: true, label: 'Working days per month', type: 'number' },
    { name: 'workingHoursPerDay', advanced: true, label: 'Working hours per day', type: 'number' },
    { name: 'joiningDate', label: 'Joining date', type: 'date' },
    { name: 'availability', label: 'Availability', type: 'select', options: options(AVAILABILITY) },
  ];
  // Wait for select options, otherwise the form would start with the wrong choice.
  const ready = open && !!departments.data && !!settings.data;
  return (
    <FormDialog
      open={ready}
      onClose={onClose}
      title={developer ? 'Edit developer' : 'Add developer'}
      schema={developerSchema}
      fields={fields}
      defaults={
        developer
          ? { ...developer }
          : {
              experienceLevel: 'MID',
              employmentType: 'FULL_TIME',
              availability: 'AVAILABLE',
              workingDaysPerMonth: settings.data?.general.workingDaysPerMonth,
              workingHoursPerDay: settings.data?.calculation?.dailyHours,
              joiningDate: today(),
            }
      }
      onSubmit={async (values) => {
        await submit(() => (developer ? api.patch(`/developers/${developer.id}`, values) : api.post('/developers', values)));
        onClose();
      }}
    />
  );
}

function Departments({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act, submit } = useAction();
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const { data } = useGet<{ id: string; name: string }[]>('/departments', open);
  return (
    <Dialog open={open} onClose={onClose} title="Departments">
      <SchemaForm
        key={editing?.id ?? `new-${data?.length}`}
        schema={developerSchema.pick({ designation: true })}
        fields={[{ name: 'designation', label: editing ? 'Rename department' : 'New department' }]}
        defaults={{ designation: editing?.name }}
        submitLabel={editing ? 'Save' : 'Add department'}
        onCancel={editing ? () => setEditing(null) : undefined}
        onSubmit={async ({ designation }) => {
          await submit(() => (editing ? api.patch(`/departments/${editing.id}`, { name: designation }) : api.post('/departments', { name: designation })));
          setEditing(null);
        }}
      />
      <ul className="mt-3 divide-y divide-border text-sm">
        {data?.map((d) => (
          <li key={d.id} className="flex items-center justify-between py-1">
            {d.name}
            <span>
              <EditButton label={d.name} onClick={() => setEditing(d)} />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${d.name}`}
                onClick={async () => {
                  if (await confirm('Delete department', `Developers in ${d.name} will have no department.`)) act(() => api.delete(`/departments/${d.id}`), 'Deleted');
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export function DeveloperList() {
  const can = useCan();
  const [editing, setEditing] = useState<Developer | null>(null);
  const [level, setLevel] = useState('');
  const [availability, setAvailability] = useState('');
  const [adding, setAdding] = useState(false);
  const [department, setDepartment] = useState(false);
  const list = usePaged<Developer>('/developers', { experienceLevel: level, availability });
  const canWrite = can('developers:write') && can('salary:read');

  return (
    <>
      <PageHeader
        title="Developers"
        description="Your team, their salary and how busy they are."
        actions={
          canWrite && (
            <>
              <Button variant="outline" onClick={() => setDepartment(true)}>
                Departments
              </Button>
              <Button onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" /> Add developer
              </Button>
            </>
          )
        }
      />
      <DataList
        list={list}
        filters={
          <>
            <Select aria-label="Experience level" className="w-44" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">All levels</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{words(l)}</option>
              ))}
            </Select>
            <Select aria-label="Availability" className="w-48" value={availability} onChange={(e) => setAvailability(e.target.value)}>
              <option value="">Any availability</option>
              {AVAILABILITY.map((a) => (
                <option key={a} value={a}>{words(a)}</option>
              ))}
            </Select>
          </>
        }
        columns={[
          {
            header: 'Developer',
            cell: (d) => (
              <Link href={`/developers/${d.id}`} className="block hover:underline">
                <span className="font-medium">{d.fullName}</span>
                <span className="block text-xs text-muted">{d.employeeId} · {d.designation}</span>
              </Link>
            ),
          },
          { header: 'Level', cell: (d) => <Badge value={d.experienceLevel} /> },
          { header: 'Skills', cell: (d) => d.skills.join(', ') || '—' },
          ...(can('salary:read')
            ? [
                { header: 'Monthly salary', align: 'right' as const, cell: (d: Developer) => d.monthlySalary?.toLocaleString() },
                { header: 'Hourly rate', align: 'right' as const, cell: (d: Developer) => d.hourlyRate?.toFixed(2) },
              ]
            : []),
          { header: 'Workload', cell: (d) => <LoadBar pct={d.currentAllocationPct} /> },
          { header: 'Availability', cell: (d) => <Badge value={d.availability} /> },
          { header: 'Status', cell: (d) => <ActiveStatus name={d.fullName} active={d.isActive} path={`/developers/${d.id}`} editable={canWrite} /> },
          ...(canWrite ? [{ header: '', align: 'right' as const, cell: (d: Developer) => <EditButton label={d.fullName} onClick={() => setEditing(d)} /> }] : []),
        ]}
      />
      <DeveloperForm open={adding} onClose={() => setAdding(false)} />
      {editing && <DeveloperForm key={editing.id} developer={editing} open onClose={() => setEditing(null)} />}
      <Departments open={department} onClose={() => setDepartment(false)} />
    </>
  );
}

export function DeveloperProfile({ id }: { id: string }) {
  const can = useCan();
  const router = useRouter();
  const { act } = useAction();
  const [editing, setEditing] = useState(false);
  const { data: d, error } = useGet<Developer>(`/developers/${id}`);
  if (error) return <ErrorState error={error} />;
  if (!d) return <Spinner />;

  return (
    <>
      <PageHeader
        title={d.isActive ? d.fullName : `${d.fullName} (inactive)`}
        description={`${d.designation} · ${d.department?.name ?? 'No department'} · ${d.email}${d.phone ? ` · ${d.phone}` : ''}`}
        actions={
          can('developers:write') && (
            <>
              {can('salary:read') && <ActiveStatus name={d.fullName} active={d.isActive} path={`/developers/${d.id}`} editable />}
              {can('salary:read') && (
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
              )}
              <Button
                variant="danger"
                onClick={async () => {
                  if (await confirm('Delete developer', `${d.fullName} will be removed. Past estimates keep their figures.`))
                    act(async () => {
                      await api.delete(`/developers/${id}`);
                      router.replace('/developers');
                    }, 'Developer deleted');
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {can('salary:read') && (
          <>
            <Stat label="Monthly salary" value={money(d.monthlySalary)} hint={`${d.workingDaysPerMonth} days × ${d.workingHoursPerDay}h`} />
            <Stat label="Hourly rate" value={money(d.hourlyRate)} />
          </>
        )}
        <Stat label="Allocated today" value={`${d.currentAllocationPct}%`} hint={<LoadBar pct={d.currentAllocationPct} />} />
        <Stat label="Available capacity" value={`${d.availableHoursPerDay}h / day`} hint={words(d.availability)} />
      </div>
      <Card title="Assigned projects">
        <Table
          rows={d.assignments}
          rowKey={(a) => a.id}
          empty="No open assignments"
          columns={[
            { header: 'Project', cell: (a) => <Link href={`/projects/${a.projectId}`} className="hover:underline">{a.projectName}</Link> },
            { header: 'Panel', cell: (a) => a.panelName },
            { header: 'Role', cell: (a) => words(a.role) },
            { header: 'Allocation', align: 'right', cell: (a) => `${a.allocationPct}%` },
            { header: 'From', cell: (a) => a.startDate },
            { header: 'To', cell: (a) => a.expectedEndDate },
          ]}
        />
      </Card>
      <p className="mt-3 text-xs text-muted">
        {words(d.experienceLevel)} · {words(d.employmentType)} · joined {d.joiningDate} · {d.skills.join(', ')}
      </p>
      <DeveloperForm developer={d} open={editing} onClose={() => setEditing(false)} />
    </>
  );
}

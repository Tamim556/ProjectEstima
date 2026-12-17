'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, Input, PageHeader, Select, Spinner, Table, Textarea } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { ActiveStatus, EditButton, ScopeToggle } from '@/components/ui/data-list';
import { FormDialog, SchemaForm } from '@/components/ui/form';
import { Clients } from './clients-view';
import { SearchSelect } from '@/components/ui/search-select';
import { useAction, useGet, usePaged } from '@/hooks';
import { cn, currencyOptions, options, words } from '@/lib/utils';
import { holidaySchema, userEditSchema, userSchema } from '@/schemas';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';

type Json = Record<string, unknown>;
interface AllSettings {
  company: Json & { logo: string | null };
  general: Json;
  calculation: Json;
}

/** Renders every value in a settings group, including nested maps, so none is hard to reach. */
function GroupEditor({ group, initial }: { group: 'general' | 'calculation'; initial: Json }) {
  const { act, pending } = useAction();
  const [value, setValue] = useState<Json>(initial);

  const field = (label: string, current: unknown, change: (v: unknown) => void) => {
    if (typeof current === 'boolean')
      return (
        <label key={label} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={current} onChange={(e) => change(e.target.checked)} /> {label}
        </label>
      );
    return (
      <label key={label} className="block text-xs text-muted">
        {label}
        <Input
          className="mt-1 text-text"
          type={typeof current === 'number' ? 'number' : 'text'}
          step="any"
          value={String(current)}
          onChange={(e) => change(typeof current === 'number' ? Number(e.target.value) : e.target.value)}
        />
      </label>
    );
  };
  const title = (key: string) => words(key.replace(/([a-z])([A-Z])/g, '$1 $2')).replace('Pct', '%').replace('Rbac', 'Roles');
  const set = (key: string, v: unknown) => setValue({ ...value, [key]: v });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(value).map(([key, current]) => {
          if (key === 'weekendDays')
            return (
              <fieldset key={key} className="text-sm">
                <legend className="text-xs text-muted">Weekend days</legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) => {
                    const days = current as number[];
                    return (
                      <label key={day} className="flex items-center gap-1">
                        <input type="checkbox" checked={days.includes(i)} onChange={(e) => set(key, e.target.checked ? [...days, i].sort() : days.filter((d) => d !== i))} />
                        {day}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          if (typeof current === 'object' && current)
            return (
              <fieldset key={key} className="space-y-2 rounded-lg border border-border p-3">
                <legend className="px-1 text-xs font-semibold">{title(key)}</legend>
                {Object.entries(current as Json).map(([k, v]) => field(words(k), v, (next) => set(key, { ...(current as Json), [k]: next })))}
              </fieldset>
            );
          if (key === 'currency')
            return (
              <div key={key} className="text-xs text-muted">
                <span className="mb-1 block">Base currency</span>
                <SearchSelect ariaLabel="Base currency" value={String(current)} onChange={(v) => set(key, v)} options={currencyOptions(String(current))} />
              </div>
            );
          return field(title(key), current, (next) => set(key, next));
        })}
      </div>
      <Button className="mt-4" loading={pending} onClick={() => act(() => api.put(`/settings/${group}`, value), 'Settings saved')}>
        Save
      </Button>
    </>
  );
}

function CompanyEditor({ initial }: { initial: AllSettings['company'] }) {
  const { act, pending } = useAction();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const text = (key: string, label: string) => (
    <label className="block text-xs text-muted">
      {label}
      <Input className="mt-1 text-text" value={String(value[key] ?? '')} onChange={(e) => setValue({ ...value, [key]: e.target.value })} />
    </label>
  );

  function pickLogo(file?: File) {
    setError('');
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 500_000) return setError('Use a PNG or JPEG under 500 KB');
    const reader = new FileReader();
    reader.onload = () => setValue((v) => ({ ...v, logo: reader.result as string }));
    reader.readAsDataURL(file);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {text('name', 'Company name')}
      {text('email', 'Email')}
      {text('phone', 'Phone')}
      {text('address', 'Address')}
      <label className="block text-xs text-muted sm:col-span-2">
        Terms and conditions
        <Textarea rows={6} className="mt-1 text-text" value={String(value.terms)} onChange={(e) => setValue({ ...value, terms: e.target.value })} />
      </label>
      <div className="text-xs text-muted sm:col-span-2">
        Company logo
        <div className="mt-1 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise */}
          {value.logo && <img src={value.logo} alt="Company logo" className="h-12 rounded border border-border bg-white p-1" />}
          <input type="file" accept="image/png,image/jpeg" onChange={(e) => pickLogo(e.target.files?.[0])} />
          {value.logo && <Button variant="ghost" size="sm" onClick={() => setValue({ ...value, logo: null })}>Remove</Button>}
        </div>
        {error && <p className="mt-1 text-danger">{error}</p>}
      </div>
      <div>
        <Button loading={pending} onClick={() => act(() => api.put('/settings/company', value), 'Company saved')}>Save</Button>
      </div>
    </div>
  );
}

function Holidays() {
  const { act, submit } = useAction();
  const { data } = useGet<{ id: string; date: string; name: string }[]>('/settings/holidays');
  const [editing, setEditing] = useState<{ id: string; date: string; name: string } | null>(null);
  if (!data) return <Spinner />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SchemaForm
        key={data.length}
        schema={holidaySchema}
        submitLabel="Add holiday"
        fields={[
          { name: 'date', label: 'Date', type: 'date' },
          { name: 'name', label: 'Holiday name' },
        ]}
        onSubmit={(values) => submit(() => api.post('/settings/holidays', values), 'Holiday added')}
      />
      <Table
        rows={data}
        rowKey={(h) => h.id}
        empty="No public holidays"
        columns={[
          { header: 'Date', cell: (h) => h.date },
          { header: 'Name', cell: (h) => h.name },
          {
            header: '',
            align: 'right',
            cell: (h) => (
              <span className="inline-flex">
                <EditButton label={h.name} onClick={() => setEditing(h)} />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete holiday"
                  onClick={async () => {
                    if (await confirm('Delete holiday', h.name)) act(() => api.delete(`/settings/holidays/${h.id}`), 'Deleted');
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </span>
            ),
          },
        ]}
      />
      <FormDialog
        key={editing?.id}
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Edit holiday"
        schema={holidaySchema}
        defaults={{ ...editing }}
        fields={[
          { name: 'date', label: 'Date', type: 'date' },
          { name: 'name', label: 'Holiday name' },
        ]}
        onSubmit={async (values) => {
          await submit(() => api.patch(`/settings/holidays/${editing!.id}`, values));
          setEditing(null);
        }}
      />
    </div>
  );
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: { name: string };
  developer: { id: string; fullName: string } | null;
}
const ROLE_NAMES = ['SUPER_ADMIN', 'ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'DEVELOPER', 'VIEWER'];

function Users() {
  const { act, submit } = useAction();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const list = usePaged<UserRow>('/users');
  const developers = useGet<{ id: string; fullName: string }[]>('/developers?pageSize=100');
  if (!list.data) return <Spinner />;
  return (
    <>
      <div className="mb-3 flex gap-2">
        <Input aria-label="Search users" placeholder="Search users…" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <ScopeToggle value={list.scope} onChange={list.setScope} />
        <Button onClick={() => setAdding(true)}>Add user</Button>
      </div>
      <Table
        rows={list.data.items}
        rowKey={(u) => u.id}
        columns={[
          { header: 'Name', cell: (u) => u.name },
          { header: 'Email', cell: (u) => u.email },
          {
            header: 'Role',
            cell: (u) => (
              <Select aria-label={`Role of ${u.name}`} className="w-44" value={u.role.name} onChange={(e) => {
                const role = e.target.value;
                act(() => api.patch(`/users/${u.id}`, { role }), 'Role updated');
              }}>
                {ROLE_NAMES.map((r) => (
                  <option key={r} value={r}>{words(r)}</option>
                ))}
              </Select>
            ),
          },
          { header: 'Developer profile', cell: (u) => u.developer?.fullName ?? '—' },
          { header: 'Status', cell: (u) => <ActiveStatus name={u.name} active={u.isActive} path={`/users/${u.id}`} editable /> },
          { header: '', align: 'right', cell: (u) => <EditButton label={u.name} onClick={() => setEditing(u)} /> },
        ]}
      />
      {list.data.pageCount > 1 && (
        <div className="mt-2 flex gap-2">
          <Button variant="outline" size="sm" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={list.page >= list.data.pageCount} onClick={() => list.setPage(list.page + 1)}>Next</Button>
        </div>
      )}
      <FormDialog
        key={editing?.id}
        open={!!editing && !!developers.data}
        onClose={() => setEditing(null)}
        title="Edit user"
        schema={userEditSchema}
        defaults={{ name: editing?.name, email: editing?.email, developerId: editing?.developer?.id }}
        fields={[
          { name: 'name', label: 'Name' },
          { name: 'email', label: 'Email', type: 'email' },
          { name: 'password', label: 'New password', type: 'password', help: 'Blank keeps the current one' },
          { name: 'developerId', label: 'Developer profile', type: 'select', blank: 'None', options: developers.data?.map((d) => ({ value: d.id, label: d.fullName })) },
        ]}
        onSubmit={async (values) => {
          await submit(() => api.patch(`/users/${editing!.id}`, values));
          setEditing(null);
        }}
      />
      <FormDialog
        open={adding}
        onClose={() => setAdding(false)}
        title="Add user"
        schema={userSchema}
        defaults={{ role: 'VIEWER' }}
        fields={[
          { name: 'name', label: 'Name' },
          { name: 'email', label: 'Email', type: 'email' },
          { name: 'role', label: 'Role', type: 'select', options: options(ROLE_NAMES) },
          { name: 'password', label: 'Initial password', type: 'password' },
          { name: 'developerId', label: 'Developer profile', type: 'select', blank: 'None', options: developers.data?.map((d) => ({ value: d.id, label: d.fullName })) },
        ]}
        onSubmit={async (values) => {
          await submit(() => api.post('/users', values), 'User created');
          setAdding(false);
        }}
      />
    </>
  );
}

function Roles() {
  const { act, pending } = useAction();
  const roles = useGet<{ name: string; permissions: string[] }[]>('/roles');
  const permissions = useGet<{ key: string; description: string }[]>('/permissions');
  if (!roles.data || !permissions.data) return <Spinner />;
  const ordered = ROLE_NAMES.map((n) => roles.data.find((r) => r.name === n)!).filter(Boolean);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th className="p-2 text-left">Permission</th>
            {ordered.map((r) => (
              <th key={r.name} className="p-2">{words(r.name)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {permissions.data.map((p) => (
            <tr key={p.key} className="border-b border-border">
              <td className="p-2">{p.description}</td>
              {ordered.map((r) => (
                <td key={r.name} className="p-2 text-center">
                  <input
                    type="checkbox"
                    aria-label={`${words(r.name)}: ${p.description}`}
                    // One change at a time, so a second click cannot build on an old list.
                    disabled={r.name === 'SUPER_ADMIN' || pending}
                    checked={r.permissions.includes(p.key)}
                    onChange={(e) => {
                      const permissions = e.target.checked ? [...r.permissions, p.key] : r.permissions.filter((k) => k !== p.key);
                      act(() => api.put(`/roles/${r.name}/permissions`, { permissions }), `${words(r.name)} updated`);
                    }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SettingsView() {
  const can = useCan();
  const [tab, setTab] = useState('company');
  const { data } = useGet<AllSettings>('/settings');
  if (!data) return <Spinner />;
  const tabs = [
    ['company', 'Company'],
    ['general', 'Project defaults'],
    ['calculation', 'Calculation'],
    ...(can('projects:read') ? [['clients', 'Clients']] : []),
    ['holidays', 'Public holidays'],
    ...(can('users:manage') ? [['users', 'Users'], ['roles', 'Roles']] : []),
  ];
  return (
    <>
      <PageHeader title="Settings" description="Changes affect new calculations only. Saved estimates keep their original inputs." />
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn('whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm', tab === key && 'border-primary font-semibold text-primary')}
          >
            {label}
          </button>
        ))}
      </div>
      <Card>
        {tab === 'company' && <CompanyEditor initial={data.company} />}
        {tab === 'general' && <GroupEditor key="general" group="general" initial={data.general} />}
        {tab === 'calculation' && <GroupEditor key="calculation" group="calculation" initial={data.calculation} />}
        {tab === 'clients' && <Clients />}
        {tab === 'holidays' && <Holidays />}
        {tab === 'users' && <Users />}
        {tab === 'roles' && <Roles />}
      </Card>
    </>
  );
}

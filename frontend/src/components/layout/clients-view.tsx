'use client';

import { Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorState, Input, Spinner, Table } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { ActiveStatus, EditButton, ScopeToggle } from '@/components/ui/data-list';
import { FormDialog } from '@/components/ui/form';
import { useAction, usePaged } from '@/hooks';
import { clientSchema } from '@/schemas';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Client } from '@/types';

const fields = [
  { name: 'name', label: 'Client name' },
  { name: 'contactPerson', label: 'Contact person' },
  { name: 'email', label: 'Email' },
  { name: 'phone', label: 'Phone' },
  { name: 'notes', label: 'Notes', type: 'textarea' as const },
];

/** Settings > Clients: the list the project form picks its client from. */
export function Clients() {
  const can = useCan();
  const { act, submit } = useAction();
  const list = usePaged<Client>('/clients');
  const [editing, setEditing] = useState<Client | 'new' | null>(null);
  const current = editing && editing !== 'new' ? editing : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
          <Input aria-label="Search clients" placeholder="Search clients…" className="pl-9" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        </div>
        <ScopeToggle value={list.scope} onChange={list.setScope} />
        {can('projects:write') && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Add client
          </Button>
        )}
      </div>
      <p className="text-sm text-muted">These clients appear in the Client dropdown when you create or edit a project.</p>
      {list.isError ? (
        <ErrorState error={list.error} retry={() => list.refetch()} />
      ) : !list.data ? (
        <Spinner />
      ) : (
        <Table
          rows={list.data.items}
          rowKey={(c) => c.id}
          empty="No clients yet. Click Add client."
          columns={[
            { header: 'Client', cell: (c) => <span className="font-medium">{c.name}</span> },
            { header: 'Contact', cell: (c) => [c.contactPerson, c.email, c.phone].filter(Boolean).join(' · ') || '—' },
            { header: 'Projects', align: 'right', cell: (c) => c.projects },
            { header: 'Active', cell: (c) => <ActiveStatus name={c.name} active={c.isActive} path={`/clients/${c.id}`} editable={can('projects:write')} /> },
            {
              header: '',
              align: 'right',
              cell: (c) => (
                <span className="inline-flex">
                  {can('projects:write') && <EditButton label={c.name} onClick={() => setEditing(c)} />}
                  {can('projects:delete') && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${c.name}`}
                      title="Delete"
                      onClick={async () => {
                        if (await confirm('Delete client', `${c.name} will be removed from the client list.`)) act(() => api.delete(`/clients/${c.id}`), 'Client deleted');
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-danger" />
                    </Button>
                  )}
                </span>
              ),
            },
          ]}
        />
      )}
      {list.data && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>{list.data.total} total</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}>
              Previous
            </Button>
            Page {list.page} of {Math.max(1, list.data.pageCount)}
            <Button variant="outline" size="sm" disabled={list.page >= list.data.pageCount} onClick={() => list.setPage(list.page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
      <FormDialog
        key={current?.id ?? 'new'}
        open={!!editing}
        onClose={() => setEditing(null)}
        title={current ? 'Edit client' : 'Add client'}
        submitLabel={current ? 'Save' : 'Add client'}
        schema={clientSchema}
        defaults={{ ...current }}
        fields={fields}
        onSubmit={async (values) => {
          await submit(() => (current ? api.patch(`/clients/${current.id}`, values) : api.post('/clients', values)), current ? 'Client saved' : 'Client added');
          setEditing(null);
        }}
      />
    </div>
  );
}

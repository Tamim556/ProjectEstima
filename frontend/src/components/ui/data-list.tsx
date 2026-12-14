'use client';

import { Pencil, Search } from 'lucide-react';
import { useAction, type usePaged } from '@/hooks';
import { api } from '@/services/api';
import { cn } from '@/lib/utils';
import { Badge, Button, Card, Column, ErrorState, Input, Spinner, Table } from '.';

export function ScopeToggle({ value, onChange }: { value: 'active' | 'all'; onChange: (v: 'active' | 'all') => void }) {
  return (
    <div role="group" aria-label="Show records" className="flex gap-1">
      {(['active', 'all'] as const).map((scope) => (
        <Button key={scope} variant={value === scope ? 'primary' : 'outline'} aria-pressed={value === scope} onClick={() => onChange(scope)}>
          {scope === 'active' ? 'Active' : 'All'}
        </Button>
      ))}
    </div>
  );
}

/** Status cell: a switch (for those allowed to change it) next to the Active/Inactive badge. */
export function ActiveStatus({ name, active, path, editable }: { name: string; active: boolean; path: string; editable?: boolean }) {
  const { act, pending } = useAction();
  return (
    <span className="inline-flex items-center gap-3">
      {editable && (
        <button
          type="button"
          role="switch"
          aria-checked={active}
          aria-label={`${name} active`}
          disabled={pending}
          onClick={() => act(() => api.patch(path, { isActive: !active }), active ? 'Deactivated' : 'Activated')}
          className={cn(
            'relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60',
            active ? 'bg-primary' : 'bg-slate-400/60',
          )}
        >
          <span className={cn('absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', active && 'translate-x-4')} />
        </button>
      )}
      <Badge value={active ? 'ACTIVE' : 'INACTIVE'} />
    </span>
  );
}

export const EditButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="ghost" size="icon" aria-label={`Edit ${label}`} title="Edit" onClick={onClick}>
    <Pencil className="h-4 w-4" />
  </Button>
);

/** Card with search, filters, table and pager over a `usePaged` result. */
export function DataList<T extends { id: string }>({
  list,
  columns,
  filters,
  empty,
}: {
  list: ReturnType<typeof usePaged<T>>;
  columns: Column<T>[];
  filters?: React.ReactNode;
  empty?: string;
}) {
  return (
    <Card>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <Input aria-label="Search" placeholder="Search…" className="pl-9" value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        </div>
        {filters}
        <ScopeToggle value={list.scope} onChange={list.setScope} />
      </div>
      {list.isError ? (
        <ErrorState error={list.error} retry={() => list.refetch()} />
      ) : !list.data ? (
        <Spinner />
      ) : (
        <>
          <Table columns={columns} rows={list.data.items} rowKey={(r) => r.id} empty={empty} />
          <div className="mt-3 flex items-center justify-between text-xs text-muted">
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
        </>
      )}
    </Card>
  );
}

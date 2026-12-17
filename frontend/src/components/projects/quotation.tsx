'use client';

import { Check, Lock, X } from 'lucide-react';
import Link from 'next/link';
import { Button, Card } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { useAction, useGet } from '@/hooks';
import { query } from '@/services/api';
import { cn, money } from '@/lib/utils';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Estimate, Project } from '@/types';

/** Delivery (developers, tracking) starts only after the client approves the quotation. */
export const DELIVERY_STATUSES = ['APPROVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];

const STAGES = ['Quote', 'Sent to client', 'Approved', 'In progress', 'Completed'];
const STAGE_OF: Record<string, number> = { DRAFT: 0, ESTIMATED: 0, SENT: 1, REJECTED: 1, APPROVED: 2, IN_PROGRESS: 3, ON_HOLD: 3, COMPLETED: 4, CANCELLED: -1 };

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const today = () => new Date().toISOString().slice(0, 10);

/** Where the project is: quote, sent, approved, delivery, done, with the next step as a button. */
export function WorkflowBar({ project }: { project: Project }) {
  const can = useCan();
  const { act } = useAction();
  const estimates = useGet<Estimate[]>(`/projects/${project.id}/estimates${query({ pageSize: 100 })}`);
  const stage = STAGE_OF[project.status] ?? 0;
  const rejected = project.status === 'REJECTED';
  const write = can('projects:write');
  const setStatus = (status: string, message: string, ok: string) =>
    confirm('Update quotation', message, 'Yes').then((yes) => yes && act(() => api.patch(`/projects/${project.id}`, { status }), ok));
  const approve = async () => {
    const latest = [...(estimates.data ?? [])].sort((a, b) => b.version - a.version)[0];
    if (!latest) return;
    if (await confirm('Client approved', `Quotation version ${latest.version} becomes the agreed price and deadline. Developers can then be assigned.`, 'Approve'))
      act(() => api.post(`/estimates/${latest.id}/approve`), 'Quotation approved. Delivery can start.');
  };

  const next = (() => {
    if (!write) return null;
    switch (project.status) {
      case 'DRAFT':
        return { text: 'Add panels and APIs, then save a price.', action: <Link href={`/projects/${project.id}?tab=estimate`} className="text-sm font-medium text-primary">Go to price</Link> };
      case 'ESTIMATED':
        return {
          text: 'The price is ready. Send the quotation PDF to the client.',
          action: <Button onClick={() => setStatus('SENT', 'Mark this quotation as sent to the client?', 'Marked as sent')}>Mark as sent</Button>,
        };
      case 'SENT':
        return {
          text: 'Waiting for the client.',
          action: (
            <span className="flex gap-2">
              {can('estimates:approve') && (
                <Button onClick={approve}>
                  <Check className="h-4 w-4" /> Client approved
                </Button>
              )}
              <Button variant="outline" onClick={() => setStatus('REJECTED', 'The client rejected this quotation?', 'Marked as rejected')}>
                <X className="h-4 w-4" /> Client rejected
              </Button>
            </span>
          ),
        };
      case 'REJECTED':
        return { text: 'Change the scope or price, then save a new version. It becomes the next revision.', action: <Link href={`/projects/${project.id}?tab=estimate`} className="text-sm font-medium text-primary">Revise quotation</Link> };
      case 'APPROVED':
        return {
          text: 'Approved. Assign developers, then start delivery.',
          action: (
            <span className="flex gap-2">
              <Link href={`/projects/${project.id}?tab=team`} className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-hover">Assign developers</Link>
              <Button onClick={() => setStatus('IN_PROGRESS', 'Start delivery of this project?', 'Delivery started')}>Start delivery</Button>
            </span>
          ),
        };
      default:
        return null;
    }
  })();

  return (
    <div className="mb-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {STAGES.map((label, i) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                'flex items-center gap-1 rounded-full border px-3 py-1',
                i < stage && 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
                i === stage && !rejected && 'border-primary bg-primary/10 font-semibold text-primary',
                i === stage && rejected && 'border-red-500/40 bg-red-500/10 font-semibold text-red-700 dark:text-red-300',
                i > stage && 'border-border text-muted',
              )}
            >
              {i < stage ? <Check className="h-3 w-3" /> : null}
              {i === stage && rejected ? 'Rejected' : label}
            </span>
            {i < STAGES.length - 1 && <span aria-hidden className="text-muted">›</span>}
          </li>
        ))}
        {project.status === 'CANCELLED' && <li className="rounded-full border border-red-500/40 px-3 py-1 font-semibold text-red-700 dark:text-red-300">Cancelled</li>}
      </ol>
      {next && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="text-sm text-muted">{next.text}</p>
          {next.action}
        </div>
      )}
    </div>
  );
}

const Verdict = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', ok ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-red-500/15 text-red-700 dark:text-red-300')}>{children}</span>
);

/** The quotation in one place: price against the client's budget, delivery against the client's deadline. */
export function QuotationCard({ project }: { project: Project }) {
  const can = useCan();
  const costs = can('estimates:read');
  const estimates = useGet<Estimate[]>(`/projects/${project.id}/estimates${query({ pageSize: 100 })}`, costs);
  const revision = Math.max(0, ...(estimates.data ?? []).map((e) => e.version));
  const quoted = project.estimatedBudget ?? null;
  const budget = project.clientBudget ?? null;
  const delivery = project.estimatedDeadline;
  const wanted = project.requestedDeadline;
  const expired = !!project.quotationValidUntil && project.quotationValidUntil < today() && ['ESTIMATED', 'SENT'].includes(project.status);

  return (
    <Card title={`Quotation ${project.quotationNumber ?? ''}${revision ? ` · revision ${revision}` : ''}`}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        {costs && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted">Budget</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{quoted === null ? '—' : money(quoted, project.currency)}</dd>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-muted">
              Client budget: {budget === null ? 'not set' : money(budget, project.currency)}
              {quoted !== null && budget !== null && (
                <Verdict ok={quoted <= budget}>{quoted <= budget ? 'Within budget' : `Over by ${money(quoted - budget, project.currency)}`}</Verdict>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">Deadline</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">{delivery ?? '—'}</dd>
          <dd className="mt-1 flex flex-wrap items-center gap-2 text-muted">
            Client deadline: {wanted ?? 'not set'}
            {delivery && wanted && (
              <Verdict ok={delivery <= wanted}>{delivery <= wanted ? 'Meets deadline' : `${daysBetween(wanted, delivery)} days late`}</Verdict>
            )}
          </dd>
        </div>
      </dl>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
        {project.quotationValidUntil ? `Valid until ${project.quotationValidUntil}` : 'No expiry date set'}
        {expired && <Verdict ok={false}>Expired</Verdict>}
      </p>
      {!delivery && <p className="mt-2 text-xs text-muted">Save a price on the Estimate tab to get the budget and deadline.</p>}
    </Card>
  );
}

/** Shown in place of a delivery tab until the quotation is approved. */
export function DeliveryLocked({ project }: { project: Project }) {
  return (
    <Card>
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <Lock className="h-8 w-8 text-muted" />
        <h2 className="text-base font-semibold">Delivery starts after the quotation is approved</h2>
        <p className="max-w-md text-sm text-muted">
          Right now the project is <strong>{project.status === 'SENT' ? 'waiting for the client' : project.status === 'REJECTED' ? 'rejected' : 'being quoted'}</strong>. Finish the quotation first: add panels and APIs,
          save the price, send it, and mark it approved. Then you can assign developers and track the work here.
        </p>
        <Link href={`/projects/${project.id}?tab=estimate`} className="text-sm font-medium text-primary">Go to the price</Link>
      </div>
    </Card>
  );
}

'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { AlertTriangle, ArrowLeft, Inbox, Loader2, X } from 'lucide-react';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn, words } from '@/lib/utils';

// Compact shadcn-style primitives.

const button = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-text shadow-sm hover:opacity-90',
        outline: 'border border-border bg-card hover:bg-hover',
        ghost: 'hover:bg-hover',
        danger: 'bg-danger text-white hover:opacity-90',
      },
      size: { md: 'h-10 px-4', sm: 'h-8 px-3 text-xs', icon: 'h-9 w-9' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({
  className,
  variant,
  size,
  loading,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button> & { loading?: boolean }) {
  return (
    <button type="button" className={cn(button({ variant, size }), className)} {...props} disabled={props.disabled || loading}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

const control =
  'w-full rounded-lg border border-border bg-card px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-danger disabled:opacity-60';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(control, 'h-10', className)} {...props} />,
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} rows={3} className={cn(control, 'py-2', className)} {...props} />,
);
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => <select ref={ref} className={cn(control, 'h-10', className)} {...props} />,
);
Select.displayName = 'Select';

export function Card({ title, actions, className, children }: { title?: React.ReactNode; actions?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('rounded-xl border border-border bg-card p-5 shadow-sm', className)}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{title}</h2>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </header>
      )}
      {children}
    </section>
  );
}

const TONES: Record<string, string> = {
  APPROVED: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
  COMPLETED: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
  IN_PROGRESS: 'border-blue-500/40 text-blue-700 dark:text-blue-300',
  ESTIMATED: 'border-violet-500/40 text-violet-700 dark:text-violet-300',
  SENT: 'border-sky-500/40 text-sky-700 dark:text-sky-300',
  REJECTED: 'border-red-500/40 text-red-700 dark:text-red-300',
  ON_HOLD: 'border-amber-500/40 text-amber-700 dark:text-amber-300',
  ACTIVE: 'border-transparent bg-blue-500/20 text-blue-800 dark:text-blue-200',
  INACTIVE: 'border-transparent bg-slate-500/15 text-muted',
  CANCELLED: 'border-red-500/40 text-red-700 dark:text-red-300',
};

export const Badge = ({ value }: { value: string }) => (
  <span className={cn('inline-block whitespace-nowrap rounded-full border border-border px-2 py-0.5 text-xs', TONES[value])}>
    {words(value)}
  </span>
);

export const Spinner = () => (
  <div role="status" aria-label="Loading" className="flex justify-center p-8">
    <Loader2 className="h-6 w-6 animate-spin text-muted" />
  </div>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted">
    <Inbox className="h-6 w-6" />
    {children}
  </div>
);

export const ErrorState = ({ error, retry }: { error: unknown; retry?: () => void }) => (
  <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center text-sm">
    <AlertTriangle className="h-6 w-6 text-danger" />
    {(error as Error)?.message ?? 'Something went wrong'}
    {retry && (
      <Button variant="outline" size="sm" onClick={retry}>
        Try again
      </Button>
    )}
  </div>
);

export interface Column<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: 'right';
}

export function Table<T>({ columns, rows, rowKey, empty = 'Nothing here yet' }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T, index: number) => string; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-bg text-left text-xs uppercase tracking-wide text-muted">
            {columns.map((c, i) => (
              <th key={i} className={cn('whitespace-nowrap px-3 py-2.5 font-semibold', c.align === 'right' && 'text-right')}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)} className="border-b border-border last:border-0 hover:bg-hover">
              {columns.map((c, i) => (
                <td key={i} className={cn('px-3 py-3 align-middle', c.align === 'right' && 'text-right tabular-nums')}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Forms (add / edit) open as a full page inside the app, with a Back button; the browser Back button
 * and Esc also close it. Only small yes/no questions pass `modal` to stay a popup.
 */
export function Dialog({ open, onClose, title, children, wide, modal }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean; modal?: boolean }) {
  const closeRef = React.useRef(onClose);
  closeRef.current = onClose;
  const asPage = !modal;

  React.useEffect(() => {
    if (!open || !asPage) return;
    history.pushState({ dialogPage: true }, '');
    let fromBrowser = false;
    const onPop = () => {
      fromBrowser = true;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      // Closed by Save/Back button: drop the history entry we added (but never undo a real navigation).
      if (!fromBrowser && history.state?.dialogPage) history.back();
    };
  }, [open, asPage]);

  if (asPage) {
    if (!open || typeof document === 'undefined') return null;
    return createPortal(
      <div role="region" aria-label={title} className="fixed bottom-0 left-0 right-0 top-16 z-[15] overflow-y-auto bg-bg lg:left-60">
        <div className={cn('mx-auto p-4 md:p-6', wide ? 'max-w-3xl' : 'max-w-xl')}>
          <Button variant="ghost" size="sm" className="-ml-2 mb-3" onClick={onClose}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <h1 className="mb-4 text-2xl font-bold tracking-tight">{title}</h1>
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm md:p-6">{children}</div>
        </div>
      </div>,
      document.body,
    );
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-5 text-text shadow-xl"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <DialogPrimitive.Title className="text-base font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Close" className="rounded p-1 hover:bg-hover">
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <div className="mt-1 text-sm text-muted">{description}</div>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

export const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) => (
  <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
    <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
    <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
    {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
  </div>
);

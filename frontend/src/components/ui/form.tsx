'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react';
import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { ZodType } from 'zod';
import { cn } from '@/lib/utils';
import { Button, Dialog, Input, Select, Textarea } from '.';
import { MultiSelect, SearchSelect } from './search-select';

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'password' | 'select' | 'search' | 'multi' | 'textarea' | 'checkbox';
  options?: { value: string; label: string; disabled?: boolean }[];
  /** Label of the empty choice; omit when a value is mandatory. */
  blank?: string;
  help?: string;
  wide?: boolean;
  /** Optional setting, folded under "More options". */
  advanced?: boolean;
  /** Shows the field only when this returns true. */
  visible?: (values: Record<string, unknown>) => boolean;
}

interface Props {
  schema: ZodType;
  fields: Field[];
  defaults?: Record<string, unknown>;
  submitLabel?: string;
  /** Receives the parsed values. Throwing shows the server message above the buttons. */
  onSubmit: (values: any) => Promise<unknown>;
  onCancel?: () => void;
}

export function SchemaForm({ schema, fields, defaults, submitLabel = 'Save', onSubmit, onCancel }: Props) {
  const initial = Object.fromEntries(
    fields.map((f) => {
      const value = defaults?.[f.name];
      if (f.type === 'checkbox') return [f.name, !!value];
      if (f.type === 'multi') return [f.name, Array.isArray(value) ? value : []];
      return [f.name, Array.isArray(value) ? value.join(', ') : (value ?? '')];
    }),
  );
  const {
    register,
    handleSubmit,
    control,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<any>({ resolver: zodResolver(schema as any), defaultValues: initial });
  const id = React.useId();
  const [more, setMore] = React.useState(false);
  const values = fields.some((f) => f.visible) ? watch() : initial;
  // A field with an error is always shown, so a message can never be hidden.
  const shown = fields.filter((f) => !f.visible || f.visible(values) || errors[f.name]);
  const advanced = shown.filter((f) => f.advanced);
  const open = more || advanced.some((f) => errors[f.name]);

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (e) {
      setError('root', { message: (e as Error).message });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
      {[...shown.filter((f) => !f.advanced), null, ...advanced].map((f) => {
        if (!f)
          return (
            advanced.length > 0 && (
              <button
                key="more"
                type="button"
                aria-expanded={open}
                onClick={() => setMore(!open)}
                className="flex items-center gap-1 justify-self-start text-sm font-semibold text-primary sm:col-span-2"
              >
                <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
                {open ? 'Fewer options' : `More options (${advanced.length})`}
              </button>
            )
          );
        const folded = f.advanced && !open ? 'hidden' : '';
        const error = errors[f.name]?.message as string | undefined;
        const common = { id: `${id}-${f.name}`, 'aria-invalid': !!error, ...register(f.name) };
        if (f.type === 'checkbox')
          return (
            <label key={f.name} className={cn('flex items-center gap-2 text-sm', folded)}>
              <input type="checkbox" className="h-4 w-4 accent-(--primary)" {...common} />
              {f.label}
            </label>
          );
        return (
          <div key={f.name} className={cn((f.wide || f.type === 'textarea' || fields.length === 1) && 'sm:col-span-2', folded)}>
            <label htmlFor={common.id} className="mb-1 block text-sm font-medium">
              {f.label}
            </label>
            {f.type === 'multi' ? (
              <Controller
                name={f.name}
                control={control}
                render={({ field }) => (
                  <MultiSelect id={common.id} value={Array.isArray(field.value) ? field.value : []} onChange={field.onChange} options={f.options ?? []} invalid={!!error} />
                )}
              />
            ) : f.type === 'search' ? (
              <Controller
                name={f.name}
                control={control}
                render={({ field }) => (
                  <SearchSelect id={common.id} value={String(field.value ?? '')} onChange={field.onChange} options={f.options ?? []} invalid={!!error} />
                )}
              />
            ) : f.type === 'select' ? (
              <Select {...common}>
                {f.blank !== undefined && <option value="">{f.blank}</option>}
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value} disabled={o.disabled}>
                    {o.label}
                  </option>
                ))}
              </Select>
            ) : f.type === 'textarea' ? (
              <Textarea {...common} />
            ) : (
              <Input type={f.type ?? 'text'} step={f.type === 'number' ? 'any' : undefined} {...common} />
            )}
            {f.help && !error && <p className="mt-1 text-xs text-muted">{f.help}</p>}
            {error && <p className="mt-1 text-xs text-danger">{error}</p>}
          </div>
        );
      })}
      {errors.root && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {errors.root.message}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function FormDialog({ open, title, onClose, ...props }: Props & { open: boolean; title: string; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} wide={props.fields.length > 5}>
      {open && <SchemaForm {...props} onCancel={onClose} />}
    </Dialog>
  );
}

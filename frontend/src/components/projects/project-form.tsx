'use client';

import { Spinner } from '@/components/ui';
import { Field, SchemaForm } from '@/components/ui/form';
import { useAction, useGet } from '@/hooks';
import { options, today } from '@/lib/utils';
import { projectSchema } from '@/schemas';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Project } from '@/types';

export const PROJECT_TYPES = ['WEB_APPLICATION', 'MOBILE_APPLICATION', 'SAAS_PLATFORM', 'ERP', 'CRM', 'ECOMMERCE', 'CUSTOM_SOFTWARE'];
export const PROJECT_STATUSES = ['DRAFT', 'ESTIMATED', 'APPROVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

export function ProjectForm({ project, onSaved, onCancel, submitLabel }: { project?: Project; onSaved: (p: Project) => void; onCancel?: () => void; submitLabel?: string }) {
  const can = useCan();
  const { submit } = useAction();
  const managers = useGet<{ id: string; name: string }[]>('/users/managers');
  const settings = useGet<{ general: { currency: string; defaultPriority: string; defaultProjectType: string } }>('/settings');
  if (!managers.data || !settings.data) return <Spinner />;

  const base = settings.data.general.currency;
  // Only a project billed in another currency needs a rate. A saved rate other than 1 stays visible.
  const otherCurrency = (values: Record<string, unknown>) =>
    String(values.currency ?? '').trim().toUpperCase() !== base || Number(project?.exchangeRate ?? 1) !== 1;
  const money: Field[] = [
    { name: 'exchangeRate', label: 'Exchange rate', type: 'number', help: `How much of the project currency equals 1 ${base}`, visible: otherCurrency },
    { name: 'contingencyPct', label: 'Safety margin (contingency) %', type: 'number', help: 'Blank uses the system setting', advanced: true },
    { name: 'profitPct', label: 'Profit %', type: 'number', help: 'Blank uses the system setting', advanced: true },
  ];
  const fields: Field[] = [
    { name: 'name', label: 'Project name' },
    { name: 'code', label: 'Project code' },
    { name: 'clientName', label: 'Client name' },
    { name: 'type', label: 'Project type', type: 'select', options: options(PROJECT_TYPES) },
    { name: 'managerId', label: 'Project manager', type: 'select', blank: 'Unassigned', options: [
        ...managers.data.map((m) => ({ value: m.id, label: m.name })),
        // Keep a deactivated manager selected instead of silently clearing the field.
        ...(project?.manager && !managers.data.some((m) => m.id === project.manager!.id)
          ? [{ value: project.manager.id, label: `${project.manager.name} - inactive` }]
          : []),
      ] },
    { name: 'startDate', label: 'Start date', type: 'date' },
    { name: 'priority', label: 'Priority', type: 'select', options: options(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']) },
    { name: 'currency', label: 'Currency', help: `Salaries and rates are read as ${base}` },
    ...(can('estimates:read') ? money : []),
    { name: 'description', label: 'Description', type: 'textarea', advanced: true },
  ];
  const defaults = project ?? {
    type: settings.data.general.defaultProjectType,
    priority: settings.data.general.defaultPriority,
    currency: settings.data.general.currency,
    startDate: today(),
    exchangeRate: 1,
  };

  return (
    <SchemaForm
      schema={can('estimates:read') ? projectSchema : projectSchema.omit({ exchangeRate: true, contingencyPct: true, profitPct: true })}
      fields={fields}
      defaults={{ ...defaults }}
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={async (values) => {
        let saved: Project | undefined;
        await submit(async () => {
          saved = project ? await api.patch<Project>(`/projects/${project.id}`, values) : await api.post<Project>('/projects', values);
        });
        onSaved(saved!);
      }}
    />
  );
}

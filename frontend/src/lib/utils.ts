import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const SPECIAL: Record<string, string> = { QA: 'QA', UI_UX: 'UI/UX', UI_UX_DESIGN: 'UI/UX Design', DEVOPS: 'DevOps', DEVOPS_SETUP: 'DevOps Setup', QA_TESTING: 'QA Testing', ERP: 'ERP', CRM: 'CRM', SAAS_PLATFORM: 'SaaS Platform', ECOMMERCE: 'E-commerce' };

export const words = (value: string) =>
  SPECIAL[value] ??
  value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const money = (value: number | null | undefined, currency = 'USD') =>
  value === null || value === undefined
    ? '—'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);

export const number = (value: number | null | undefined, suffix = '') =>
  value === null || value === undefined ? '—' : `${new Intl.NumberFormat('en-US').format(value)}${suffix}`;

export const today = () => new Date().toISOString().slice(0, 10);

export const options = (values: readonly string[]) => values.map((v) => ({ value: v, label: words(v) }));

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

const CURRENCIES: [string, string][] = [
  ['BDT', 'Bangladeshi Taka'], ['USD', 'US Dollar'], ['EUR', 'Euro'], ['GBP', 'British Pound'], ['INR', 'Indian Rupee'],
  ['PKR', 'Pakistani Rupee'], ['LKR', 'Sri Lankan Rupee'], ['NPR', 'Nepalese Rupee'], ['AED', 'UAE Dirham'], ['SAR', 'Saudi Riyal'],
  ['QAR', 'Qatari Riyal'], ['KWD', 'Kuwaiti Dinar'], ['MYR', 'Malaysian Ringgit'], ['SGD', 'Singapore Dollar'], ['THB', 'Thai Baht'],
  ['IDR', 'Indonesian Rupiah'], ['PHP', 'Philippine Peso'], ['VND', 'Vietnamese Dong'], ['CNY', 'Chinese Yuan'], ['JPY', 'Japanese Yen'],
  ['KRW', 'South Korean Won'], ['HKD', 'Hong Kong Dollar'], ['AUD', 'Australian Dollar'], ['NZD', 'New Zealand Dollar'], ['CAD', 'Canadian Dollar'],
  ['CHF', 'Swiss Franc'], ['SEK', 'Swedish Krona'], ['NOK', 'Norwegian Krone'], ['DKK', 'Danish Krone'], ['PLN', 'Polish Zloty'],
  ['TRY', 'Turkish Lira'], ['RUB', 'Russian Ruble'], ['ZAR', 'South African Rand'], ['EGP', 'Egyptian Pound'], ['NGN', 'Nigerian Naira'],
  ['KES', 'Kenyan Shilling'], ['BRL', 'Brazilian Real'], ['MXN', 'Mexican Peso'],
];

/** Dropdown choices for a currency; a saved code that is not in the list stays selectable. */
export const currencyOptions = (current?: string) => {
  const code = (current ?? '').trim().toUpperCase();
  const list = CURRENCIES.map(([value, name]) => ({ value, label: `${value} - ${name}` }));
  return code && !CURRENCIES.some(([c]) => c === code) ? [{ value: code, label: code }, ...list] : list;
};

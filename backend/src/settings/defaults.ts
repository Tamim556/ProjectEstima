import { CalcSettings } from '../estimation/types';

export interface CompanySettings {
  name: string;
  logo: string | null;
  address: string;
  email: string;
  phone: string;
  terms: string;
}

/** Initial values only. They are seeded into SystemSetting and edited from the UI. */
export const DEFAULT_SETTINGS = {
  company: {
    name: 'Your Company',
    logo: null,
    address: '',
    email: '',
    phone: '',
    terms:
      '1. This estimate is valid for 30 days from the generation date.\n' +
      '2. Third-party subscription fees are billed separately from development.\n' +
      '3. Scope changes may alter both cost and delivery date.\n' +
      '4. Delivery dates assume timely client feedback and approvals.',
  } as CompanySettings,
  calculation: {
    complexityMultipliers: { LOW: 0.8, MEDIUM: 1, HIGH: 1.3, VERY_HIGH: 1.6 },
    databaseOverheadPct: { LOW: 0, MEDIUM: 5, HIGH: 10, VERY_HIGH: 20 },
    hoursPerScreen: 8,
    hoursPerCrudModule: 12,
    authHours: 16,
    rbacHours: 24,
    qaOverheadPct: 20,
    pmOverheadPct: 10,
    contingencyPct: 10,
    profitPct: 20,
    communicationOverheadPct: 0,
    defaultRates: { FRONTEND: 10, BACKEND: 12, QA: 8, DEPLOYMENT: 12, API: 12, TASK: 10 },
    dailyHours: 8,
    weekendDays: [0, 6],
    architectureBlocksDevelopment: true,
    maxScheduleDays: 1825,
  } as CalcSettings,
  general: {
    currency: 'USD',
    workingDaysPerMonth: 22,
    defaultPriority: 'MEDIUM',
    defaultProjectType: 'WEB_APPLICATION',
    maxAllocationPct: 100,
  },
};

export type Settings = typeof DEFAULT_SETTINGS;

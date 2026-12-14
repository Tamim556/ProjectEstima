import { DEFAULT_SETTINGS } from '../settings/defaults';
import { DeveloperRole, EngineAssignment, EngineDeveloper, EngineInput, EnginePanel } from './types';

export const dev = (id: string, hourlyRate = 20, extra: Partial<EngineDeveloper> = {}): EngineDeveloper => ({
  id,
  name: id.toUpperCase(),
  hourlyRate,
  dailyHours: 8,
  joiningDate: '2020-01-01',
  unavailable: false,
  onLeave: false,
  externalLoad: [],
  ...extra,
});

export const panel = (id: string, frontendHours: number, backendHours: number, extra: Partial<EnginePanel> = {}): EnginePanel => ({
  id,
  name: id,
  frontendComplexity: 'MEDIUM',
  backendComplexity: 'MEDIUM',
  databaseComplexity: 'LOW',
  screens: 0,
  crudModules: 0,
  requiresAuth: false,
  requiresRbac: false,
  frontendHours,
  backendHours,
  qaHours: 0,
  deploymentHours: 0,
  ...extra,
});

export const assign = (
  panelId: string,
  developerId: string,
  role: DeveloperRole,
  extra: Partial<EngineAssignment> = {},
): EngineAssignment => ({
  id: `${panelId}-${developerId}-${role}`,
  panelId,
  developerId,
  role,
  assignedHours: null,
  allocationPct: 100,
  startDate: null,
  expectedEndDate: null,
  ...extra,
});

/** 2027-01-04 is a Monday. */
export const input = (parts: Partial<EngineInput>): EngineInput => ({
  project: { id: 'p', name: 'Test', code: 'T-1', startDate: '2027-01-04', currency: 'USD', exchangeRate: 1 },
  settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS.calculation)),
  holidays: [],
  developers: [],
  panels: [],
  assignments: [],
  apis: [],
  expenses: [],
  dependencies: [],
  ...parts,
});

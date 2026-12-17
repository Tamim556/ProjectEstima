/** Plain-data contract of the pure estimation engines. Stored verbatim in estimate snapshots. */
export const ENGINE_VERSION = '1.0.0';

export type Complexity = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
export type Discipline = 'FRONTEND' | 'BACKEND' | 'QA' | 'DEPLOYMENT';
export type DeveloperRole =
  | 'FRONTEND'
  | 'BACKEND'
  | 'FULL_STACK'
  | 'QA'
  | 'UI_UX'
  | 'DEVOPS'
  | 'PROJECT_MANAGER';

export interface CalcSettings {
  complexityMultipliers: Record<Complexity, number>;
  databaseOverheadPct: Record<Complexity, number>;
  hoursPerScreen: number;
  hoursPerCrudModule: number;
  authHours: number;
  rbacHours: number;
  qaOverheadPct: number;
  pmOverheadPct: number;
  contingencyPct: number;
  profitPct: number;
  communicationOverheadPct: number;
  /** Fallback rates for unassigned work, base currency. */
  defaultRates: Record<Discipline | 'API' | 'TASK', number>;
  dailyHours: number;
  /** 0 = Sunday ... 6 = Saturday */
  weekendDays: number[];
  architectureBlocksDevelopment: boolean;
  maxScheduleDays: number;
}

export interface EngineDeveloper {
  id: string;
  name: string;
  hourlyRate: number;
  dailyHours: number;
  joiningDate: string;
  unavailable: boolean;
  onLeave: boolean;
  /** Allocation on other committed projects. */
  externalLoad: { start: string; end: string; pct: number }[];
}

export interface EnginePanel {
  id: string;
  name: string;
  frontendComplexity: Complexity;
  backendComplexity: Complexity;
  databaseComplexity: Complexity;
  screens: number;
  crudModules: number;
  requiresAuth: boolean;
  requiresRbac: boolean;
  frontendHours: number | null;
  backendHours: number | null;
  qaHours: number | null;
  deploymentHours: number | null;
}

export interface EngineAssignment {
  id: string;
  panelId: string;
  developerId: string;
  role: DeveloperRole;
  assignedHours: number | null;
  allocationPct: number;
  startDate: string | null;
  expectedEndDate: string | null;
}

export interface EngineApi {
  id: string;
  name: string;
  panelId: string | null;
  developerId: string | null;
  hours: number;
  setupCost: number;
  monthlyCost: number;
  annualCost: number;
}

export interface EngineExpense {
  id: string;
  name: string;
  category: string;
  developerId: string | null;
  hours: number;
  hourlyRate: number | null;
  fixedCost: number;
  recurrence: 'ONE_TIME' | 'MONTHLY' | 'ANNUAL';
  startDate: string | null;
}

export interface EngineDependency {
  predecessor: { panelId: string; discipline: Discipline };
  successor: { panelId: string; discipline: Discipline };
  lagDays: number;
}

export interface EngineInput {
  project: {
    id: string;
    name: string;
    code: string;
    startDate: string;
    currency: string;
    exchangeRate: number;
    /** Raises (+) or lowers (-) the final price. Absent on older snapshots. */
    priceAdjustment?: { mode: 'PERCENT' | 'AMOUNT'; value: number };
  };
  settings: CalcSettings;
  holidays: { date: string; name: string }[];
  developers: EngineDeveloper[];
  panels: EnginePanel[];
  assignments: EngineAssignment[];
  apis: EngineApi[];
  expenses: EngineExpense[];
  dependencies: EngineDependency[];
}

/** One developer's (or placeholder's) share of one task. */
export interface WorkChunk {
  key: string;
  taskKey: string;
  taskName: string;
  kind: 'PANEL' | 'API' | 'TASK';
  phase: 'BEFORE' | 'DEVELOPMENT' | 'PARALLEL' | 'QA' | 'DEPLOYMENT' | 'TESTING' | 'RELEASE';
  panelId: string | null;
  panelName: string | null;
  discipline: Discipline | null;
  developerId: string | null;
  developerName: string;
  assignmentId: string | null;
  hours: number;
  allocationPct: number;
  /** Chunks with the same key share one daily allocation limit. */
  limitKey?: string;
  earliestStart: string | null;
}

export interface CostLine {
  type: 'PANEL' | 'API' | 'TASK' | 'EXPENSE';
  label: string;
  panelId: string | null;
  developerId: string | null;
  developerName: string | null;
  discipline: string | null;
  /** Additional task or expense that produced the line. */
  sourceId?: string;
  hours: number;
  rate: number;
  amount: number;
}

export interface CostResult {
  currency: string;
  lines: CostLine[];
  totalHours: number;
  panelDevelopmentCost: number;
  apiDevelopmentCost: number;
  additionalTaskCost: number;
  baseDevelopmentCost: number;
  apiSetupCost: number;
  apiTotalCost: number;
  apiHours: number;
  infrastructureCost: number;
  otherExpenses: number;
  projectManagementOverhead: number;
  baseProjectCost: number;
  contingencyPct: number;
  contingencyCost: number;
  profitPct: number;
  profitMargin: number;
  quotation: number;
  /** Present only when the price was adjusted. */
  priceAdjustment?: number;
  quotationBeforeAdjustment?: number;
  monthlyRecurring: number;
  annualRecurring: number;
  apiMonthlyRecurring: number;
  apiAnnualRecurring: number;
  breakdown: Record<string, number>;
}

export interface ScheduledChunk extends WorkChunk {
  start: string | null;
  end: string | null;
  critical: boolean;
  waitedDays: number;
}

export interface ScheduleResult {
  schedulable: boolean;
  startDate: string | null;
  completionDate: string | null;
  totalWorkingDays: number;
  totalCalendarDays: number;
  items: ScheduledChunk[];
  tasks: {
    key: string;
    name: string;
    panelId: string | null;
    phase: string;
    start: string | null;
    end: string | null;
    critical: boolean;
    dependsOn: string[];
    developers: string[];
  }[];
  panels: { panelId: string; name: string; start: string | null; end: string | null; hours: number }[];
  developers: {
    developerId: string | null;
    name: string;
    hours: number;
    start: string | null;
    end: string | null;
    utilizationPct: number;
    daily: { date: string; hours: number }[];
  }[];
  criticalPath: string[];
  risks: string[];
}

export interface EstimateResult {
  cost: CostResult;
  schedule: ScheduleResult;
  warnings: string[];
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
  developerId: string | null;
}

export interface Developer {
  id: string;
  isActive: boolean;
  fullName: string;
  employeeId: string;
  email: string;
  phone: string | null;
  designation: string;
  departmentId: string | null;
  department: { name: string } | null;
  skills: string[];
  experienceLevel: string;
  employmentType: string;
  monthlySalary?: number;
  hourlyRate?: number;
  workingDaysPerMonth: number;
  workingHoursPerDay: number;
  joiningDate: string;
  availability: string;
  currentAllocationPct: number;
  availableHoursPerDay: number;
  assignments: {
    id: string;
    projectId: string;
    projectName: string;
    panelName: string;
    role: string;
    allocationPct: number;
    startDate: string;
    expectedEndDate: string;
  }[];
}

export interface Workload {
  id: string;
  name: string;
  availability: string;
  allocationPct: number;
  remainingPct: number;
  remainingHoursPerDay: number;
  projects: number;
}

export interface Project {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  clientName: string;
  description: string | null;
  types: string[];
  managerId: string | null;
  manager: { id: string; name: string } | null;
  startDate: string;
  priority: string;
  currency: string;
  exchangeRate?: number;
  contingencyPct?: number | null;
  profitPct?: number | null;
  status: string;
  estimatedBudget?: number | null;
  estimatedDeadline: string | null;
  clientBudget?: number | null;
  priceAdjustmentMode?: string | null;
  priceAdjustmentValue?: number | null;
  requestedDeadline: string | null;
  quotationNumber: string | null;
  quotationValidUntil: string | null;
  actualBudget?: number | null;
  actualCompletionDate: string | null;
  developers: string[];
  _count: { panels: number };
}

export interface Panel {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  frontendComplexity: string;
  backendComplexity: string;
  databaseComplexity: string;
  screens: number;
  crudModules: number;
  requiresAuth: boolean;
  requiresRbac: boolean;
  integrationRequirements: string | null;
  frontendHours: number | null;
  backendHours: number | null;
  qaHours: number | null;
  deploymentHours: number | null;
  progressPct: number;
  effectiveHours: Record<'FRONTEND' | 'BACKEND' | 'QA' | 'DEPLOYMENT', number>;
}

export interface Assignment {
  id: string;
  panelId: string;
  panelName: string;
  developerId: string;
  developerName: string;
  role: string;
  assignedHours: number | null;
  allocationPct: number;
  startDate: string;
  expectedEndDate: string;
  status: string;
}

export interface CatalogApi {
  id: string;
  isActive: boolean;
  name: string;
  provider: string;
  category: string;
  description: string | null;
  complexity: string;
  estimatedHours: number;
  setupCost: number;
  monthlyCost: number;
  annualCost: number;
  documentationUrl: string | null;
  notes: string | null;
}

export interface Integration {
  id: string;
  apiId: string;
  name: string;
  provider: string;
  complexity: string;
  panelId: string | null;
  panelName: string | null;
  developerId: string | null;
  developerName: string | null;
  hours: number;
  setupCost?: number;
  monthlyCost?: number;
  annualCost?: number;
  notes: string | null;
}

export interface Expense {
  id: string;
  name: string;
  description: string | null;
  category: string;
  developerId: string | null;
  developerName: string | null;
  estimatedHours: number;
  hourlyRate?: number | null;
  fixedCost?: number;
  totalCost?: number;
  recurrence: string;
  startDate: string | null;
  expectedDate: string | null;
}

export interface Schedule {
  schedulable: boolean;
  startDate: string | null;
  completionDate: string | null;
  totalWorkingDays: number;
  totalCalendarDays: number;
  items: {
    key: string;
    taskKey: string;
    taskName: string;
    panelName: string | null;
    developerName: string;
    hours: number;
    start: string | null;
    end: string | null;
    critical: boolean;
  }[];
  tasks: {
    key: string;
    name: string;
    panelId: string | null;
    start: string | null;
    end: string | null;
    critical: boolean;
    dependsOn: string[];
    developers: string[];
  }[];
  panels: { panelId: string; name: string; start: string | null; end: string | null; hours: number }[];
  developers: { name: string; hours: number; start: string | null; end: string | null; utilizationPct: number }[];
  criticalPath: string[];
  risks: string[];
  warnings?: string[];
}

export interface Cost {
  currency: string;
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
  baseProjectCost: number;
  contingencyPct: number;
  contingencyCost: number;
  profitPct: number;
  profitMargin: number;
  quotation: number;
  priceAdjustment?: number;
  quotationBeforeAdjustment?: number;
  monthlyRecurring: number;
  annualRecurring: number;
  apiMonthlyRecurring: number;
  apiAnnualRecurring: number;
  breakdown: Record<string, number>;
  lines: { type: string; label: string; developerName: string | null; hours: number; rate: number; amount: number }[];
}

export interface Preview {
  cost: Cost;
  schedule: Schedule;
  warnings: string[];
}

export interface Estimate {
  id: string;
  projectId: string;
  version: number;
  label: string | null;
  status: string;
  quotation: number;
  internalCost: number;
  totalHours: number;
  completionDate: string | null;
  createdByName: string | null;
  approvedByName: string | null;
  createdAt: string;
  project: { name: string; code: string; currency: string; clientName: string };
}

export interface Scenario {
  team: { developerId: string; role: string; allocationPct: number }[];
  id: string;
  name: string;
  isSelected: boolean;
  currency: string;
  quotation: number;
  internalCost: number;
  developmentCost: number;
  totalHours: number;
  developerCount: number;
  completionDate: string | null;
  workingDays: number;
  workload: { name: string; hours: number; utilizationPct: number }[];
  warnings: string[];
}

export interface Report {
  id: string;
  format: string;
  generatedBy: string;
  createdAt: string;
  project: { name: string; code: string };
  estimate: { version: number };
}

export interface Tracking {
  baseline: string;
  currency: string;
  estimatedDeadline: string | null;
  actualCompletionDate: string | null;
  timeVarianceDays: number | null;
  estimatedCost?: number;
  actualCost?: number;
  actualDeveloperCost?: number;
  actualExpenses?: number;
  budgetVariance?: number;
  costOverrun?: number;
  forecastAtCompletion?: number | null;
  estimatedHours: number;
  actualHours: number;
  hoursVariance: number;
  progressPct: number;
  completedPanels: number;
  pendingPanels: number;
  panels: { id: string; name: string; estimatedHours: number; progressPct: number }[];
  developers: {
    developerId: string;
    name: string;
    estimatedHours: number;
    actualHours: number;
    earnedHours: number;
    productivity: number | null;
  }[];
  entries: {
    id: string;
    type: string;
    date: string;
    developerName: string | null;
    panelName: string | null;
    hours: number;
    amount?: number;
    description: string | null;
  }[];
}

export interface Dashboard {
  currency: string;
  cards: Record<string, number | null | undefined>;
  monthlyBudget: { month: string; estimated: number; actual: number }[] | null;
  comparison: { name: string; estimated: number; actual: number }[] | null;
  statusDistribution: { status: string; count: number }[];
  workload: { name: string; allocation: number }[];
  upcoming: { id: string; name: string; deadline: string; overdue: boolean }[];
  recent: {
    id: string;
    name: string;
    manager: string | null;
    estimatedBudget?: number | null;
    currency: string;
    estimatedDeadline: string | null;
    developers: string[];
    status: string;
  }[];
}

export interface Client {
  id: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  isActive: boolean;
  projects: number;
}

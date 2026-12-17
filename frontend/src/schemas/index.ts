import { z } from 'zod';

const blank = (v: unknown) => (v === '' || v === undefined ? null : v);
const text = (label: string) => z.string().trim().min(1, `${label} is required`);
const num = (min = 0, max = 1e9) =>
  z.preprocess(
    (v) => (v === '' || v === null ? undefined : Number(v)),
    z.number({ message: 'Enter a number' }).min(min, `Minimum ${min}`).max(max, `Maximum ${max}`),
  );
const optionalNum = (min = 0, max = 1e9) =>
  z.preprocess(
    (v) => (blank(v) === null ? null : Number(v)),
    z.number({ message: 'Enter a number' }).min(min, `Minimum ${min}`).max(max, `Maximum ${max}`).nullable(),
  );
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date');
const optionalDate = z.preprocess(blank, date.nullable());
const optionalId = z.preprocess(blank, z.string().nullable());
const optionalText = z.string().trim().optional();
const password = z
  .string()
  .regex(/^.{4,128}$/, 'At least 4 characters');

export const loginSchema = z.object({ email: z.email('Enter a valid email'), password: text('Password') });
export const forgotSchema = z.object({ email: z.email('Enter a valid email') });
export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export const developerSchema = z.object({
  fullName: text('Name').min(2, 'Too short'),
  employeeId: text('Employee ID'),
  email: z.email('Enter a valid email'),
  phone: optionalText,
  designation: text('Designation'),
  departmentId: optionalId,
  skills: z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : v),
    z.array(z.string()),
  ),
  experienceLevel: text('Level'),
  employmentType: text('Type'),
  monthlySalary: num(0, 1e8),
  workingDaysPerMonth: num(1, 31),
  workingHoursPerDay: num(0.5, 24),
  joiningDate: date,
  availability: text('Availability'),
});

export const projectSchema = z.object({
  name: text('Name').min(2, 'Too short'),
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,30}$/, '2-30 letters, numbers, - or _'),
  clientName: text('Client'),
  description: optionalText,
  types: z.array(z.string()).min(1, 'Pick at least one type'),
  managerId: optionalId,
  startDate: date,
  priority: text('Priority'),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, '3 letter code'),
  exchangeRate: num(0.000001, 1e6),
  clientBudget: optionalNum(0, 1e12),
  requestedDeadline: optionalDate,
  quotationValidUntil: optionalDate,
  contingencyPct: optionalNum(0, 200),
  profitPct: optionalNum(0, 500),
});

export const panelSchema = z.object({
  name: text('Name'),
  description: optionalText,
  sortOrder: num(0, 1000),
  frontendComplexity: text('Complexity'),
  backendComplexity: text('Complexity'),
  databaseComplexity: text('Complexity'),
  screens: num(0, 1000),
  crudModules: num(0, 1000),
  requiresAuth: z.boolean(),
  requiresRbac: z.boolean(),
  integrationRequirements: optionalText,
  frontendHours: optionalNum(0, 100000),
  backendHours: optionalNum(0, 100000),
  qaHours: optionalNum(0, 100000),
  deploymentHours: optionalNum(0, 100000),
});

export const assignmentSchema = z
  .object({
    panelId: text('Panel'),
    developerId: text('Developer'),
    role: text('Role'),
    assignedHours: optionalNum(0.25, 100000),
    allocationPct: num(1, 100),
    startDate: date,
    expectedEndDate: date,
    status: text('Status'),
  })
  .refine((v) => v.expectedEndDate >= v.startDate, { path: ['expectedEndDate'], message: 'Ends before it starts' });

export const catalogSchema = z.object({
  name: text('Name'),
  provider: text('Provider'),
  category: text('Category'),
  description: optionalText,
  complexity: text('Complexity'),
  estimatedHours: num(0, 100000),
  setupCost: num(),
  monthlyCost: num(),
  annualCost: num(),
  documentationUrl: z.preprocess(blank, z.url('Enter a full URL').nullable()),
  notes: optionalText,
});

export const integrationSchema = z.object({
  apiId: text('API'),
  panelId: optionalId,
  developerId: optionalId,
  hours: optionalNum(0, 100000),
  setupCost: optionalNum(),
  monthlyCost: optionalNum(),
  annualCost: optionalNum(),
  notes: optionalText,
});

export const expenseSchema = z.object({
  name: text('Name'),
  description: optionalText,
  category: text('Category'),
  developerId: optionalId,
  estimatedHours: num(0, 100000),
  hourlyRate: optionalNum(),
  fixedCost: num(),
  recurrence: text('Recurrence'),
  startDate: optionalDate,
  expectedDate: optionalDate,
});

export const actualSchema = z
  .object({
    type: text('Type'),
    date,
    panelId: optionalId,
    developerId: optionalId,
    hours: optionalNum(0.25, 100000),
    amount: optionalNum(),
    description: optionalText,
  })
  .refine((v) => v.type !== 'LABOR' || (v.developerId && v.hours), {
    path: ['hours'],
    message: 'Labour needs a developer and hours',
  })
  .refine((v) => v.type !== 'EXPENSE' || v.amount !== null, { path: ['amount'], message: 'Enter the amount' });

export const userSchema = z.object({
  name: text('Name').min(2, 'Too short'),
  email: z.email('Enter a valid email'),
  role: text('Role'),
  password,
  developerId: z.preprocess((v) => v || undefined, z.string().optional()),
});

export const userEditSchema = userSchema.omit({ role: true }).extend({
  password: z.preprocess((v) => v || undefined, password.optional()),
  developerId: optionalId,
});

export const clientSchema = z.object({
  name: text('Client name'),
  contactPerson: optionalText,
  email: z.preprocess(blank, z.email('Enter a valid email').nullable()),
  phone: optionalText,
  notes: optionalText,
});

export const holidaySchema = z.object({ date, name: text('Name') });

import { describe, expect, it } from 'vitest';
import { actualSchema, assignmentSchema, developerSchema, panelSchema, projectSchema, resetSchema } from '.';

const developer = {
  fullName: 'Ada Lovelace',
  employeeId: 'E-1',
  email: 'ada@example.com',
  designation: 'Engineer',
  departmentId: '',
  skills: 'React, NestJS, ',
  experienceLevel: 'SENIOR',
  employmentType: 'FULL_TIME',
  monthlySalary: '3520',
  workingDaysPerMonth: '22',
  workingHoursPerDay: '8',
  joiningDate: '2026-01-01',
  availability: 'AVAILABLE',
};

describe('developer form', () => {
  it('converts form strings', () => {
    const value = developerSchema.parse(developer);
    expect(value).toMatchObject({ monthlySalary: 3520, departmentId: null, skills: ['React', 'NestJS'] });
  });

  it('rejects empty salary and impossible hours', () => {
    const result = developerSchema.safeParse({ ...developer, monthlySalary: '', workingHoursPerDay: '25' });
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['monthlySalary', 'workingHoursPerDay']);
  });
});

describe('panel form', () => {
  it('keeps blank hours as null so the server derives them', () => {
    const value = panelSchema.parse({
      name: 'Admin', sortOrder: 0, frontendComplexity: 'LOW', backendComplexity: 'LOW', databaseComplexity: 'LOW',
      screens: '4', crudModules: '2', requiresAuth: false, requiresRbac: false,
      frontendHours: '', backendHours: '0', qaHours: '', deploymentHours: '',
    });
    expect(panelSchema.shape.crudModules.safeParse('').success).toBe(false);
    expect(value).toMatchObject({ frontendHours: null, backendHours: 0 });
  });
});

describe('cross-field rules', () => {
  it('rejects an assignment that ends before it starts', () => {
    const result = assignmentSchema.safeParse({
      panelId: 'p', developerId: 'd', role: 'QA', assignedHours: '', allocationPct: '50',
      startDate: '2027-02-01', expectedEndDate: '2027-01-01', status: 'PLANNED',
    });
    expect(result.success).toBe(false);
  });

  it('requires hours for labour and an amount for expenses', () => {
    expect(actualSchema.safeParse({ type: 'LABOR', date: '2027-01-01' }).success).toBe(false);
    expect(actualSchema.safeParse({ type: 'EXPENSE', date: '2027-01-01', amount: '10' }).success).toBe(true);
  });

  it('requires matching passwords of 4 or more characters', () => {
    expect(resetSchema.safeParse({ password: '1234', confirm: '1234' }).success).toBe(true);
    expect(resetSchema.safeParse({ password: '123', confirm: '123' }).success).toBe(false);
  });

  it('upper-cases the currency and validates the project code', () => {
    const base = { name: 'Proj', code: 'A B', clientName: 'C', types: ['ERP'], startDate: '2027-01-01', priority: 'LOW', currency: 'usd', exchangeRate: '1' };
    expect(projectSchema.safeParse(base).success).toBe(false);
    expect(projectSchema.parse({ ...base, code: 'AB-1' }).currency).toBe('USD');
  });
});

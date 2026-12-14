import { runEstimate } from './engine';
import { assign, dev, input, panel } from './fixtures.spec-helper';
import { hourlyRate, round, sum } from './money';
import { panelHours } from './work-plan';

describe('money', () => {
  it('derives the hourly rate from salary', () => {
    expect(hourlyRate(3520, 22, 8)).toBe(20);
    expect(hourlyRate(1000, 22, 8)).toBe(5.6818);
    expect(() => hourlyRate(1000, 0, 8)).toThrow();
  });

  it('rounds and sums without float drift', () => {
    expect(round(1.005)).toBe(1.01);
    expect(sum([0.1, 0.2])).toBe(0.3);
  });
});

describe('effective panel hours', () => {
  it('applies complexity, database overhead, auth, roles and QA overhead', () => {
    const data = input({});
    const hours = panelHours(
      panel('A', 100, 100, {
        frontendComplexity: 'HIGH',
        backendComplexity: 'VERY_HIGH',
        databaseComplexity: 'HIGH',
        requiresAuth: true,
        requiresRbac: true,
        qaHours: null,
      }),
      data,
    );
    // 100x1.3 ; 100x1.6x1.10 + 16 + 24 ; 20% of 346
    expect(hours).toEqual({ FRONTEND: 130, BACKEND: 216, QA: 69.2, DEPLOYMENT: 0 });
  });

  it('derives hours from screens and CRUD modules when none are entered', () => {
    const hours = panelHours(panel('A', 0, 0, { frontendHours: null, backendHours: null, screens: 10, crudModules: 5 }), input({}));
    expect(hours).toMatchObject({ FRONTEND: 80, BACKEND: 60 });
  });
});

describe('cost engine', () => {
  const data = input({
    developers: [dev('fe', 20), dev('be', 25)],
    panels: [panel('Admin', 80, 100, { qaHours: null })],
    assignments: [assign('Admin', 'fe', 'FRONTEND'), assign('Admin', 'be', 'BACKEND')],
    apis: [{ id: 'sms', name: 'SMS', panelId: 'Admin', developerId: 'be', hours: 16, setupCost: 50, monthlyCost: 30, annualCost: 120 }],
    expenses: [
      { id: 'srv', name: 'Server', category: 'SERVER_CONFIGURATION', developerId: null, hours: 0, hourlyRate: null, fixedCost: 150, recurrence: 'ONE_TIME', startDate: null },
      { id: 'host', name: 'Hosting', category: 'HOSTING', developerId: null, hours: 0, hourlyRate: null, fixedCost: 40, recurrence: 'MONTHLY', startDate: null },
    ],
  });

  it('matches the hand-calculated quotation', () => {
    const { cost } = runEstimate(data);
    expect(cost).toMatchObject({
      panelDevelopmentCost: 4388, // 80x20 + 100x25 + 36 QA hours x 8 (unassigned)
      apiDevelopmentCost: 400,
      baseDevelopmentCost: 4788,
      apiSetupCost: 50,
      infrastructureCost: 150,
      projectManagementOverhead: 478.8,
      baseProjectCost: 5466.8,
      contingencyCost: 546.68,
      profitMargin: 1202.7,
      quotation: 7216.18,
    });
  });

  it('keeps subscriptions out of the quotation', () => {
    const { cost } = runEstimate(data);
    expect(cost.apiMonthlyRecurring).toBe(40);
    expect(cost.apiAnnualRecurring).toBe(480);
    expect(cost.monthlyRecurring).toBe(80);
    expect(cost.annualRecurring).toBe(960);
  });

  it('converts to the project currency', () => {
    const converted = runEstimate({ ...data, project: { ...data.project, currency: 'BDT', exchangeRate: 100 } });
    expect(converted.cost.quotation).toBeCloseTo(721618, 0);
  });

  it('skips PM overhead when management work is entered', () => {
    const { cost } = runEstimate({
      ...data,
      expenses: [{ id: 'pm', name: 'PM', category: 'PROJECT_MANAGEMENT', developerId: null, hours: 10, hourlyRate: 30, fixedCost: 0, recurrence: 'ONE_TIME', startDate: null }],
    });
    expect(cost.projectManagementOverhead).toBe(0);
    expect(cost.additionalTaskCost).toBe(300);
  });
});

describe('no double counting', () => {
  const base = { developers: [dev('a'), dev('b')], panels: [panel('A', 40, 40)] };

  it('splits demand between two people by allocation', () => {
    const { cost } = runEstimate(
      input({ ...base, assignments: [assign('A', 'a', 'BACKEND', { allocationPct: 75 }), assign('A', 'b', 'BACKEND', { allocationPct: 25 }), assign('A', 'a', 'FRONTEND')] }),
    );
    expect(cost.totalHours).toBe(80);
  });

  it('does not add a full stack developer on top of a specialist', () => {
    const { cost } = runEstimate(
      input({ ...base, assignments: [assign('A', 'a', 'FRONTEND', { assignedHours: 40 }), assign('A', 'b', 'FULL_STACK')] }),
    );
    expect(cost.totalHours).toBe(80);
  });

  it('costs surplus assigned hours once and warns', () => {
    const { cost, warnings } = runEstimate(
      input({ ...base, assignments: [assign('A', 'a', 'FULL_STACK', { assignedHours: 100 })] }),
    );
    expect(cost.totalHours).toBe(100);
    expect(warnings.join()).toContain('20h more');
  });
});

describe('reproducibility', () => {
  it('returns identical results for a serialized snapshot', () => {
    const data = input({ developers: [dev('a')], panels: [panel('A', 33.33, 17.5, { qaHours: null })], assignments: [assign('A', 'a', 'FULL_STACK')] });
    expect(runEstimate(JSON.parse(JSON.stringify(data)))).toEqual(runEstimate(data));
  });
});

import { round, sum } from './money';
import { CostLine, CostResult, EngineInput, WorkChunk } from './types';

const INFRA = ['SERVER_CONFIGURATION', 'HOSTING', 'DEVOPS_SETUP'];

export function calculateCost(input: EngineInput, chunks: WorkChunk[]): CostResult {
  const s = input.settings;
  const fx = input.project.exchangeRate;
  const rateOf = new Map(input.developers.map((d) => [d.id, d.hourlyRate]));
  const money = (base: number) => round(base * fx);
  const lines: CostLine[] = [];

  const line = (
    type: CostLine['type'],
    label: string,
    hours: number,
    rate: number,
    extra: Partial<CostLine> = {},
  ) =>
    lines.push({
      type,
      label,
      panelId: null,
      developerId: null,
      developerName: null,
      discipline: null,
      hours,
      rate: round(rate * fx, 4),
      amount: money(hours * rate),
      ...extra,
    });

  for (const c of chunks.filter((x) => x.kind !== 'TASK')) {
    const fallback = c.kind === 'API' ? s.defaultRates.API : s.defaultRates[c.discipline ?? 'TASK'];
    const rate = (c.developerId ? rateOf.get(c.developerId) : undefined) ?? fallback;
    line(c.kind as 'PANEL' | 'API', c.taskName, c.hours, rate, {
      panelId: c.panelId,
      developerId: c.developerId,
      developerName: c.developerName,
      discipline: c.discipline,
    });
  }

  let infrastructure: number[] = [];
  let other: number[] = [];
  const monthly: number[] = [];
  const annual: number[] = [];
  const breakdown: Record<string, number[]> = {
    design: [],
    server: [],
    hosting: [],
    qa: [],
    deployment: [],
    projectManagement: [],
    other: [],
  };
  const bucket = (category: string) =>
    category === 'UI_UX_DESIGN'
      ? 'design'
      : category === 'SERVER_CONFIGURATION' || category === 'DEVOPS_SETUP'
        ? 'server'
        : category === 'HOSTING'
          ? 'hosting'
          : category === 'QA_TESTING' || category === 'SECURITY_TESTING'
            ? 'qa'
            : category === 'DEPLOYMENT'
              ? 'deployment'
              : category === 'PROJECT_MANAGEMENT'
                ? 'projectManagement'
                : 'other';

  for (const e of input.expenses) {
    const b = bucket(e.category);
    if (e.hours > 0) {
      const rate =
        e.hourlyRate ?? (e.developerId ? rateOf.get(e.developerId) : undefined) ?? s.defaultRates.TASK;
      line('TASK', e.name, e.hours, rate, {
        developerId: e.developerId,
        developerName: input.developers.find((d) => d.id === e.developerId)?.name ?? null,
        discipline: e.category,
        sourceId: e.id,
      });
      breakdown[b].push(money(e.hours * rate));
    }
    if (e.fixedCost > 0) {
      const amount = money(e.fixedCost);
      if (e.recurrence === 'MONTHLY') monthly.push(amount);
      else if (e.recurrence === 'ANNUAL') annual.push(amount);
      else {
        (INFRA.includes(e.category) ? infrastructure : other).push(amount);
        breakdown[b].push(amount);
        lines.push({
          type: 'EXPENSE',
          label: e.name,
          panelId: null,
          developerId: null,
          developerName: null,
          discipline: e.category,
          sourceId: e.id,
          hours: 0,
          rate: 0,
          amount,
        });
      }
    }
  }

  // QA and deployment hours on panels also belong to their cost buckets.
  for (const l of lines.filter((x) => x.type === 'PANEL')) {
    if (l.discipline === 'QA') breakdown.qa.push(l.amount);
    if (l.discipline === 'DEPLOYMENT') breakdown.deployment.push(l.amount);
  }

  const byType = (t: CostLine['type']) => sum(lines.filter((l) => l.type === t).map((l) => l.amount));
  const panelDevelopmentCost = byType('PANEL');
  const apiDevelopmentCost = byType('API');
  const additionalTaskCost = byType('TASK');
  const baseDevelopmentCost = sum([panelDevelopmentCost, apiDevelopmentCost, additionalTaskCost]);

  const hasPmWork =
    input.expenses.some((e) => e.category === 'PROJECT_MANAGEMENT' && (e.hours > 0 || e.fixedCost > 0)) ||
    input.assignments.some((a) => a.role === 'PROJECT_MANAGER' && (a.assignedHours ?? 0) > 0);
  const projectManagementOverhead = hasPmWork ? 0 : round((baseDevelopmentCost * s.pmOverheadPct) / 100);
  if (projectManagementOverhead > 0) {
    other.push(projectManagementOverhead);
    breakdown.projectManagement.push(projectManagementOverhead);
  }

  const apiSetupCost = sum(input.apis.map((a) => money(a.setupCost)));
  const infrastructureCost = sum(infrastructure);
  const otherExpenses = sum(other);
  const baseProjectCost = sum([baseDevelopmentCost, apiSetupCost, infrastructureCost, otherExpenses]);
  const contingencyCost = round((baseProjectCost * s.contingencyPct) / 100);
  const profitMargin = round(((baseProjectCost + contingencyCost) * s.profitPct) / 100);

  const priced = sum([baseProjectCost, contingencyCost, profitMargin]);
  const adjust = input.project.priceAdjustment;
  const priceAdjustment = adjust
    ? Math.max(-priced, adjust.mode === 'PERCENT' ? round((priced * adjust.value) / 100) : round(adjust.value))
    : 0;

  const apiMonthly = input.apis.map((a) => money(a.monthlyCost));
  const apiAnnual = input.apis.map((a) => money(a.annualCost));
  const apiMonthlyRecurring = round(sum(apiMonthly) + sum(apiAnnual) / 12);
  const apiAnnualRecurring = round(sum(apiMonthly) * 12 + sum(apiAnnual));

  return {
    currency: input.project.currency,
    lines,
    totalHours: round(lines.reduce((t, l) => t + l.hours, 0)),
    panelDevelopmentCost,
    apiDevelopmentCost,
    additionalTaskCost,
    baseDevelopmentCost,
    apiSetupCost,
    apiTotalCost: sum([apiDevelopmentCost, apiSetupCost]),
    apiHours: round(input.apis.reduce((t, a) => t + a.hours, 0)),
    infrastructureCost,
    otherExpenses,
    projectManagementOverhead,
    baseProjectCost,
    contingencyPct: s.contingencyPct,
    contingencyCost,
    profitPct: s.profitPct,
    profitMargin,
    quotation: sum([priced, priceAdjustment]),
    // Only present when used, so estimates saved before this existed still reproduce exactly.
    ...(priceAdjustment ? { priceAdjustment, quotationBeforeAdjustment: priced } : {}),
    monthlyRecurring: round(apiMonthlyRecurring + sum(monthly) + sum(annual) / 12),
    annualRecurring: round(apiAnnualRecurring + sum(monthly) * 12 + sum(annual)),
    apiMonthlyRecurring,
    apiAnnualRecurring,
    breakdown: Object.fromEntries(Object.entries(breakdown).map(([k, v]) => [k, sum(v)])),
  };
}

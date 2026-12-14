import { round, sum } from '../estimation/money';

export interface TrackingInput {
  estimatedCost: number;
  estimatedHours: number;
  panels: { id: string; name: string; estimatedHours: number; progressPct: number }[];
  developers: { id: string; name: string; estimatedByPanel: Record<string, number> }[];
  actuals: { type: 'LABOR' | 'EXPENSE'; developerId: string | null; developerName: string | null; hours: number; amount: number }[];
}

export function calculateVariance(input: TrackingInput) {
  const labor = input.actuals.filter((a) => a.type === 'LABOR');
  const actualDeveloperCost = sum(labor.map((a) => a.amount));
  const actualExpenses = sum(input.actuals.filter((a) => a.type === 'EXPENSE').map((a) => a.amount));
  const actualCost = sum([actualDeveloperCost, actualExpenses]);
  const actualHours = round(labor.reduce((t, a) => t + a.hours, 0));

  const weight = input.panels.reduce((t, p) => t + p.estimatedHours, 0);
  const progressPct = weight
    ? round(input.panels.reduce((t, p) => t + p.estimatedHours * p.progressPct, 0) / weight, 1)
    : 0;

  const ids = new Set([...input.developers.map((d) => d.id), ...labor.flatMap((a) => a.developerId ?? [])]);
  const developers = [...ids].map((id) => {
    const planned = input.developers.find((d) => d.id === id);
    const own = labor.filter((a) => a.developerId === id);
    const spent = round(own.reduce((t, a) => t + a.hours, 0));
    const earned = round(
      input.panels.reduce((t, p) => t + ((planned?.estimatedByPanel[p.id] ?? 0) * p.progressPct) / 100, 0),
    );
    return {
      developerId: id,
      name: planned?.name ?? own[0]?.developerName ?? 'Unknown',
      estimatedHours: round(Object.values(planned?.estimatedByPanel ?? {}).reduce((t, h) => t + h, 0)),
      actualHours: spent,
      earnedHours: earned,
      productivity: spent ? round(earned / spent) : null,
    };
  });

  const budgetVariance = round(actualCost - input.estimatedCost);
  return {
    estimatedCost: input.estimatedCost,
    actualCost,
    actualDeveloperCost,
    actualExpenses,
    budgetVariance,
    costOverrun: Math.max(0, budgetVariance),
    forecastAtCompletion: progressPct > 0 ? round((actualCost * 100) / progressPct) : null,
    estimatedHours: input.estimatedHours,
    actualHours,
    hoursVariance: round(actualHours - input.estimatedHours),
    progressPct,
    completedPanels: input.panels.filter((p) => p.progressPct === 100).length,
    pendingPanels: input.panels.filter((p) => p.progressPct < 100).length,
    panels: input.panels,
    developers,
  };
}

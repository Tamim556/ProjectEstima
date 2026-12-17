import { Snapshot } from '../estimation/snapshot.service';
import { EstimateResult } from '../estimation/types';

export interface Section {
  title: string;
  /** Key/value block. */
  fields?: [string, string | number][];
  table?: { head: string[]; rows: (string | number)[][]; money?: number[] };
  text?: string;
}

export interface ReportModel {
  company: Snapshot['meta']['company'];
  title: string;
  currency: string;
  header: [string, string][];
  sections: Section[];
}

const words = (v: string) =>
  v
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\b(Qa|Erp|Crm|Ui Ux)\b/g, (m) => (m === 'Ui Ux' ? 'UI/UX' : m.toUpperCase()));

/** Format-independent report content, built only from the frozen estimate. */
export function buildReport(
  snapshot: Snapshot,
  result: EstimateResult,
  info: {
    version: number;
    status: string;
    approvedBy: string | null;
    approvedAt: Date | null;
    generatedAt: Date;
    generatedBy: string;
  },
): ReportModel {
  const { engine, meta } = snapshot;
  const { cost, schedule } = result;
  const developer = (id: string | null) => engine.developers.find((d) => d.id === id)?.name ?? 'Unassigned';
  const panelName = (id: string | null) => engine.panels.find((p) => p.id === id)?.name ?? '-';
  const hoursBy = (test: (i: (typeof schedule.items)[number]) => boolean) =>
    Math.round(schedule.items.filter(test).reduce((t, i) => t + i.hours, 0) * 100) / 100;
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const money: [string, string | number][] = [
    ['Panel development', cost.panelDevelopmentCost],
    ['API integration development', cost.apiDevelopmentCost],
    ['Additional tasks', cost.additionalTaskCost],
    ['Base development cost', cost.baseDevelopmentCost],
    ['API one-time setup', cost.apiSetupCost],
    ['Infrastructure', cost.infrastructureCost],
    ['Other expenses', cost.otherExpenses],
    ['Internal development cost', cost.baseProjectCost],
  ];

  const sections: Section[] = [
    {
      title: 'Company Information',
      fields: [
        ['Company', meta.company.name],
        ['Address', meta.company.address || '-'],
        ['Email', meta.company.email || '-'],
        ['Phone', meta.company.phone || '-'],
      ],
    },
    {
      title: 'Project Overview',
      fields: [
        ['Project', engine.project.name],
        ['Project code', engine.project.code],
        ['Client', meta.project.clientName],
        ['Type', meta.project.type.split(', ').map(words).join(', ')],
        ['Priority', words(meta.project.priority)],
        ['Project manager', meta.project.manager ?? '-'],
        ['Start date', engine.project.startDate],
        ['Currency', cost.currency],
      ],
    },
    {
      title: 'Project Requirements',
      text:
        [
          meta.project.description,
          ...meta.panels
            .filter((p) => p.integrationRequirements)
            .map((p) => `${panelName(p.id)}: ${p.integrationRequirements}`),
        ]
          .filter(Boolean)
          .join('\n') || 'No additional description.',
    },
    {
      title: 'Panel Breakdown',
      table: {
        head: ['Panel', 'Frontend', 'Backend', 'Database', 'Screens', 'CRUD', 'Hours'],
        rows: engine.panels.map((p) => [
          p.name,
          words(p.frontendComplexity),
          words(p.backendComplexity),
          words(p.databaseComplexity),
          p.screens,
          p.crudModules,
          hoursBy((i) => i.panelId === p.id),
        ]),
      },
    },
    {
      title: 'Third-Party API Integrations',
      table: {
        head: ['API', 'Provider', 'Hours', 'Setup', 'Monthly', 'Annual'],
        money: [3, 4, 5],
        rows: engine.apis.map((a) => [
          a.name,
          meta.apis.find((m) => m.id === a.id)?.provider ?? '-',
          a.hours,
          ...[a.setupCost, a.monthlyCost, a.annualCost].map(
            (v) => Math.round(v * engine.project.exchangeRate * 100) / 100,
          ),
        ]),
      },
    },
    {
      title: 'Developer Assignments',
      table: {
        head: ['Developer', 'Work', 'Hours', 'Start', 'End'],
        rows: schedule.items.map((i) => [i.developerName, i.taskName, i.hours, i.start ?? '-', i.end ?? '-']),
      },
    },
    {
      title: 'Development Hours',
      fields: [
        ['Frontend', hoursBy((i) => i.kind === 'PANEL' && i.discipline === 'FRONTEND')],
        ['Backend', hoursBy((i) => i.kind === 'PANEL' && i.discipline === 'BACKEND')],
        ['QA', hoursBy((i) => i.kind === 'PANEL' && i.discipline === 'QA')],
        ['Deployment', hoursBy((i) => i.kind === 'PANEL' && i.discipline === 'DEPLOYMENT')],
        ['API integration', hoursBy((i) => i.kind === 'API')],
        ['Additional tasks', hoursBy((i) => i.kind === 'TASK')],
        ['Total', cost.totalHours],
      ],
    },
    {
      title: 'Cost Breakdown',
      table: {
        head: ['Item', `Amount (${cost.currency})`],
        money: [1],
        rows: money,
      },
    },
    {
      title: 'Additional Expenses',
      table: {
        head: ['Item', 'Category', 'Hours', 'One-time', 'Recurring'],
        money: [3],
        rows: engine.expenses.map((e) => [
          e.name,
          words(e.category),
          e.hours,
          cost.lines.filter((l) => l.sourceId === e.id).reduce((t, l) => t + l.amount, 0),
          e.recurrence === 'ONE_TIME'
            ? '-'
            : `${(e.fixedCost * engine.project.exchangeRate).toFixed(2)} ${words(e.recurrence)}`,
        ]),
      },
    },
    {
      title: 'Contingency',
      fields: [
        ['Rate', `${cost.contingencyPct}%`],
        ['Amount', cost.contingencyCost],
      ],
    },
    {
      title: 'Profit Margin',
      fields: [
        ['Rate', `${cost.profitPct}%`],
        ['Amount', cost.profitMargin],
      ],
    },
    {
      title: 'Final Project Quotation',
      fields: [
        ...(cost.priceAdjustment
          ? ([
              ['Price before adjustment', cost.quotationBeforeAdjustment ?? 0],
              [cost.priceAdjustment > 0 ? 'Price increase' : 'Discount', cost.priceAdjustment],
            ] as [string, number][])
          : []),
        [`Client quotation (${cost.currency})`, cost.quotation],
        ['Monthly recurring expenses', cost.monthlyRecurring],
        ['Annual recurring expenses', cost.annualRecurring],
      ],
    },
    {
      title: 'Project Timeline',
      table: {
        head: ['Task', 'Start', 'End', 'Critical'],
        rows: schedule.tasks.map((t) => [t.name, t.start ?? '-', t.end ?? '-', t.critical ? 'Yes' : '']),
      },
    },
    {
      title: 'Estimated Delivery Date',
      fields: [
        ['Delivery date', schedule.completionDate ?? 'Not schedulable'],
        ['Working days', schedule.totalWorkingDays],
        ['Calendar days', schedule.totalCalendarDays],
      ],
    },
    { title: 'Terms and Conditions', text: meta.company.terms },
    {
      title: 'Approval',
      fields: [
        ['Estimate version', info.version],
        ['Status', words(info.status)],
        ['Approved by', info.approvedBy ?? 'Pending'],
        ['Approval date', info.approvedAt ? day(info.approvedAt) : 'Pending'],
        ['Client signature', '______________________'],
      ],
    },
  ];

  return {
    company: meta.company,
    title: 'Project Estimation Report',
    currency: cost.currency,
    header: [
      ['Project code', engine.project.code],
      ['Generated', day(info.generatedAt)],
      ['Generated by', info.generatedBy],
    ],
    sections,
  };
}

export interface QuotationInfo {
  number: string;
  revision: number;
  validUntil: string | null;
  clientBudget: number | null;
  requestedDeadline: string | null;
  generatedAt: Date;
  generatedBy: string;
  approvedAt: Date | null;
}

/** The price document for the client: scope, price, deadline. No internal cost, hours or margin. */
export function buildQuotation(snapshot: Snapshot, result: EstimateResult, info: QuotationInfo): ReportModel {
  const { engine, meta } = snapshot;
  const { cost, schedule } = result;
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const delivery = schedule.completionDate ?? null;
  const budgetNote =
    info.clientBudget === null
      ? null
      : cost.quotation <= info.clientBudget
        ? 'Within the client budget'
        : `Over the client budget by ${(cost.quotation - info.clientBudget).toFixed(2)}`;
  const deadlineNote =
    !info.requestedDeadline || !delivery
      ? null
      : delivery <= info.requestedDeadline
        ? 'Meets the requested deadline'
        : 'After the requested deadline';

  const sections: Section[] = [
    {
      title: 'Prepared by',
      fields: [
        ['Company', meta.company.name],
        ['Address', meta.company.address || '-'],
        ['Email', meta.company.email || '-'],
        ['Phone', meta.company.phone || '-'],
      ],
    },
    {
      title: 'Prepared for',
      fields: [
        ['Client', meta.project.clientName],
        ['Project', engine.project.name],
        ['Type', meta.project.type.split(', ').map(words).join(', ')],
      ],
    },
    {
      title: 'Project Summary',
      text: meta.project.description || 'See the scope below.',
    },
    {
      title: 'Scope of Work',
      table: {
        head: ['Part of the software', 'Details'],
        rows: [
          ...engine.panels.map((p) => [p.name, `${p.screens} screens, ${p.crudModules} data modules`]),
          ...engine.apis.map((a) => [
            a.name,
            `Integration (${meta.apis.find((m) => m.id === a.id)?.provider ?? 'third party'})`,
          ]),
        ],
      },
    },
    {
      title: 'Price',
      fields: [
        [`Total price (${cost.currency})`, cost.quotation],
        ...(cost.monthlyRecurring ? ([['Monthly running costs', cost.monthlyRecurring]] as [string, number][]) : []),
        ...(cost.annualRecurring ? ([['Yearly running costs', cost.annualRecurring]] as [string, number][]) : []),
      ],
    },
    {
      title: 'Budget and Deadline',
      fields: [
        [`Quoted price (${cost.currency})`, cost.quotation],
        ...(info.clientBudget !== null
          ? ([
              [`Your budget (${cost.currency})`, info.clientBudget],
              ['Budget check', budgetNote!],
            ] as [string, string | number][])
          : []),
        ['Estimated delivery date', delivery ?? 'To be confirmed'],
        ['Working days', schedule.totalWorkingDays],
        ...(info.requestedDeadline
          ? ([
              ['Your requested deadline', info.requestedDeadline],
              ...(deadlineNote ? [['Deadline check', deadlineNote]] : []),
            ] as [string, string | number][])
          : []),
      ],
    },
    { title: 'Terms and Conditions', text: meta.company.terms },
    {
      title: 'Acceptance',
      fields: [
        ['Valid until', info.validUntil ?? 'Not set'],
        ['Accepted by', '______________________'],
        ['Date', '______________________'],
      ],
    },
  ];

  return {
    company: meta.company,
    title: 'Quotation',
    currency: cost.currency,
    header: [
      ['Quotation no.', `${info.number} rev ${info.revision}`],
      ['Date', day(info.generatedAt)],
      ['Prepared by', info.generatedBy],
    ],
    sections,
  };
}

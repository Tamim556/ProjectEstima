import { Injectable } from '@nestjs/common';
import { iso } from '../common/dto';
import { PrismaService } from '../prisma/prisma.module';
import { SettingsService } from '../settings/settings.service';
import { EngineInput } from './types';

export interface Snapshot {
  engine: EngineInput;
  /** Descriptive data for reports, frozen with the numbers. */
  meta: {
    company: { name: string; logo: string | null; address: string; email: string; phone: string; terms: string };
    project: { clientName: string; description: string | null; type: string; priority: string; manager: string | null };
    panels: { id: string; description: string | null; integrationRequirements: string | null }[];
    apis: { id: string; provider: string; category: string; complexity: string }[];
  };
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Reads the database into the plain snapshot consumed by the pure engines. */
@Injectable()
export class SnapshotService {
  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
  ) {}

  async build(projectId: string, extraDeveloperIds: string[] = []): Promise<Snapshot> {
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      include: {
        manager: { select: { name: true } },
        panels: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: { tasks: { include: { predecessors: { include: { predecessor: true } } } } },
        },
        assignments: { where: { status: { not: 'CANCELLED' } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
        apiIntegrations: { include: { api: true }, orderBy: { createdAt: 'asc' } },
        expenses: { orderBy: { createdAt: 'asc' } },
      },
    });
    const settings = await this.settings.all();
    const developerIds = [
      ...new Set(
        [
          ...project.assignments.map((a) => a.developerId),
          ...project.apiIntegrations.map((a) => a.developerId),
          ...project.expenses.map((e) => e.developerId),
          ...extraDeveloperIds,
        ].filter((id): id is string => !!id),
      ),
    ];
    const developers = await this.developers(developerIds, projectId);
    const holidays = await this.prisma.projectHoliday.findMany({
      where: { OR: [{ projectId: null }, { projectId }] },
      orderBy: { date: 'asc' },
    });

    const engine: EngineInput = {
      project: {
        id: project.id,
        name: project.name,
        code: project.code,
        startDate: iso(project.startDate)!,
        currency: project.currency,
        exchangeRate: Number(project.exchangeRate),
        ...(project.priceAdjustmentMode && num(project.priceAdjustmentValue)
          ? { priceAdjustment: { mode: project.priceAdjustmentMode as 'PERCENT' | 'AMOUNT', value: num(project.priceAdjustmentValue)! } }
          : {}),
      },
      settings: {
        ...settings.calculation,
        contingencyPct: num(project.contingencyPct) ?? settings.calculation.contingencyPct,
        profitPct: num(project.profitPct) ?? settings.calculation.profitPct,
      },
      holidays: holidays.map((h) => ({ date: iso(h.date)!, name: h.name })),
      developers,
      panels: project.panels.map((p) => ({
        id: p.id,
        name: p.name,
        frontendComplexity: p.frontendComplexity,
        backendComplexity: p.backendComplexity,
        databaseComplexity: p.databaseComplexity,
        screens: p.screens,
        crudModules: p.crudModules,
        requiresAuth: p.requiresAuth,
        requiresRbac: p.requiresRbac,
        frontendHours: num(p.frontendHours),
        backendHours: num(p.backendHours),
        qaHours: num(p.qaHours),
        deploymentHours: num(p.deploymentHours),
      })),
      assignments: project.assignments.map((a) => ({
        id: a.id,
        panelId: a.panelId,
        developerId: a.developerId,
        role: a.role,
        assignedHours: num(a.assignedHours),
        allocationPct: a.allocationPct,
        startDate: iso(a.startDate),
        expectedEndDate: iso(a.expectedEndDate),
      })),
      apis: project.apiIntegrations.map((a) => ({
        id: a.id,
        name: a.api.name,
        panelId: a.panelId,
        developerId: a.developerId,
        hours: Number(a.hours),
        setupCost: Number(a.setupCost),
        monthlyCost: Number(a.monthlyCost),
        annualCost: Number(a.annualCost),
      })),
      expenses: project.expenses.map((e) => ({
        id: e.id,
        name: e.name,
        category: e.category,
        developerId: e.developerId,
        hours: Number(e.estimatedHours),
        hourlyRate: num(e.hourlyRate),
        fixedCost: Number(e.fixedCost),
        recurrence: e.recurrence,
        startDate: iso(e.startDate),
      })),
      dependencies: project.panels.flatMap((p) =>
        p.tasks.flatMap((t) =>
          t.predecessors.map((d) => ({
            predecessor: { panelId: d.predecessor.panelId, discipline: d.predecessor.discipline },
            successor: { panelId: t.panelId, discipline: t.discipline },
            lagDays: d.lagDays,
          })),
        ),
      ),
    };

    return {
      engine,
      meta: {
        company: settings.company,
        project: {
          clientName: project.clientName,
          description: project.description,
          type: project.types.join(', '),
          priority: project.priority,
          manager: project.manager?.name ?? null,
        },
        panels: project.panels.map((p) => ({
          id: p.id,
          description: p.description,
          integrationRequirements: p.integrationRequirements,
        })),
        apis: project.apiIntegrations.map((a) => ({
          id: a.id,
          provider: a.api.provider,
          category: a.api.category,
          complexity: a.api.complexity,
        })),
      },
    };
  }

  async developers(ids: string[], projectId: string): Promise<EngineInput['developers']> {
    const rows = await this.prisma.developer.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
      include: {
        assignments: {
          where: {
            projectId: { not: projectId },
            status: { in: ['PLANNED', 'ACTIVE'] },
            project: { deletedAt: null, status: { in: ['APPROVED', 'IN_PROGRESS'] } },
          },
        },
      },
    });
    return rows.map((d) => ({
      id: d.id,
      name: d.fullName,
      hourlyRate: Number(d.hourlyRate),
      dailyHours: Number(d.workingHoursPerDay),
      joiningDate: iso(d.joiningDate)!,
      unavailable: d.availability === 'UNAVAILABLE' || d.deletedAt !== null,
      onLeave: d.availability === 'ON_LEAVE',
      externalLoad: d.assignments.map((a) => ({
        start: iso(a.startDate)!,
        end: iso(a.expectedEndDate)!,
        pct: a.allocationPct,
      })),
    }));
  }
}

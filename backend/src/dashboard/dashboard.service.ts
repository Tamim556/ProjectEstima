import { Injectable } from '@nestjs/common';
import { AuthUser, projectScope } from '../common/auth';
import { iso } from '../common/dto';
import { redact } from '../common/project-access';
import { DevelopersService } from '../developers/developers.service';
import { round } from '../estimation/money';
import { PrismaService } from '../prisma/prisma.module';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class DashboardService {
  constructor(
    private prisma: PrismaService,
    private developers: DevelopersService,
    private settings: SettingsService,
  ) {}

  async get(user: AuthUser) {
    const projects = await this.prisma.project.findMany({
      where: { deletedAt: null, isActive: true, ...projectScope(user) },
      include: {
        manager: { select: { name: true } },
        assignments: { select: { developer: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const today = new Date().toISOString().slice(0, 10);
    const canSeeTeam = user.permissions.includes('developers:read');
    const workload = canSeeTeam ? await this.developers.workload(today, today) : [];
    const { general } = await this.settings.all();

    // Budgets are converted back to the base currency so they can be added together.
    const base = (value: unknown, rate: unknown) => (value === null ? 0 : round(Number(value) / Number(rate)));
    const live = projects.filter((p) => p.status !== 'CANCELLED');
    const open = live.filter((p) => p.status !== 'COMPLETED');

    const monthly = new Map<string, { month: string; estimated: number; actual: number }>();
    for (const p of live) {
      const month = iso(p.startDate)!.slice(0, 7);
      const row = monthly.get(month) ?? { month, estimated: 0, actual: 0 };
      row.estimated = round(row.estimated + base(p.estimatedBudget, p.exchangeRate));
      row.actual = round(row.actual + base(p.actualBudget, p.exchangeRate));
      monthly.set(month, row);
    }
    const statuses = new Map<string, number>();
    projects.forEach((p) => statuses.set(p.status, (statuses.get(p.status) ?? 0) + 1));

    const upcoming = open
      .filter((p) => p.estimatedDeadline)
      .sort((a, b) => a.estimatedDeadline!.getTime() - b.estimatedDeadline!.getTime())
      .slice(0, 8)
      .map((p) => ({ id: p.id, name: p.name, deadline: iso(p.estimatedDeadline), overdue: iso(p.estimatedDeadline)! < today }));

    const comparison = live
      .filter((p) => p.estimatedBudget !== null)
      .slice(0, 8)
      .map((p) => ({
        name: p.code,
        estimated: base(p.estimatedBudget, p.exchangeRate),
        actual: p.actualBudget === null ? 0 : base(p.actualBudget, p.exchangeRate),
      }));

    const money = user.permissions.includes('estimates:read');
    return {
      currency: general.currency,
      cards: redact(
        user,
        {
          totalProjects: projects.length,
          activeProjects: projects.filter((p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status)).length,
          completedProjects: projects.filter((p) => p.status === 'COMPLETED').length,
          totalDevelopers: canSeeTeam ? workload.length : null,
          availableDevelopers: canSeeTeam
            ? workload.filter((d) => d.remainingPct > 0 && !['UNAVAILABLE', 'ON_LEAVE'].includes(d.availability)).length
            : null,
          upcomingDeadlines: upcoming.filter((u) => !u.overdue).length,
          totalEstimatedBudget: round(live.reduce((t, p) => t + base(p.estimatedBudget, p.exchangeRate), 0)),
          totalActualBudget: round(live.reduce((t, p) => t + base(p.actualBudget, p.exchangeRate), 0)),
        },
        ['totalEstimatedBudget', 'totalActualBudget'],
      ),
      monthlyBudget: money ? [...monthly.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-12) : null,
      comparison: money ? comparison : null,
      statusDistribution: [...statuses].map(([status, count]) => ({ status, count })),
      workload: workload.map((d) => ({ name: d.name, allocation: d.allocationPct })),
      upcoming,
      recent: projects.slice(0, 6).map((p) =>
        redact(
          user,
          {
            id: p.id,
            name: p.name,
            manager: p.manager?.name ?? null,
            estimatedBudget: p.estimatedBudget,
            currency: p.currency,
            estimatedDeadline: iso(p.estimatedDeadline),
            developers: [...new Set(p.assignments.map((a) => a.developer.fullName))],
            status: p.status,
          },
          ['estimatedBudget'],
        ),
      ),
    };
  }
}

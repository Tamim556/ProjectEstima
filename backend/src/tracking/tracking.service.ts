import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { day, iso } from '../common/dto';
import { findProject, redact } from '../common/project-access';
import { makeCalendar } from '../deadline-engine/calendar';
import { EstimationService } from '../estimation/estimation.service';
import { round, sum } from '../estimation/money';
import { Snapshot } from '../estimation/snapshot.service';
import { EstimateResult } from '../estimation/types';
import { PrismaService } from '../prisma/prisma.module';
import { SettingsService } from '../settings/settings.service';
import { CreateActualDto } from './dto';
import { calculateVariance } from './variance';

@Injectable()
export class TrackingService {
  constructor(
    private prisma: PrismaService,
    private estimation: EstimationService,
    private settings: SettingsService,
  ) {}

  /** Compares actuals with the approved estimate (or the live one until something is approved). */
  async summary(user: AuthUser, projectId: string) {
    const project = await findProject(this.prisma, user, projectId);
    const approved = await this.prisma.projectEstimate.findFirst({
      where: { projectId, status: 'APPROVED' },
      orderBy: { version: 'desc' },
    });
    const live = approved
      ? { result: approved.result as unknown as EstimateResult, snapshot: approved.inputSnapshot as unknown as Snapshot }
      : null;
    const result = live?.result ?? (await this.estimation.preview(user, projectId));
    const panels = await this.prisma.projectPanel.findMany({ where: { projectId }, orderBy: { sortOrder: 'asc' } });
    const actuals = await this.prisma.projectActualCost.findMany({
      where: { projectId },
      include: { developer: { select: { fullName: true } }, panel: { select: { name: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });

    const items = result.schedule.items;
    const developerIds = [...new Set(items.flatMap((i) => i.developerId ?? []))];
    const variance = calculateVariance({
      estimatedCost: result.cost.baseProjectCost,
      estimatedHours: result.cost.totalHours,
      panels: panels.map((p) => ({
        id: p.id,
        name: p.name,
        progressPct: p.progressPct,
        estimatedHours: round(items.filter((i) => i.panelId === p.id).reduce((t, i) => t + i.hours, 0)),
      })),
      developers: developerIds.map((id) => ({
        id,
        name: items.find((i) => i.developerId === id)!.developerName,
        estimatedByPanel: Object.fromEntries(
          panels.map((p) => [
            p.id,
            items.filter((i) => i.developerId === id && i.panelId === p.id).reduce((t, i) => t + i.hours, 0),
          ]),
        ),
      })),
      actuals: actuals.map((a) => ({
        type: a.type,
        developerId: a.developerId,
        developerName: a.developer?.fullName ?? null,
        hours: Number(a.hours),
        amount: Number(a.amount),
      })),
    });

    const holidays = await this.prisma.projectHoliday.findMany({ where: { OR: [{ projectId: null }, { projectId }] } });
    const { weekendDays } = (await this.settings.all()).calculation;
    const calendar = makeCalendar(
      weekendDays,
      holidays.map((h) => iso(h.date)!),
    );
    const estimatedDeadline = result.schedule.completionDate;
    const actualCompletionDate = iso(project.actualCompletionDate);
    // Unfinished projects past their deadline are late by the working days elapsed since.
    const comparison = actualCompletionDate ?? new Date().toISOString().slice(0, 10);
    let timeVarianceDays: number | null = null;
    if (estimatedDeadline && (actualCompletionDate || comparison > estimatedDeadline)) {
      const [from, to, sign] =
        comparison >= estimatedDeadline ? [estimatedDeadline, comparison, 1] : [comparison, estimatedDeadline, -1];
      timeVarianceDays = sign * Math.max(0, calendar.workingDaysBetween(from, to) - (calendar.isWorkingDay(from) ? 1 : 0));
    }

    const view = {
      baseline: approved ? `Approved estimate v${approved.version}` : 'Live estimate (nothing approved yet)',
      currency: result.cost.currency,
      estimatedDeadline,
      actualCompletionDate,
      timeVarianceDays,
      ...variance,
      entries: actuals.map(({ developer, panel, ...a }) =>
        redact(
          user,
          { ...a, date: iso(a.date), developerName: developer?.fullName ?? null, panelName: panel?.name ?? null },
          ['amount', 'rate'],
        ),
      ),
    };
    return redact(user, view, [
      'estimatedCost',
      'actualCost',
      'actualDeveloperCost',
      'actualExpenses',
      'budgetVariance',
      'costOverrun',
      'forecastAtCompletion',
    ]);
  }

  async add(user: AuthUser, projectId: string, dto: CreateActualDto) {
    const row = await this.prisma.projectActualCost.create({
      data: { projectId, ...(await this.entry(user, projectId, dto)) },
    });
    await this.rollUp(projectId);
    return { id: row.id };
  }

  async update(user: AuthUser, projectId: string, id: string, dto: CreateActualDto) {
    const current = await this.prisma.projectActualCost.findFirst({ where: { id, projectId } });
    if (!current) throw new NotFoundException('Entry not found');
    if (current.type === 'EXPENSE' && !user.permissions.includes('estimates:read'))
      throw new BadRequestException('Your role can only change labour hours');
    // The same developer keeps the rate of the day the work was first recorded.
    const sameRate = current.developerId === dto.developerId && current.rate !== null ? Number(current.rate) : undefined;
    await this.prisma.projectActualCost.update({ where: { id }, data: await this.entry(user, projectId, dto, sameRate) });
    await this.rollUp(projectId);
    return { id };
  }

  /** Validates an actual entry and prices it. */
  private async entry(user: AuthUser, projectId: string, dto: CreateActualDto, keptRate?: number) {
    const project = await findProject(this.prisma, user, projectId);
    if (project.status === 'CANCELLED') throw new BadRequestException('Project is cancelled');
    if (dto.panelId && !(await this.prisma.projectPanel.findFirst({ where: { id: dto.panelId, projectId } })))
      throw new BadRequestException('Panel does not belong to this project');
    let amount = dto.amount;
    let rate: number | null = null;
    if (dto.type === 'LABOR') {
      if (!dto.developerId || !dto.hours) throw new BadRequestException('Labour needs a developer and hours');
      const developer = await this.prisma.developer.findFirst({ where: { id: dto.developerId, deletedAt: null } });
      if (!developer) throw new BadRequestException('Developer not found');
      rate = keptRate ?? round(Number(developer.hourlyRate) * Number(project.exchangeRate), 4);
      amount = round(dto.hours * rate);
    } else if (amount === undefined) throw new BadRequestException('Expense needs an amount');
    else if (!user.permissions.includes('estimates:read'))
      throw new BadRequestException('Your role can only record labour hours');

    return {
      type: dto.type,
      date: day(dto.date)!,
      panelId: dto.panelId ?? null,
      developerId: dto.developerId ?? null,
      hours: dto.type === 'LABOR' ? dto.hours! : 0,
      rate,
      amount: amount!,
      description: dto.description ?? null,
    };
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await findProject(this.prisma, user, projectId);
    const deleted = await this.prisma.projectActualCost.deleteMany({ where: { id, projectId } });
    if (!deleted.count) throw new NotFoundException('Entry not found');
    await this.rollUp(projectId);
    return { id };
  }

  async progress(user: AuthUser, projectId: string, panelId: string, progressPct: number) {
    await findProject(this.prisma, user, projectId);
    const updated = await this.prisma.projectPanel.updateMany({ where: { id: panelId, projectId }, data: { progressPct } });
    if (!updated.count) throw new NotFoundException('Panel not found');
    return { panelId, progressPct };
  }

  private async rollUp(projectId: string) {
    const rows = await this.prisma.projectActualCost.findMany({ where: { projectId }, select: { amount: true } });
    await this.prisma.project.update({
      where: { id: projectId },
      data: { actualBudget: rows.length ? sum(rows.map((r) => Number(r.amount))) : null },
    });
  }
}

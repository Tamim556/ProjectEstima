import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DeveloperAssignment, Prisma } from '@prisma/client';
import { AuthUser } from '../common/auth';
import { day, iso } from '../common/dto';
import { findEditableProject, findProject } from '../common/project-access';
import { makeCalendar } from '../deadline-engine/calendar';
import { EstimationService } from '../estimation/estimation.service';
import { PrismaService } from '../prisma/prisma.module';
import { SettingsService } from '../settings/settings.service';
import { peakAllocation } from './capacity';
import { CreateAssignmentDto, UpdateAssignmentDto } from './dto';

export type AssignmentInput = Omit<CreateAssignmentDto, 'status'> & { status?: DeveloperAssignment['status'] };

@Injectable()
export class AssignmentsService {
  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
    private estimation: EstimationService,
  ) {}

  async list(user: AuthUser, projectId: string) {
    await findProject(this.prisma, user, projectId);
    const rows = await this.prisma.developerAssignment.findMany({
      where: { projectId },
      include: { developer: { select: { fullName: true } }, panel: { select: { name: true } } },
      orderBy: [{ panel: { sortOrder: 'asc' } }, { panel: { createdAt: 'asc' } }, { createdAt: 'asc' }],
    });
    return rows.map(({ developer, panel, ...a }) => ({
      ...a,
      startDate: iso(a.startDate),
      expectedEndDate: iso(a.expectedEndDate),
      developerName: developer.fullName,
      panelName: panel.name,
    }));
  }

  async create(user: AuthUser, projectId: string, dto: CreateAssignmentDto) {
    const project = await findEditableProject(this.prisma, user, projectId);
    if (['DRAFT', 'ESTIMATED', 'SENT', 'REJECTED'].includes(project.status))
      throw new ConflictException('Developers can be assigned once the quotation is approved');
    const row = await this.serializable(async (tx) => {
      await this.validate(tx, projectId, dto);
      return tx.developerAssignment.create({
        data: {
          ...dto,
          projectId,
          startDate: day(dto.startDate)!,
          expectedEndDate: day(dto.expectedEndDate)!,
        },
      });
    });
    return { id: row.id, forecast: await this.estimation.refresh(projectId) };
  }

  async update(user: AuthUser, projectId: string, id: string, dto: UpdateAssignmentDto) {
    await findEditableProject(this.prisma, user, projectId);
    await this.serializable(async (tx) => {
      const current = await tx.developerAssignment.findFirst({ where: { id, projectId } });
      if (!current) throw new NotFoundException('Assignment not found');
      const merged: AssignmentInput = {
        panelId: dto.panelId ?? current.panelId,
        developerId: dto.developerId ?? current.developerId,
        role: dto.role ?? current.role,
        assignedHours:
          dto.assignedHours !== undefined
            ? dto.assignedHours
            : current.assignedHours === null
              ? null
              : Number(current.assignedHours),
        allocationPct: dto.allocationPct ?? current.allocationPct,
        startDate: dto.startDate ?? iso(current.startDate)!,
        expectedEndDate: dto.expectedEndDate ?? iso(current.expectedEndDate)!,
        status: dto.status ?? current.status,
      };
      await this.validate(tx, projectId, merged, id);
      await tx.developerAssignment.update({
        where: { id },
        data: { ...merged, startDate: day(merged.startDate)!, expectedEndDate: day(merged.expectedEndDate)! },
      });
    });
    return { id, forecast: await this.estimation.refresh(projectId) };
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await findEditableProject(this.prisma, user, projectId);
    const deleted = await this.prisma.developerAssignment.deleteMany({ where: { id, projectId } });
    if (!deleted.count) throw new NotFoundException('Assignment not found');
    return { id, forecast: await this.estimation.refresh(projectId) };
  }

  /** Serializable isolation stops two concurrent requests from over-booking a developer. */
  serializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(work, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 20_000,
    });
  }

  async validate(tx: Prisma.TransactionClient, projectId: string, a: AssignmentInput, ignoreId?: string) {
    if (a.expectedEndDate < a.startDate) throw new BadRequestException('End date is before start date');
    const [panel, developer] = await Promise.all([
      tx.projectPanel.findFirst({ where: { id: a.panelId, projectId } }),
      tx.developer.findFirst({ where: { id: a.developerId, deletedAt: null } }),
    ]);
    if (!panel) throw new BadRequestException('Panel does not belong to this project');
    if (!developer) throw new BadRequestException('Developer not found');
    if (a.status === 'CANCELLED' || a.status === 'COMPLETED') return;
    // An inactive developer keeps existing assignments but cannot be given new ones.
    if (!developer.isActive) {
      const current = ignoreId && (await tx.developerAssignment.findUnique({ where: { id: ignoreId } }));
      if (!current || current.developerId !== a.developerId)
        throw new ConflictException(`${developer.fullName} is inactive`);
    }
    if (developer.availability === 'UNAVAILABLE')
      throw new ConflictException(`${developer.fullName} is marked unavailable`);
    if (a.startDate < iso(developer.joiningDate)!)
      throw new BadRequestException(`${developer.fullName} joins on ${iso(developer.joiningDate)}`);

    const { general, calculation } = await this.settings.all();
    const others = await tx.developerAssignment.findMany({
      where: {
        developerId: a.developerId,
        id: ignoreId ? { not: ignoreId } : undefined,
        status: { in: ['PLANNED', 'ACTIVE'] },
        project: { deletedAt: null, status: { notIn: ['CANCELLED', 'COMPLETED'] } },
      },
      include: { project: { select: { name: true } }, panel: { select: { name: true } } },
    });
    const { peak, date, labels } = peakAllocation(
      a.startDate,
      a.expectedEndDate,
      others.map((o) => ({
        startDate: iso(o.startDate)!,
        endDate: iso(o.expectedEndDate)!,
        pct: o.allocationPct,
        label: `${o.project.name} / ${o.panel.name} (${o.allocationPct}%)`,
      })),
    );
    if (peak + a.allocationPct > general.maxAllocationPct)
      throw new ConflictException(
        `${developer.fullName} would be ${peak + a.allocationPct}% allocated on ${date}. ` +
          `Remaining: ${Math.max(0, general.maxAllocationPct - peak)}%. Already booked: ${labels.join(', ')}`,
      );

    if (a.assignedHours) {
      const holidays = await tx.projectHoliday.findMany({ where: { OR: [{ projectId: null }, { projectId }] } });
      const calendar = makeCalendar(
        calculation.weekendDays,
        holidays.map((h) => iso(h.date)!),
      );
      const capacity =
        (calendar.workingDaysBetween(a.startDate, a.expectedEndDate) *
          Number(developer.workingHoursPerDay) *
          a.allocationPct) /
        100;
      if (a.assignedHours > capacity)
        throw new ConflictException(
          `${a.assignedHours}h does not fit: ${developer.fullName} has ${capacity}h between ` +
            `${a.startDate} and ${a.expectedEndDate} at ${a.allocationPct}%`,
        );
    }
  }
}

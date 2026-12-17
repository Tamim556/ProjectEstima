import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma, ProjectStatus } from '@prisma/client';
import { AuthUser, projectScope } from '../common/auth';
import { activeOnly, day, iso, paginate } from '../common/dto';
import { Paged } from '../common/http';
import { findProject, redact } from '../common/project-access';
import { EstimationService } from '../estimation/estimation.service';
import { PrismaService } from '../prisma/prisma.module';
import { CreateProjectDto, ProjectQuery, UpdateProjectDto } from './dto';

const include = {
  manager: { select: { id: true, name: true } },
  assignments: {
    select: { developer: { select: { id: true, fullName: true } } },
  },
  _count: { select: { panels: true } },
} satisfies Prisma.ProjectInclude;

type Row = Prisma.ProjectGetPayload<{ include: typeof include }>;

const TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  DRAFT: ['CANCELLED'],
  ESTIMATED: ['DRAFT', 'SENT', 'REJECTED', 'CANCELLED'],
  SENT: ['ESTIMATED', 'REJECTED', 'CANCELLED'],
  REJECTED: ['ESTIMATED', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  IN_PROGRESS: ['ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ON_HOLD: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['IN_PROGRESS'],
  CANCELLED: ['DRAFT'],
};
const MONEY = ['clientBudget', 'estimatedBudget', 'actualBudget', 'exchangeRate', 'contingencyPct', 'profitPct'];

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private estimation: EstimationService,
  ) {}

  async list(user: AuthUser, q: ProjectQuery) {
    const where: Prisma.ProjectWhereInput = {
      deletedAt: null,
      isActive: activeOnly(q),
      status: q.status,
      ...(q.type && { types: { has: q.type } }),
      ...projectScope(user),
      ...(q.search && {
        OR: ['name', 'code', 'clientName'].map((f) => ({
          [f]: { contains: q.search, mode: 'insensitive' },
        })),
      }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
        ...paginate(q),
      }),
      this.prisma.project.count({ where }),
    ]);
    return new Paged(
      rows.map((r) => this.view(user, r)),
      total,
      q.page,
      q.pageSize,
    );
  }

  async get(user: AuthUser, id: string) {
    await findProject(this.prisma, user, id);
    return this.view(user, await this.prisma.project.findUniqueOrThrow({ where: { id }, include }));
  }

  /** Next free quotation number of the year, such as Q-2026-0007. */
  private async nextQuotationNumber() {
    const prefix = `Q-${new Date().getFullYear()}-`;
    const last = await this.prisma.project.findFirst({
      where: { quotationNumber: { startsWith: prefix } },
      orderBy: { quotationNumber: 'desc' },
      select: { quotationNumber: true },
    });
    const next = last?.quotationNumber ? Number(last.quotationNumber.slice(prefix.length)) + 1 : 1;
    return `${prefix}${String(next).padStart(4, '0')}`;
  }

  async create(user: AuthUser, dto: CreateProjectDto) {
    const { requestedDeadline, quotationValidUntil, ...rest } = dto;
    const row = await this.prisma.project.create({
      data: {
        ...rest,
        code: dto.code.toUpperCase(),
        startDate: day(dto.startDate)!,
        requestedDeadline: day(requestedDeadline),
        quotationValidUntil: day(quotationValidUntil),
        quotationNumber: await this.nextQuotationNumber(),
      },
    });
    return this.get(user, row.id);
  }

  async update(user: AuthUser, id: string, dto: UpdateProjectDto) {
    const project = await findProject(this.prisma, user, id);
    const { startDate, actualCompletionDate, requestedDeadline, quotationValidUntil, status, ...data } = dto;
    if (status && status !== project.status && !TRANSITIONS[project.status].includes(status))
      throw new ConflictException(
        `Cannot move from ${project.status} to ${status}. Approval happens by approving an estimate.`,
      );
    const adjusting = dto.priceAdjustmentMode !== undefined || dto.priceAdjustmentValue !== undefined;
    if (adjusting) {
      if (!['DRAFT', 'ESTIMATED', 'SENT', 'REJECTED'].includes(project.status))
        throw new ConflictException('The price can only be adjusted while the quotation is open');
      const mode = dto.priceAdjustmentMode === undefined ? project.priceAdjustmentMode : dto.priceAdjustmentMode;
      const value = dto.priceAdjustmentValue === undefined ? project.priceAdjustmentValue : dto.priceAdjustmentValue;
      if (mode === 'PERCENT' && value !== null && Number(value) < -100) throw new BadRequestException('A discount cannot be more than 100%');
    }
    const completing = status === 'COMPLETED' && project.status !== 'COMPLETED';
    const reopening = project.status === 'COMPLETED' && status === 'IN_PROGRESS';
    await this.prisma.project.update({
      where: { id },
      data: {
        ...data,
        code: dto.code?.toUpperCase(),
        status,
        requestedDeadline: day(requestedDeadline),
        quotationValidUntil: day(quotationValidUntil),
        startDate: day(startDate) ?? undefined,
        actualCompletionDate: completing
          ? day(actualCompletionDate ?? new Date().toISOString().slice(0, 10))
          : reopening
            ? null
            : day(actualCompletionDate),
      },
    });
    if (completing)
      await this.prisma.developerAssignment.updateMany({
        where: { projectId: id, status: { in: ['PLANNED', 'ACTIVE'] } },
        data: { status: 'COMPLETED' },
      });
    await this.estimation.refresh(id);
    return this.get(user, id);
  }

  async remove(user: AuthUser, id: string) {
    const project = await findProject(this.prisma, user, id);
    await this.prisma.project.update({
      where: { id },
      // Release the unique code while keeping history.
      data: {
        deletedAt: new Date(),
        code: `${project.code}~${id.slice(0, 8)}`,
      },
    });
    return { id };
  }

  activity(projectId: string) {
    return this.prisma.projectActivityLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        action: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    });
  }

  private view(user: AuthUser, row: Row) {
    const { assignments, deletedAt: _deleted, ...rest } = row;
    const developers = [...new Map(assignments.map((a) => [a.developer.id, a.developer.fullName])).values()];
    return redact(
      user,
      {
        ...rest,
        startDate: iso(row.startDate),
        estimatedDeadline: iso(row.estimatedDeadline),
        requestedDeadline: iso(row.requestedDeadline),
        quotationValidUntil: iso(row.quotationValidUntil),
        actualCompletionDate: iso(row.actualCompletionDate),
        developers,
      },
      MONEY,
    );
  }
}

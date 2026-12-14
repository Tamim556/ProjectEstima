import { ConflictException, Injectable } from '@nestjs/common';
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
  assignments: { select: { developer: { select: { id: true, fullName: true } } } },
  _count: { select: { panels: true } },
} satisfies Prisma.ProjectInclude;

type Row = Prisma.ProjectGetPayload<{ include: typeof include }>;

const TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  DRAFT: ['CANCELLED'],
  ESTIMATED: ['DRAFT', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  IN_PROGRESS: ['ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ON_HOLD: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['IN_PROGRESS'],
  CANCELLED: ['DRAFT'],
};
const MONEY = ['estimatedBudget', 'actualBudget', 'exchangeRate', 'contingencyPct', 'profitPct'];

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
      type: q.type,
      ...projectScope(user),
      ...(q.search && {
        OR: ['name', 'code', 'clientName'].map((f) => ({ [f]: { contains: q.search, mode: 'insensitive' } })),
      }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({ where, include, orderBy: { createdAt: 'desc' }, ...paginate(q) }),
      this.prisma.project.count({ where }),
    ]);
    return new Paged(rows.map((r) => this.view(user, r)), total, q.page, q.pageSize);
  }

  async get(user: AuthUser, id: string) {
    await findProject(this.prisma, user, id);
    return this.view(user, await this.prisma.project.findUniqueOrThrow({ where: { id }, include }));
  }

  async create(user: AuthUser, dto: CreateProjectDto) {
    const row = await this.prisma.project.create({
      data: { ...dto, code: dto.code.toUpperCase(), startDate: day(dto.startDate)! },
    });
    return this.get(user, row.id);
  }

  async update(user: AuthUser, id: string, dto: UpdateProjectDto) {
    const project = await findProject(this.prisma, user, id);
    const { startDate, actualCompletionDate, status, ...data } = dto;
    if (status && status !== project.status && !TRANSITIONS[project.status].includes(status))
      throw new ConflictException(
        `Cannot move from ${project.status} to ${status}. Approval happens by approving an estimate.`,
      );
    const completing = status === 'COMPLETED' && project.status !== 'COMPLETED';
    const reopening = project.status === 'COMPLETED' && status === 'IN_PROGRESS';
    await this.prisma.project.update({
      where: { id },
      data: {
        ...data,
        code: dto.code?.toUpperCase(),
        status,
        startDate: day(startDate) ?? undefined,
        actualCompletionDate: completing
          ? day(actualCompletionDate ?? new Date().toISOString().slice(0, 10))
          : reopening
            ? null
            : day(actualCompletionDate),
      },
    });
    if (completing) await this.prisma.developerAssignment.updateMany({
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
      data: { deletedAt: new Date(), code: `${project.code}~${id.slice(0, 8)}` },
    });
    return { id };
  }

  activity(projectId: string) {
    return this.prisma.projectActivityLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, action: true, createdAt: true, user: { select: { name: true } } },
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
        actualCompletionDate: iso(row.actualCompletionDate),
        developers,
      },
      MONEY,
    );
  }
}

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProjectStatus } from '@prisma/client';
import { isDeepStrictEqual } from 'util';
import { AuthUser, projectScope } from '../common/auth';
import { PageQuery, activeOnly, day, iso, paginate } from '../common/dto';
import { Paged } from '../common/http';
import { findEditableProject, findProject } from '../common/project-access';
import { PrismaService } from '../prisma/prisma.module';
import { runEstimate } from './engine';
import { Snapshot, SnapshotService } from './snapshot.service';
import { ENGINE_VERSION, EstimateResult } from './types';

export const toJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

/** Statuses where the quotation can still change. */
const QUOTING: ProjectStatus[] = ['DRAFT', 'ESTIMATED', 'SENT', 'REJECTED'];

const summary = {
  id: true,
  projectId: true,
  version: true,
  label: true,
  status: true,
  quotation: true,
  internalCost: true,
  totalHours: true,
  completionDate: true,
  createdByName: true,
  approvedByName: true,
  approvedAt: true,
  createdAt: true,
  project: { select: { name: true, code: true, currency: true, clientName: true } },
} satisfies Prisma.ProjectEstimateSelect;

@Injectable()
export class EstimationService {
  constructor(
    private prisma: PrismaService,
    private snapshots: SnapshotService,
  ) {}

  compute(snapshot: Snapshot): EstimateResult {
    try {
      return runEstimate(snapshot.engine);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async preview(user: AuthUser, projectId: string, startDate?: string) {
    await findProject(this.prisma, user, projectId);
    const snapshot = await this.snapshots.build(projectId);
    if (startDate) snapshot.engine.project.startDate = startDate;
    return this.compute(snapshot);
  }

  /**
   * Recalculates after a change. Draft and estimated projects show the new figures;
   * approved projects keep their approved baseline and only get a forecast.
   */
  async refresh(projectId: string) {
    const project = await this.prisma.project.findUniqueOrThrow({ where: { id: projectId } });
    const { cost, schedule } = this.compute(await this.snapshots.build(projectId));
    if (QUOTING.includes(project.status)) {
      await this.prisma.project.update({
        where: { id: projectId },
        data: { estimatedBudget: cost.quotation, estimatedDeadline: day(schedule.completionDate) },
      });
    }
    return { quotation: cost.quotation, completionDate: schedule.completionDate, currency: cost.currency };
  }

  async create(user: AuthUser, projectId: string, label?: string) {
    await findEditableProject(this.prisma, user, projectId);
    const snapshot = await this.snapshots.build(projectId);
    if (!snapshot.engine.panels.length) throw new BadRequestException('Add at least one panel before estimating');
    const saved = await this.save(user, projectId, snapshot, this.compute(snapshot), label);
    await this.prisma.project.updateMany({
      where: { id: projectId, status: { in: ['DRAFT', 'REJECTED', 'SENT'] } },
      data: { status: 'ESTIMATED' },
    });
    await this.refresh(projectId);
    return saved;
  }

  async save(user: AuthUser, projectId: string, snapshot: Snapshot, result: EstimateResult, label?: string) {
    return this.prisma.$transaction(async (tx) => {
      const last = await tx.projectEstimate.aggregate({ where: { projectId }, _max: { version: true } });
      return tx.projectEstimate.create({
        data: {
          projectId,
          version: (last._max.version ?? 0) + 1,
          label,
          engineVersion: ENGINE_VERSION,
          inputSnapshot: toJson(snapshot),
          result: toJson(result),
          quotation: result.cost.quotation,
          internalCost: result.cost.baseProjectCost,
          totalHours: result.cost.totalHours,
          completionDate: day(result.schedule.completionDate),
          createdById: user.id,
          createdByName: user.name,
        },
        select: summary,
      });
    });
  }

  async approve(user: AuthUser, id: string) {
    const estimate = await this.load(user, id);
    await findEditableProject(this.prisma, user, estimate.projectId);
    if (!estimate.completionDate) throw new ConflictException('An unschedulable estimate cannot be approved');
    await this.prisma.$transaction([
      this.prisma.projectEstimate.updateMany({
        where: { projectId: estimate.projectId, status: 'APPROVED', id: { not: id } },
        data: { status: 'SUPERSEDED' },
      }),
      this.prisma.projectEstimate.update({
        where: { id },
        data: { status: 'APPROVED', approvedByName: user.name, approvedAt: new Date() },
      }),
      this.prisma.project.update({
        where: { id: estimate.projectId },
        data: { estimatedBudget: estimate.quotation, estimatedDeadline: estimate.completionDate },
      }),
      this.prisma.project.updateMany({
        where: { id: estimate.projectId, status: { in: QUOTING } },
        data: { status: 'APPROVED' },
      }),
    ]);
    return this.get(user, id);
  }

  async list(user: AuthUser, q: PageQuery, projectId?: string) {
    const where: Prisma.ProjectEstimateWhereInput = {
      projectId,
      project: {
        deletedAt: null,
        // A single project's history is always complete.
        isActive: projectId ? undefined : activeOnly(q),
        ...projectScope(user),
        ...(q.search && {
          OR: [
            { name: { contains: q.search, mode: 'insensitive' } },
            { code: { contains: q.search, mode: 'insensitive' } },
          ],
        }),
      },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.projectEstimate.findMany({
        where,
        select: summary,
        orderBy: [{ createdAt: 'desc' }],
        ...paginate(q),
      }),
      this.prisma.projectEstimate.count({ where }),
    ]);
    return new Paged(
      items.map((i) => ({ ...i, completionDate: iso(i.completionDate) })),
      total,
      q.page,
      q.pageSize,
    );
  }

  async load(user: AuthUser, id: string) {
    const row = await this.prisma.projectEstimate.findFirst({
      where: { id, project: { deletedAt: null, ...projectScope(user) } },
    });
    if (!row) throw new NotFoundException('Estimate not found');
    return row;
  }

  async get(user: AuthUser, id: string) {
    const { inputSnapshot, ...row } = await this.load(user, id);
    return { ...row, completionDate: iso(row.completionDate) };
  }

  /** Replays the stored inputs to show the saved numbers are reproducible. */
  async verify(user: AuthUser, id: string) {
    const row = await this.load(user, id);
    const replay = this.compute(row.inputSnapshot as unknown as Snapshot);
    return {
      engineVersion: row.engineVersion,
      currentEngineVersion: ENGINE_VERSION,
      reproduced: isDeepStrictEqual(toJson(replay), row.result),
      quotation: replay.cost.quotation,
      completionDate: replay.schedule.completionDate,
    };
  }
}

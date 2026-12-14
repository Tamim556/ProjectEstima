import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { peakAllocation } from '../assignments/capacity';
import { AssignmentInput, AssignmentsService } from '../assignments/assignments.service';
import { AuthUser } from '../common/auth';
import { day } from '../common/dto';
import { findEditableProject, findProject } from '../common/project-access';
import { EstimationService, toJson } from '../estimation/estimation.service';
import { Snapshot, SnapshotService } from '../estimation/snapshot.service';
import { EstimateResult } from '../estimation/types';
import { round } from '../estimation/money';
import { PrismaService } from '../prisma/prisma.module';
import { CreateScenarioDto } from './dto';
import { TeamMember, applyTeam } from './team';

@Injectable()
export class ScenariosService {
  constructor(
    private prisma: PrismaService,
    private snapshots: SnapshotService,
    private estimation: EstimationService,
    private assignments: AssignmentsService,
  ) {}

  async list(user: AuthUser, projectId: string) {
    await findProject(this.prisma, user, projectId);
    const rows = await this.prisma.estimationScenario.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } });
    return rows.map((r) => this.view(r));
  }

  async create(user: AuthUser, projectId: string, dto: CreateScenarioDto) {
    await findEditableProject(this.prisma, user, projectId);
    const data = await this.calculate(projectId, dto);
    return this.view(await this.prisma.estimationScenario.create({ data: { projectId, ...data } }));
  }

  /** Renames and recalculates. An estimate already approved from it is a separate copy and stays as it was. */
  async update(user: AuthUser, projectId: string, id: string, dto: CreateScenarioDto) {
    await findEditableProject(this.prisma, user, projectId);
    if (!(await this.prisma.estimationScenario.findFirst({ where: { id, projectId } })))
      throw new NotFoundException('Scenario not found');
    const data = await this.calculate(projectId, dto);
    return this.view(await this.prisma.estimationScenario.update({ where: { id }, data: { ...data, isSelected: false } }));
  }

  private async calculate(projectId: string, dto: CreateScenarioDto) {
    let snapshot: Snapshot;
    let team: TeamMember[];
    if (dto.team) {
      const ids = [...new Set(dto.team.map((m) => m.developerId))];
      const found = await this.prisma.developer.count({ where: { id: { in: ids }, deletedAt: null, isActive: true } });
      if (found !== ids.length) throw new BadRequestException('Team contains an unknown or inactive developer');
      snapshot = await this.snapshots.build(projectId, ids);
      team = dto.team.map((m) => ({ developerId: m.developerId, role: m.role, allocationPct: m.allocationPct }));
      snapshot.engine = applyTeam(snapshot.engine, team);
    } else {
      snapshot = await this.snapshots.build(projectId);
      if (!snapshot.engine.assignments.length) throw new BadRequestException('The project has no assignments yet');
      team = snapshot.engine.assignments.map((a) => ({
        developerId: a.developerId,
        role: a.role,
        allocationPct: a.allocationPct,
      }));
    }
    if (!snapshot.engine.panels.length) throw new BadRequestException('Add at least one panel first');
    const result = this.estimation.compute(snapshot);
    return { name: dto.name, team: toJson(team), inputSnapshot: toJson(snapshot), result: toJson(result) };
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await findProject(this.prisma, user, projectId);
    const deleted = await this.prisma.estimationScenario.deleteMany({ where: { id, projectId } });
    if (!deleted.count) throw new NotFoundException('Scenario not found');
    return { id };
  }

  /** Converts a scenario into the approved estimate, optionally adopting its team. */
  async approve(user: AuthUser, projectId: string, id: string, adopt: boolean) {
    await findEditableProject(this.prisma, user, projectId);
    const scenario = await this.prisma.estimationScenario.findFirst({ where: { id, projectId } });
    if (!scenario) throw new NotFoundException('Scenario not found');
    const snapshot = scenario.inputSnapshot as unknown as Snapshot;
    const result = scenario.result as unknown as EstimateResult;
    if (!result.schedule.schedulable) throw new BadRequestException('This scenario cannot be scheduled');
    if (adopt) await this.adopt(projectId, snapshot, result);
    const estimate = await this.estimation.save(user, projectId, snapshot, result, `Scenario: ${scenario.name}`);
    await this.prisma.$transaction([
      this.prisma.estimationScenario.updateMany({ where: { projectId }, data: { isSelected: false } }),
      this.prisma.estimationScenario.update({ where: { id }, data: { isSelected: true } }),
    ]);
    return this.estimation.approve(user, estimate.id);
  }

  private async adopt(projectId: string, snapshot: Snapshot, result: EstimateResult) {
    const rows = snapshot.engine.assignments.flatMap((a) => {
      const work = result.schedule.items.filter((i) => i.assignmentId === a.id && i.start && i.end);
      if (!work.length) return [];
      return [
        {
          panelId: a.panelId,
          developerId: a.developerId,
          role: a.role,
          assignedHours: round(work.reduce((t, i) => t + i.hours, 0)),
          allocationPct: a.allocationPct,
          startDate: work.map((i) => i.start!).sort()[0],
          expectedEndDate: work.map((i) => i.end!).sort().pop()!,
        } satisfies AssignmentInput,
      ];
    });

    // Where one developer's windows overlap, split their allocation by hours so capacity rules hold.
    for (const developerId of new Set(rows.map((r) => r.developerId))) {
      const own = rows.filter((r) => r.developerId === developerId);
      const limit = Math.max(...own.map((r) => r.allocationPct));
      const windows = own.map((r) => ({ startDate: r.startDate, endDate: r.expectedEndDate, pct: r.allocationPct }));
      const first = own.map((r) => r.startDate).sort()[0];
      const last = own.map((r) => r.expectedEndDate).sort().pop()!;
      if (peakAllocation(first, last, windows).peak <= limit) continue;
      const hours = own.reduce((t, r) => t + r.assignedHours, 0);
      for (const r of own) r.allocationPct = Math.max(1, Math.floor((limit * r.assignedHours) / hours));
    }

    const apiDevelopers = snapshot.engine.apis.map((a) => ({ id: a.id, developerId: a.developerId }));
    await this.assignments.serializable(async (tx) => {
      await tx.developerAssignment.deleteMany({ where: { projectId } });
      for (const row of rows) {
        // Splitting allocation can make hours exceed one window, so the date check is by allocation only.
        await this.assignments.validate(tx, projectId, { ...row, assignedHours: null });
        await tx.developerAssignment.create({
          data: {
            ...row,
            projectId,
            startDate: day(row.startDate)!,
            expectedEndDate: day(row.expectedEndDate)!,
          },
        });
      }
      for (const api of apiDevelopers)
        await tx.projectAPIIntegration.updateMany({
          where: { id: api.id, projectId },
          data: { developerId: api.developerId },
        });
    });
  }

  private view(row: { id: string; name: string; isSelected: boolean; createdAt: Date; team: unknown; result: unknown }) {
    const { cost, schedule, warnings } = row.result as EstimateResult;
    return {
      id: row.id,
      name: row.name,
      isSelected: row.isSelected,
      createdAt: row.createdAt,
      team: row.team,
      currency: cost.currency,
      quotation: cost.quotation,
      internalCost: cost.baseProjectCost,
      developmentCost: cost.baseDevelopmentCost,
      totalHours: cost.totalHours,
      developerCount: new Set(schedule.items.map((i) => i.developerId).filter(Boolean)).size,
      completionDate: schedule.completionDate,
      workingDays: schedule.totalWorkingDays,
      workload: schedule.developers.map((d) => ({ name: d.name, hours: d.hours, utilizationPct: d.utilizationPct })),
      warnings,
    };
  }
}

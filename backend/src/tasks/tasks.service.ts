import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { findEditableProject, findProject } from '../common/project-access';
import { EstimationService } from '../estimation/estimation.service';
import { PrismaService } from '../prisma/prisma.module';
import { CreateDependencyDto } from './dto';

@Injectable()
export class TasksService {
  constructor(
    private prisma: PrismaService,
    private estimation: EstimationService,
  ) {}

  async list(user: AuthUser, projectId: string) {
    await findProject(this.prisma, user, projectId);
    const tasks = await this.prisma.panelTask.findMany({
      where: { panel: { projectId } },
      include: { panel: { select: { name: true } } },
      orderBy: [{ panel: { sortOrder: 'asc' } }, { panel: { createdAt: 'asc' } }, { discipline: 'asc' }],
    });
    const dependencies = await this.prisma.taskDependency.findMany({
      where: { successor: { panel: { projectId } } },
      select: { id: true, predecessorId: true, successorId: true, lagDays: true },
    });
    return {
      tasks: tasks.map((t) => ({ id: t.id, discipline: t.discipline, name: `${t.panel.name} - ${t.name}` })),
      dependencies,
    };
  }

  async add(user: AuthUser, projectId: string, dto: CreateDependencyDto) {
    await findEditableProject(this.prisma, user, projectId);
    await this.assertOwnTasks(projectId, dto);
    const row = await this.prisma.taskDependency.create({ data: dto });
    try {
      // The scheduler rejects cycles, including cycles formed with the built-in phase order.
      await this.estimation.refresh(projectId);
    } catch (e) {
      await this.prisma.taskDependency.delete({ where: { id: row.id } });
      throw e;
    }
    return row;
  }

  async update(user: AuthUser, projectId: string, id: string, dto: CreateDependencyDto) {
    await findEditableProject(this.prisma, user, projectId);
    const current = await this.prisma.taskDependency.findFirst({ where: { id, successor: { panel: { projectId } } } });
    if (!current) throw new NotFoundException('Dependency not found');
    await this.assertOwnTasks(projectId, dto);
    const row = await this.prisma.taskDependency.update({ where: { id }, data: dto });
    try {
      await this.estimation.refresh(projectId);
    } catch (e) {
      const { predecessorId, successorId, lagDays } = current;
      await this.prisma.taskDependency.update({ where: { id }, data: { predecessorId, successorId, lagDays } });
      throw e;
    }
    return row;
  }

  private async assertOwnTasks(projectId: string, dto: CreateDependencyDto) {
    const count = await this.prisma.panelTask.count({
      where: { id: { in: [dto.predecessorId, dto.successorId] }, panel: { projectId } },
    });
    if (count !== 2) throw new BadRequestException('Choose two different tasks of this project');
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await findEditableProject(this.prisma, user, projectId);
    const deleted = await this.prisma.taskDependency.deleteMany({ where: { id, successor: { panel: { projectId } } } });
    if (!deleted.count) throw new NotFoundException('Dependency not found');
    await this.estimation.refresh(projectId);
    return { id };
  }
}

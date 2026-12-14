import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { findEditableProject, findProject } from '../common/project-access';
import { EstimationService } from '../estimation/estimation.service';
import { PrismaService } from '../prisma/prisma.module';
import { SettingsService } from '../settings/settings.service';
import { panelHours } from '../estimation/work-plan';
import { EngineInput, EnginePanel } from '../estimation/types';
import { CreatePanelDto, UpdatePanelDto } from './dto';

const TASKS = [
  { discipline: 'FRONTEND', name: 'Frontend' },
  { discipline: 'BACKEND', name: 'Backend' },
  { discipline: 'QA', name: 'QA' },
  { discipline: 'DEPLOYMENT', name: 'Deployment' },
] as const;

@Injectable()
export class PanelsService {
  constructor(
    private prisma: PrismaService,
    private estimation: EstimationService,
    private settings: SettingsService,
  ) {}

  async list(user: AuthUser, projectId: string) {
    await findProject(this.prisma, user, projectId);
    const panels = await this.prisma.projectPanel.findMany({
      where: { projectId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const settings = (await this.settings.all()).calculation;
    const num = (v: unknown) => (v === null ? null : Number(v));
    return panels.map((p) => {
      const engine = {
        ...p,
        frontendHours: num(p.frontendHours),
        backendHours: num(p.backendHours),
        qaHours: num(p.qaHours),
        deploymentHours: num(p.deploymentHours),
      } as EnginePanel;
      return { ...p, effectiveHours: panelHours(engine, { settings } as EngineInput) };
    });
  }

  async create(user: AuthUser, projectId: string, dto: CreatePanelDto) {
    await findEditableProject(this.prisma, user, projectId);
    const panel = await this.prisma.projectPanel.create({
      data: { ...dto, projectId, tasks: { create: TASKS.map((t) => ({ ...t })) } },
    });
    await this.estimation.refresh(projectId);
    return panel;
  }

  async update(user: AuthUser, projectId: string, id: string, dto: UpdatePanelDto) {
    await this.find(user, projectId, id);
    const panel = await this.prisma.projectPanel.update({ where: { id }, data: dto });
    await this.estimation.refresh(projectId);
    return panel;
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await this.find(user, projectId, id);
    await this.prisma.projectPanel.delete({ where: { id } });
    await this.estimation.refresh(projectId);
    return { id };
  }

  private async find(user: AuthUser, projectId: string, id: string) {
    await findEditableProject(this.prisma, user, projectId);
    const panel = await this.prisma.projectPanel.findFirst({ where: { id, projectId } });
    if (!panel) throw new NotFoundException('Panel not found');
    return panel;
  }
}

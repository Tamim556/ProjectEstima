import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/auth';
import { PageQuery, activeOnly, paginate } from '../common/dto';
import { Paged } from '../common/http';
import { findEditableProject, findProject, redact } from '../common/project-access';
import { EstimationService } from '../estimation/estimation.service';
import { PrismaService } from '../prisma/prisma.module';
import { AddIntegrationDto, CreateApiDto, UpdateApiDto, UpdateIntegrationDto } from './dto';

const MONEY = ['setupCost', 'monthlyCost', 'annualCost'];

@Injectable()
export class ThirdPartyApisService {
  constructor(
    private prisma: PrismaService,
    private estimation: EstimationService,
  ) {}

  async catalog(q: PageQuery) {
    const where: Prisma.ThirdPartyAPIWhereInput = {
      deletedAt: null,
      isActive: activeOnly(q),
      ...(q.search && {
        OR: ['name', 'provider', 'category'].map((f) => ({ [f]: { contains: q.search, mode: 'insensitive' } })),
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.thirdPartyAPI.findMany({ where, orderBy: { name: 'asc' }, ...paginate(q) }),
      this.prisma.thirdPartyAPI.count({ where }),
    ]);
    return new Paged(items, total, q.page, q.pageSize);
  }

  createApi(dto: CreateApiDto) {
    return this.prisma.thirdPartyAPI.create({ data: dto });
  }

  updateApi(id: string, dto: UpdateApiDto) {
    return this.prisma.thirdPartyAPI.update({ where: { id, deletedAt: null }, data: dto });
  }

  /** Soft delete: existing project integrations keep their copied figures. */
  async removeApi(id: string) {
    const api = await this.prisma.thirdPartyAPI.findUniqueOrThrow({ where: { id } });
    await this.prisma.thirdPartyAPI.update({
      where: { id },
      data: { deletedAt: new Date(), name: `${api.name}~${id.slice(0, 8)}` },
    });
    return { id };
  }

  async list(user: AuthUser, projectId: string) {
    await findProject(this.prisma, user, projectId);
    const rows = await this.prisma.projectAPIIntegration.findMany({
      where: { projectId },
      include: {
        api: true,
        panel: { select: { name: true } },
        developer: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(({ api, panel, developer, ...r }) =>
      redact(
        user,
        {
          ...r,
          name: api.name,
          provider: api.provider,
          category: api.category,
          complexity: api.complexity,
          panelName: panel?.name ?? null,
          developerName: developer?.fullName ?? null,
        },
        MONEY,
      ),
    );
  }

  async add(user: AuthUser, projectId: string, dto: AddIntegrationDto) {
    await findEditableProject(this.prisma, user, projectId);
    await this.checkLinks(projectId, dto);
    const api = await this.prisma.thirdPartyAPI.findFirst({ where: { id: dto.apiId, deletedAt: null, isActive: true } });
    if (!api) throw new BadRequestException('API is inactive or not in the catalog');
    const row = await this.prisma.projectAPIIntegration.create({
      data: {
        projectId,
        apiId: api.id,
        panelId: dto.panelId,
        developerId: dto.developerId,
        notes: dto.notes,
        hours: dto.hours ?? api.estimatedHours,
        setupCost: dto.setupCost ?? api.setupCost,
        monthlyCost: dto.monthlyCost ?? api.monthlyCost,
        annualCost: dto.annualCost ?? api.annualCost,
      },
    });
    await this.estimation.refresh(projectId);
    return { id: row.id };
  }

  async update(user: AuthUser, projectId: string, id: string, dto: UpdateIntegrationDto) {
    await findEditableProject(this.prisma, user, projectId);
    const current = await this.prisma.projectAPIIntegration.findFirst({ where: { id, projectId } });
    await this.checkLinks(projectId, {
      ...dto,
      developerId: dto.developerId === current?.developerId ? undefined : dto.developerId,
    });
    const { apiId: _ignored, ...input } = dto;
    // A blank figure keeps the stored one; panel and developer can be cleared with null.
    const data = Object.fromEntries(
      Object.entries(input).filter(([k, v]) => v !== null || k === 'panelId' || k === 'developerId'),
    );
    const updated = await this.prisma.projectAPIIntegration.updateMany({ where: { id, projectId }, data });
    if (!updated.count) throw new NotFoundException('Integration not found');
    await this.estimation.refresh(projectId);
    return { id };
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await findEditableProject(this.prisma, user, projectId);
    const deleted = await this.prisma.projectAPIIntegration.deleteMany({ where: { id, projectId } });
    if (!deleted.count) throw new NotFoundException('Integration not found');
    await this.estimation.refresh(projectId);
    return { id };
  }

  private async checkLinks(projectId: string, dto: UpdateIntegrationDto) {
    if (dto.panelId && !(await this.prisma.projectPanel.findFirst({ where: { id: dto.panelId, projectId } })))
      throw new BadRequestException('Panel does not belong to this project');
    if (dto.developerId && !(await this.prisma.developer.findFirst({ where: { id: dto.developerId, deletedAt: null, isActive: true } })))
      throw new BadRequestException('Developer is inactive or not found');
  }
}

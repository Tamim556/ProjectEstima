import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { day, iso } from '../common/dto';
import { findEditableProject, findProject, redact } from '../common/project-access';
import { EstimationService } from '../estimation/estimation.service';
import { PrismaService } from '../prisma/prisma.module';
import { CreateExpenseDto, UpdateExpenseDto } from './dto';

@Injectable()
export class ExpensesService {
  constructor(
    private prisma: PrismaService,
    private estimation: EstimationService,
  ) {}

  async list(user: AuthUser, projectId: string) {
    await findProject(this.prisma, user, projectId);
    const rows = await this.prisma.additionalExpense.findMany({
      where: { projectId },
      include: { developer: { select: { fullName: true, hourlyRate: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const preview = user.permissions.includes('estimates:read')
      ? (await this.estimation.preview(user, projectId)).cost.lines
      : [];
    return rows.map(({ developer, ...e }) =>
      redact(
        user,
        {
          ...e,
          startDate: iso(e.startDate),
          expectedDate: iso(e.expectedDate),
          developerName: developer?.fullName ?? null,
          // Computed by the engine so the list matches the quotation.
          totalCost: preview
            .filter((l) => l.sourceId === e.id)
            .reduce((t, l) => t + l.amount, 0),
        },
        ['hourlyRate', 'fixedCost', 'totalCost'],
      ),
    );
  }

  async create(user: AuthUser, projectId: string, dto: CreateExpenseDto) {
    await findEditableProject(this.prisma, user, projectId);
    await this.checkDeveloper(dto.developerId);
    const row = await this.prisma.additionalExpense.create({
      data: { ...dto, projectId, startDate: day(dto.startDate), expectedDate: day(dto.expectedDate) },
    });
    await this.estimation.refresh(projectId);
    return { id: row.id };
  }

  async update(user: AuthUser, projectId: string, id: string, dto: UpdateExpenseDto) {
    await findEditableProject(this.prisma, user, projectId);
    const current = await this.prisma.additionalExpense.findFirst({ where: { id, projectId } });
    if (dto.developerId !== current?.developerId) await this.checkDeveloper(dto.developerId);
    const updated = await this.prisma.additionalExpense.updateMany({
      where: { id, projectId },
      data: { ...dto, startDate: day(dto.startDate), expectedDate: day(dto.expectedDate) },
    });
    if (!updated.count) throw new NotFoundException('Expense not found');
    await this.estimation.refresh(projectId);
    return { id };
  }

  async remove(user: AuthUser, projectId: string, id: string) {
    await findEditableProject(this.prisma, user, projectId);
    const deleted = await this.prisma.additionalExpense.deleteMany({ where: { id, projectId } });
    if (!deleted.count) throw new NotFoundException('Expense not found');
    await this.estimation.refresh(projectId);
    return { id };
  }

  private async checkDeveloper(id?: string | null) {
    if (id && !(await this.prisma.developer.findFirst({ where: { id, deletedAt: null, isActive: true } })))
      throw new BadRequestException('Developer is inactive or not found');
  }
}

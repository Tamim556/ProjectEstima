import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { peakAllocation } from '../assignments/capacity';
import { AuthUser } from '../common/auth';
import { activeOnly, day, iso, paginate } from '../common/dto';
import { Paged } from '../common/http';
import { hourlyRate, round } from '../estimation/money';
import { PrismaService } from '../prisma/prisma.module';
import { SettingsService } from '../settings/settings.service';
import { CreateDeveloperDto, DeveloperQuery, UpdateDeveloperDto } from './dto';

const include = {
  department: true,
  skills: { include: { skill: true } },
  assignments: {
    where: { status: { in: ['PLANNED', 'ACTIVE'] }, project: { deletedAt: null, status: { notIn: ['CANCELLED', 'COMPLETED'] } } },
    include: { project: { select: { id: true, name: true, status: true } }, panel: { select: { name: true } } },
    orderBy: { startDate: 'asc' },
  },
} satisfies Prisma.DeveloperInclude;

type Row = Prisma.DeveloperGetPayload<{ include: typeof include }>;

@Injectable()
export class DevelopersService {
  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
  ) {}

  async list(user: AuthUser, q: DeveloperQuery) {
    const where: Prisma.DeveloperWhereInput = {
      deletedAt: null,
      isActive: activeOnly(q),
      experienceLevel: q.experienceLevel,
      availability: q.availability,
      departmentId: q.departmentId,
      ...(q.search && {
        OR: ['fullName', 'email', 'employeeId', 'designation'].map((f) => ({
          [f]: { contains: q.search, mode: 'insensitive' },
        })),
      }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.developer.findMany({ where, include, orderBy: { fullName: 'asc' }, ...paginate(q) }),
      this.prisma.developer.count({ where }),
    ]);
    return new Paged(rows.map((r) => this.view(user, r)), total, q.page, q.pageSize);
  }

  async get(user: AuthUser, id: string) {
    const row = await this.prisma.developer.findFirst({ where: { id, deletedAt: null }, include });
    if (!row) throw new NotFoundException('Developer not found');
    return this.view(user, row);
  }

  async create(user: AuthUser, dto: CreateDeveloperDto) {
    const { skills, joiningDate, departmentId, ...data } = dto;
    const row = await this.prisma.developer.create({
      data: {
        ...data,
        departmentId,
        email: dto.email.toLowerCase(),
        joiningDate: day(joiningDate)!,
        hourlyRate: hourlyRate(dto.monthlySalary, dto.workingDaysPerMonth, dto.workingHoursPerDay),
        skills: { create: this.skillLinks(skills) },
      },
    });
    return this.get(user, row.id);
  }

  async update(user: AuthUser, id: string, dto: UpdateDeveloperDto) {
    const current = await this.prisma.developer.findFirst({ where: { id, deletedAt: null } });
    if (!current) throw new NotFoundException('Developer not found');
    const { skills, joiningDate, ...data } = dto;
    await this.prisma.developer.update({
      where: { id },
      data: {
        ...data,
        email: dto.email?.toLowerCase(),
        joiningDate: day(joiningDate) ?? undefined,
        hourlyRate: hourlyRate(
          dto.monthlySalary ?? Number(current.monthlySalary),
          dto.workingDaysPerMonth ?? current.workingDaysPerMonth,
          dto.workingHoursPerDay ?? Number(current.workingHoursPerDay),
        ),
        ...(skills && { skills: { deleteMany: {}, create: this.skillLinks(skills) } }),
      },
    });
    return this.get(user, id);
  }

  async remove(id: string) {
    const active = await this.prisma.developerAssignment.count({
      where: {
        developerId: id,
        status: { in: ['PLANNED', 'ACTIVE'] },
        project: { deletedAt: null, status: { notIn: ['CANCELLED', 'COMPLETED'] } },
      },
    });
    if (active) throw new ConflictException(`Developer has ${active} open assignment(s); remove or complete them first`);
    await this.prisma.developer.update({ where: { id }, data: { deletedAt: new Date(), userId: null } });
    return { id };
  }

  /** Current workload and remaining capacity for every developer. */
  async workload(from: string, to: string) {
    const developers = await this.prisma.developer.findMany({
      where: { deletedAt: null, isActive: true },
      include,
      orderBy: { fullName: 'asc' },
    });
    const { general } = await this.settings.all();
    return developers.map((d) => {
      const allocations = d.assignments.map((a) => ({
        startDate: iso(a.startDate)!,
        endDate: iso(a.expectedEndDate)!,
        pct: a.allocationPct,
        label: a.project.name,
      }));
      const { peak } = peakAllocation(from, to, allocations);
      return {
        id: d.id,
        name: d.fullName,
        availability: d.availability,
        allocationPct: peak,
        remainingPct: Math.max(0, general.maxAllocationPct - peak),
        remainingHoursPerDay: round((Number(d.workingHoursPerDay) * Math.max(0, 100 - peak)) / 100),
        projects: new Set(d.assignments.map((a) => a.projectId)).size,
      };
    });
  }

  private skillLinks(skills: string[] = []) {
    return [...new Set(skills.map((s) => s.trim()).filter(Boolean))].map((name) => ({
      skill: { connectOrCreate: { where: { name }, create: { name } } },
    }));
  }

  private view(user: AuthUser, row: Row) {
    const { skills, assignments, monthlySalary, hourlyRate: rate, userId: _userId, deletedAt: _deleted, ...rest } = row;
    const today = new Date().toISOString().slice(0, 10);
    const current = assignments
      .filter((a) => iso(a.startDate)! <= today && iso(a.expectedEndDate)! >= today)
      .reduce((t, a) => t + a.allocationPct, 0);
    return {
      ...rest,
      joiningDate: iso(row.joiningDate),
      skills: skills.map((s) => s.skill.name),
      ...(user.permissions.includes('salary:read') && { monthlySalary, hourlyRate: rate }),
      currentAllocationPct: current,
      availableHoursPerDay: round((Number(row.workingHoursPerDay) * Math.max(0, 100 - current)) / 100),
      assignments: assignments.map((a) => ({
        id: a.id,
        projectId: a.projectId,
        projectName: a.project.name,
        projectStatus: a.project.status,
        panelName: a.panel.name,
        role: a.role,
        allocationPct: a.allocationPct,
        startDate: iso(a.startDate),
        expectedEndDate: iso(a.expectedEndDate),
      })),
    };
  }
}

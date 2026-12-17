import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { activeOnly, paginate, PageQuery } from '../common/dto';
import { Paged } from '../common/http';
import { PrismaService } from '../prisma/prisma.module';
import { CreateClientDto, UpdateClientDto } from './dto';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  async list(q: PageQuery) {
    const where: Prisma.ClientWhereInput = {
      isActive: activeOnly(q),
      ...(q.search && {
        OR: ['name', 'contactPerson', 'email', 'phone'].map((f) => ({ [f]: { contains: q.search, mode: 'insensitive' } })),
      }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.client.findMany({ where, orderBy: { name: 'asc' }, ...paginate(q) }),
      this.prisma.client.count({ where }),
    ]);
    const usage = await this.usage(rows.map((r) => r.name));
    return new Paged(rows.map((r) => ({ ...r, projects: usage.get(r.name) ?? 0 })), total, q.page, q.pageSize);
  }

  /** Active clients for dropdowns. */
  options() {
    return this.prisma.client.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  }

  async create(dto: CreateClientDto) {
    await this.assertFree(dto.name);
    return this.prisma.client.create({ data: dto });
  }

  async update(id: string, dto: UpdateClientDto) {
    const current = await this.find(id);
    if (dto.name !== undefined && dto.name !== current.name) await this.assertFree(dto.name, id);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.client.update({ where: { id }, data: dto });
      // Projects store the client's name, so a rename is carried over to them.
      if (row.name !== current.name) await tx.project.updateMany({ where: { clientName: current.name }, data: { clientName: row.name } });
      return row;
    });
  }

  async remove(id: string) {
    const current = await this.find(id);
    const used = await this.prisma.project.count({ where: { clientName: current.name, deletedAt: null } });
    if (used) throw new ConflictException(`${current.name} has ${used} project(s). Switch it to inactive instead, or change those projects first.`);
    await this.prisma.client.delete({ where: { id } });
    return { id };
  }

  private async find(id: string) {
    const row = await this.prisma.client.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Client not found');
    return row;
  }

  private async assertFree(name: string, exceptId?: string) {
    const same = await this.prisma.client.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId && { NOT: { id: exceptId } }) },
    });
    if (same) throw new ConflictException(`A client named "${same.name}" already exists`);
  }

  private async usage(names: string[]) {
    const groups = await this.prisma.project.groupBy({
      by: ['clientName'],
      where: { clientName: { in: names }, deletedAt: null },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.clientName, g._count._all]));
  }
}

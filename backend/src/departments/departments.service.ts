import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  list() {
    return this.prisma.department.findMany({ orderBy: { name: 'asc' } });
  }
  create(name: string) {
    return this.prisma.department.create({ data: { name } });
  }
  update(id: string, name: string) {
    return this.prisma.department.update({ where: { id }, data: { name } });
  }
  async remove(id: string) {
    await this.prisma.department.delete({ where: { id } });
    return { id };
  }
  skills() {
    return this.prisma.skill.findMany({ orderBy: { name: 'asc' } });
  }
}

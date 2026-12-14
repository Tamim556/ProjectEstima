import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

  list() {
    return this.prisma.permission.findMany({ select: { key: true, description: true }, orderBy: { key: 'asc' } });
  }
}

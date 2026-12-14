import { BadRequestException, Injectable } from '@nestjs/common';
import { RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  async list() {
    const roles = await this.prisma.role.findMany({ include: { permissions: { include: { permission: true } } } });
    return roles.map((r) => ({ name: r.name, permissions: r.permissions.map((p) => p.permission.key) }));
  }

  async setPermissions(name: RoleName, keys: string[]) {
    if (name === 'SUPER_ADMIN') throw new BadRequestException('Super Admin permissions cannot be changed');
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name } });
    const permissions = await this.prisma.permission.findMany({ where: { key: { in: keys } } });
    if (permissions.length !== keys.length) throw new BadRequestException('Unknown permission');
    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
      this.prisma.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
      }),
    ]);
    return { name, permissions: keys };
  }
}

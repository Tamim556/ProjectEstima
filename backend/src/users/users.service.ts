import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RoleName } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthService } from '../auth/auth.service';
import { AuthUser } from '../common/auth';
import { PageQuery, activeOnly, paginate } from '../common/dto';
import { Paged } from '../common/http';
import { PrismaService } from '../prisma/prisma.module';
import { CreateUserDto, UpdateUserDto } from './dto';

const view = {
  id: true,
  email: true,
  name: true,
  isActive: true,
  createdAt: true,
  role: { select: { name: true } },
  developer: { select: { id: true, fullName: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private auth: AuthService,
  ) {}

  async list(q: PageQuery) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      isActive: activeOnly(q),
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { email: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, select: view, orderBy: { name: 'asc' }, ...paginate(q) }),
      this.prisma.user.count({ where }),
    ]);
    return new Paged(items, total, q.page, q.pageSize);
  }

  /** Minimal list for the project manager picker. */
  managers() {
    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        role: { name: { in: ['SUPER_ADMIN', 'ADMIN', 'PROJECT_MANAGER'] } },
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async create(actor: AuthUser, dto: CreateUserDto) {
    this.guardSuperAdmin(actor, dto.role);
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: dto.role } });
    const passwordHash = await argon2.hash(dto.password);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: dto.email.toLowerCase(), name: dto.name, roleId: role.id, passwordHash },
      });
      if (dto.developerId) await tx.developer.update({ where: { id: dto.developerId }, data: { userId: user.id } });
      return tx.user.findUniqueOrThrow({ where: { id: user.id }, select: view });
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto) {
    const target = await this.find(id);
    this.guardSuperAdmin(actor, target.role.name, dto.role);
    if (id === actor.id && (dto.isActive === false || (dto.role && dto.role !== actor.role)))
      throw new BadRequestException('You cannot deactivate yourself or change your own role');
    const data: Prisma.UserUpdateInput = { name: dto.name, email: dto.email?.toLowerCase(), isActive: dto.isActive };
    if (dto.role) data.role = { connect: { name: dto.role } };
    if (dto.password) data.passwordHash = await argon2.hash(dto.password);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data });
      // A user has at most one developer profile, so free the old link before setting a new one.
      if (dto.developerId !== undefined) await tx.developer.updateMany({ where: { userId: id }, data: { userId: null } });
      if (dto.developerId) await tx.developer.update({ where: { id: dto.developerId }, data: { userId: id } });
    });
    if (dto.password || dto.isActive === false) await this.auth.revoke({ userId: id });
    return this.find(id);
  }

  async remove(actor: AuthUser, id: string) {
    if (id === actor.id) throw new BadRequestException('You cannot delete your own account');
    const target = await this.find(id);
    this.guardSuperAdmin(actor, target.role.name);
    await this.prisma.$transaction([
      this.prisma.developer.updateMany({ where: { userId: id }, data: { userId: null } }),
      this.prisma.user.update({
        where: { id },
        // Frees the address for re-registration while keeping history linked.
        data: { deletedAt: new Date(), isActive: false, email: `deleted-${id}-${target.email}` },
      }),
    ]);
    await this.auth.revoke({ userId: id });
    return { id };
  }

  private async find(id: string) {
    const user = await this.prisma.user.findFirst({ where: { id, deletedAt: null }, select: view });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private guardSuperAdmin(actor: AuthUser, ...roles: (RoleName | undefined)[]) {
    if (actor.role !== 'SUPER_ADMIN' && roles.includes('SUPER_ADMIN'))
      throw new ForbiddenException('Only a Super Admin can manage Super Admin accounts');
  }
}

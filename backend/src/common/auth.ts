import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { PermissionKey } from './permissions';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: RoleName;
  permissions: string[];
  developerId: string | null;
}

export const Public = () => SetMetadata('public', true);
export const Permissions = (...keys: PermissionKey[]) => SetMetadata('permissions', keys);
export const CurrentUser = createParamDecorator((_, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);

/** Verifies the access token, then loads the user so deactivation and role changes apply at once. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride('public', [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Authentication required');
    let sub: string;
    try {
      sub = (await this.jwt.verifyAsync(token, { algorithms: ['HS256'] })).sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    const user = await this.prisma.user.findFirst({
      where: { id: sub, isActive: true, deletedAt: null },
      include: { role: { include: { permissions: { include: { permission: true } } } }, developer: true },
    });
    if (!user) throw new UnauthorizedException('Account is not active');
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role.name,
      permissions: user.role.permissions.map((p) => p.permission.key),
      developerId: user.developer?.id ?? null,
    } satisfies AuthUser;
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext) {
    const required = this.reflector.getAllAndOverride<string[]>('permissions', [ctx.getHandler(), ctx.getClass()]);
    if (!required?.length) return true;
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (required.every((p) => user?.permissions.includes(p))) return true;
    throw new ForbiddenException('You do not have permission to perform this action');
  }
}

/** Row-level scope: developers only see projects they are assigned to. */
export function projectScope(user: AuthUser) {
  return user.role === 'DEVELOPER'
    ? { assignments: { some: { developerId: user.developerId ?? '00000000-0000-0000-0000-000000000000' } } }
    : {};
}

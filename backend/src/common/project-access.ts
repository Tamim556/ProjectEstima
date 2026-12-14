import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AuthUser, projectScope } from './auth';

/** Every nested project route goes through this so row-level scoping cannot be skipped. */
export async function findProject(prisma: PrismaClient, user: AuthUser, id: string) {
  const project = await prisma.project.findFirst({ where: { id, deletedAt: null, ...projectScope(user) } });
  if (!project) throw new NotFoundException('Project not found');
  return project;
}

export async function findEditableProject(prisma: PrismaClient, user: AuthUser, id: string) {
  const project = await findProject(prisma, user, id);
  if (project.status === 'COMPLETED' || project.status === 'CANCELLED')
    throw new ConflictException(`A ${project.status.toLowerCase()} project cannot be changed`);
  return project;
}

/** Removes money fields for roles without estimate access. */
export function redact<T extends object>(user: AuthUser, row: T, keys: string[]): T {
  if (user.permissions.includes('estimates:read')) return row;
  return Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k))) as T;
}

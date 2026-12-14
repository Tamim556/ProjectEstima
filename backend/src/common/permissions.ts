import { RoleName } from '@prisma/client';

export const PERMISSIONS = {
  'dashboard:read': 'View the dashboard',
  'projects:read': 'View projects',
  'projects:write': 'Create and edit projects, panels, APIs and expenses',
  'projects:delete': 'Delete projects',
  'assignments:write': 'Assign developers',
  'developers:read': 'View developers',
  'developers:write': 'Manage developers',
  'salary:read': 'View salaries and hourly rates',
  'estimates:read': 'View costs, budgets and quotations',
  'estimates:write': 'Calculate estimates and scenarios',
  'estimates:approve': 'Approve estimates',
  'reports:read': 'Download reports',
  'actuals:write': 'Record actual progress and cost',
  'settings:write': 'Change system settings',
  'users:manage': 'Manage users and roles',
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

const all = Object.keys(PERMISSIONS) as PermissionKey[];

/** Seed defaults; the database is authoritative afterwards (Settings > Roles). */
export const ROLE_PERMISSIONS: Record<RoleName, PermissionKey[]> = {
  SUPER_ADMIN: all,
  ADMIN: all,
  PROJECT_MANAGER: all.filter((p) => !['settings:write', 'users:manage'].includes(p)),
  TEAM_LEAD: ['dashboard:read', 'projects:read', 'projects:write', 'assignments:write', 'developers:read', 'actuals:write'],
  DEVELOPER: ['dashboard:read', 'projects:read'],
  VIEWER: ['dashboard:read', 'projects:read', 'developers:read', 'estimates:read', 'reports:read'],
};

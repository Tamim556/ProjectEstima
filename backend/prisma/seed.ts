/**
 * Idempotent seed. Always: roles, permissions, settings, first Super Admin.
 * With demo data (default, disable with SEED_DEMO=false): sample team, catalog and one project.
 */
import 'dotenv/config';
import { Complexity, DeveloperRole, ExperienceLevel, PrismaClient, RoleName } from '@prisma/client';
import * as argon2 from 'argon2';
import { PERMISSIONS, ROLE_PERMISSIONS } from '../src/common/permissions';
import { EstimationService } from '../src/estimation/estimation.service';
import { hourlyRate } from '../src/estimation/money';
import { SnapshotService } from '../src/estimation/snapshot.service';
import { SettingsService } from '../src/settings/settings.service';
import { DEFAULT_SETTINGS } from '../src/settings/defaults';

const prisma = new PrismaClient();
const day = (d: string) => new Date(`${d}T00:00:00Z`);

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 10) throw new Error('Set SEED_PASSWORD (10+ characters) in .env');

  for (const [key, description] of Object.entries(PERMISSIONS))
    await prisma.permission.upsert({ where: { key }, create: { key, description }, update: { description } });
  const permissions = await prisma.permission.findMany();

  for (const name of Object.values(RoleName)) {
    const existing = await prisma.role.findUnique({ where: { name } });
    // Role grants are only seeded once, so later edits in the UI survive re-seeding.
    if (existing) continue;
    await prisma.role.create({
      data: {
        name,
        permissions: {
          create: permissions
            .filter((p) => (ROLE_PERMISSIONS[name] as string[]).includes(p.key))
            .map((p) => ({ permissionId: p.id })),
        },
      },
    });
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS))
    await prisma.systemSetting.upsert({ where: { key }, create: { key, value: value as never }, update: {} });

  const passwordHash = await argon2.hash(password);
  const user = async (email: string, name: string, role: RoleName) => {
    const r = await prisma.role.findUniqueOrThrow({ where: { name: role } });
    return prisma.user.upsert({ where: { email }, create: { email, name, passwordHash, roleId: r.id }, update: {} });
  };
  await user(process.env.SEED_ADMIN_EMAIL ?? 'admin@projectestima.local', 'System Admin', 'SUPER_ADMIN');

  if (process.env.SEED_DEMO === 'false' || (await prisma.project.count())) return;

  const manager = await user('pm@projectestima.local', 'Priya Manager', 'PROJECT_MANAGER');
  await user('viewer@projectestima.local', 'Victor Viewer', 'VIEWER');
  const developerUser = await user('dev@projectestima.local', 'Alex Frontend', 'DEVELOPER');

  const engineering = await prisma.department.upsert({
    where: { name: 'Engineering' },
    create: { name: 'Engineering' },
    update: {},
  });
  const team: [string, string, string, ExperienceLevel, number, string[], string?][] = [
    ['Alex Frontend', 'EMP-001', 'Frontend Engineer', 'SENIOR', 3520, ['React', 'Next.js'], developerUser.id],
    ['Bina Backend', 'EMP-002', 'Backend Engineer', 'SENIOR', 3872, ['NestJS', 'PostgreSQL']],
    ['Chen Fullstack', 'EMP-003', 'Full Stack Engineer', 'MID', 2640, ['React', 'Node.js']],
    ['Dara Quality', 'EMP-004', 'QA Engineer', 'MID', 1760, ['Playwright']],
  ];
  const developers = [];
  for (const [fullName, employeeId, designation, experienceLevel, salary, skills, userId] of team) {
    developers.push(
      await prisma.developer.create({
        data: {
          fullName,
          employeeId,
          designation,
          experienceLevel,
          userId,
          email: `${fullName.split(' ')[0].toLowerCase()}@projectestima.local`,
          departmentId: engineering.id,
          monthlySalary: salary,
          workingDaysPerMonth: 22,
          workingHoursPerDay: 8,
          hourlyRate: hourlyRate(salary, 22, 8),
          joiningDate: day('2024-01-01'),
          skills: {
            create: skills.map((name) => ({ skill: { connectOrCreate: { where: { name }, create: { name } } } })),
          },
        },
      }),
    );
  }

  const catalog: [string, string, string, Complexity, number, number, number, number][] = [
    ['Payment Gateway', 'Stripe', 'Payment', 'HIGH', 32, 0, 0, 0],
    ['SMS Gateway', 'Twilio', 'Messaging', 'LOW', 10, 20, 30, 0],
    ['Email Service', 'SendGrid', 'Messaging', 'LOW', 8, 0, 20, 0],
    ['Google Maps', 'Google', 'Location', 'MEDIUM', 16, 0, 50, 0],
    ['AI API', 'Anthropic', 'AI', 'HIGH', 40, 0, 100, 0],
    ['Authentication API', 'Auth0', 'Identity', 'MEDIUM', 16, 0, 35, 0],
    ['Shipping API', 'EasyPost', 'Logistics', 'MEDIUM', 24, 50, 25, 0],
    ['External ERP API', 'Vendor', 'ERP', 'VERY_HIGH', 60, 500, 0, 1200],
  ];
  const apis = [];
  for (const [name, provider, category, complexity, estimatedHours, setupCost, monthlyCost, annualCost] of catalog)
    apis.push(
      await prisma.thirdPartyAPI.create({
        data: { name, provider, category, complexity, estimatedHours, setupCost, monthlyCost, annualCost },
      }),
    );

  // Start on the next Monday so the demo schedule is always in the future.
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + ((8 - start.getUTCDay()) % 7 || 7));
  const startDate = start.toISOString().slice(0, 10);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 6);
  const endDate = end.toISOString().slice(0, 10);

  const project = await prisma.project.create({
    data: {
      name: 'HRM System (demo)',
      code: 'HRM-001',
      clientName: 'Sample Client Ltd',
      description: 'Demonstration project: human resource management system.',
      types: ['SAAS_PLATFORM'],
      managerId: manager.id,
      startDate: day(startDate),
      currency: 'USD',
      priority: 'HIGH',
    },
  });
  const tasks = (['FRONTEND', 'BACKEND', 'QA', 'DEPLOYMENT'] as const).map((discipline) => ({
    discipline,
    name: discipline === 'QA' ? 'QA' : discipline[0] + discipline.slice(1).toLowerCase(),
  }));
  const panel = (name: string, sortOrder: number, frontendHours: number, backendHours: number, qaHours: number) =>
    prisma.projectPanel.create({
      data: {
        projectId: project.id,
        name,
        sortOrder,
        frontendHours,
        backendHours,
        qaHours,
        databaseComplexity: 'LOW',
        screens: 12,
        crudModules: 6,
        tasks: { create: tasks },
      },
    });
  const admin = await panel('Admin Panel', 1, 80, 100, 30);
  const employee = await panel('Employee Panel', 2, 60, 70, 20);

  const [alex, bina, chen, dara] = developers;
  const assign = (panelId: string, developerId: string, role: DeveloperRole, allocationPct: number) =>
    prisma.developerAssignment.create({
      data: {
        projectId: project.id,
        panelId,
        developerId,
        role,
        allocationPct,
        startDate: day(startDate),
        expectedEndDate: day(endDate),
      },
    });
  await assign(admin.id, alex.id, 'FRONTEND', 60);
  await assign(admin.id, bina.id, 'BACKEND', 60);
  await assign(employee.id, chen.id, 'FULL_STACK', 100);
  await assign(employee.id, alex.id, 'FRONTEND', 40);
  await assign(admin.id, dara.id, 'QA', 50);
  await assign(employee.id, dara.id, 'QA', 50);

  await prisma.projectAPIIntegration.create({
    data: {
      projectId: project.id,
      apiId: apis[2].id,
      panelId: admin.id,
      developerId: bina.id,
      hours: apis[2].estimatedHours,
      setupCost: apis[2].setupCost,
      monthlyCost: apis[2].monthlyCost,
      annualCost: apis[2].annualCost,
    },
  });
  await prisma.additionalExpense.createMany({
    data: [
      { projectId: project.id, name: 'Database architecture', category: 'DATABASE_ARCHITECTURE', developerId: bina.id, estimatedHours: 16 },
      { projectId: project.id, name: 'Deployment', category: 'DEPLOYMENT', developerId: bina.id, estimatedHours: 8 },
      { projectId: project.id, name: 'Cloud hosting', category: 'HOSTING', fixedCost: 80, recurrence: 'MONTHLY' },
      { projectId: project.id, name: 'Server setup', category: 'SERVER_CONFIGURATION', fixedCost: 150 },
    ],
  });

  // Fills the demo project's budget and deadline with the same calculation the API uses.
  const db = prisma as never;
  await new EstimationService(db, new SnapshotService(db, new SettingsService(db))).refresh(project.id);
}

main()
  .then(() => console.log('Seed complete'))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

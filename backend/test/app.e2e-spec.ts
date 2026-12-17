import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'crypto';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.module';
import { configureApp } from '../src/setup';

const CSRF = ['x-requested-with', 'ProjectEstima'] as const;

describe('ProjectEstima API', () => {
  let app: INestApplication;
  let admin: string;
  let cookie: string;
  const ids: Record<string, string> = {};

  const api = () => request(app.getHttpServer());
  const as = (token: string) => ({
    get: (url: string) => api().get(`/api${url}`).auth(token, { type: 'bearer' }),
    post: (url: string, body: object = {}) => api().post(`/api${url}`).auth(token, { type: 'bearer' }).send(body),
    patch: (url: string, body: object) => api().patch(`/api${url}`).auth(token, { type: 'bearer' }).send(body),
    del: (url: string) => api().delete(`/api${url}`).auth(token, { type: 'bearer' }),
  });
  const login = (email: string, password: string) => api().post('/api/auth/login').send({ email, password });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ bodyParser: false, logger: false });
    configureApp(app);
    await app.init();
  });
  afterAll(() => app.close());

  describe('authentication', () => {
    it('rejects bad credentials and anonymous access', async () => {
      await login('admin@projectestima.local', 'wrong-password').expect(401);
      await api().get('/api/projects').expect(401);
    });

    it('logs in with an httpOnly refresh cookie', async () => {
      const res = await login('admin@projectestima.local', process.env.SEED_PASSWORD!).expect(200);
      admin = res.body.data.accessToken;
      cookie = res.headers['set-cookie'][0];
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Strict/);
    });

    it('rotates refresh tokens and revokes the family on reuse', async () => {
      await api().post('/api/auth/refresh').set('Cookie', cookie).expect(403);
      const next = await api().post('/api/auth/refresh').set('Cookie', cookie).set(...CSRF).expect(200);
      await api().post('/api/auth/refresh').set('Cookie', cookie).set(...CSRF).expect(401);
      await api().post('/api/auth/refresh').set('Cookie', next.headers['set-cookie'][0]).set(...CSRF).expect(401);
    });

    it('does not reveal whether an account exists', async () => {
      const res = await api().post('/api/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
      expect(res.body.data.message).toContain('If the account exists');
    });
  });

  describe('password reset', () => {
    it('accepts a valid token once and ends existing sessions', async () => {
      const prisma = app.get(PrismaService);
      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@projectestima.local' } });
      const token = 'e2e-reset-token';
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: createHash('sha256').update(token).digest('hex'),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      const password = 'N3wStrongPassword';
      await api().post('/api/auth/reset-password').send({ token, password }).expect(200);
      await api().post('/api/auth/reset-password').send({ token, password }).expect(400);
      expect(await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
      admin = (await login('admin@projectestima.local', password).expect(200)).body.data.accessToken;
    });
  });

  describe('estimation flow', () => {
    it('creates developers with a computed hourly rate', async () => {
      for (const [key, salary] of [['fe', 3520], ['be', 4400]] as const) {
        const res = await as(admin)
          .post('/developers', {
            fullName: `Dev ${key}`,
            employeeId: `E-${key}`,
            email: `${key}@example.com`,
            designation: 'Engineer',
            experienceLevel: 'SENIOR',
            employmentType: 'FULL_TIME',
            monthlySalary: salary,
            workingDaysPerMonth: 22,
            workingHoursPerDay: 8,
            joiningDate: '2026-01-01',
          })
          .expect(201);
        ids[key] = res.body.data.id;
        expect(res.body.data.hourlyRate).toBe(salary / 176);
      }
    });

    it('validates input', async () => {
      const res = await as(admin).post('/projects', { name: 'x', unknown: true }).expect(400);
      expect(res.body).toMatchObject({ success: false, error: { message: 'Validation failed' } });
    });

    it('creates a project with a panel', async () => {
      const project = await as(admin)
        .post('/projects', {
          name: 'E2E project',
          code: 'E2E-1',
          clientName: 'Client',
          types: ['WEB_APPLICATION'],
          startDate: '2027-01-04',
          currency: 'USD',
        })
        .expect(201);
      ids.project = project.body.data.id;
      const panel = await as(admin)
        .post(`/projects/${ids.project}/panels`, {
          name: 'Admin',
          frontendHours: 80,
          backendHours: 100,
          qaHours: 0,
          databaseComplexity: 'LOW',
        })
        .expect(201);
      ids.panel = panel.body.data.id;
    });

    it('quotes without developers, then approves', async () => {
      // No developers yet: work is priced at the default rates in Settings.
      const early = await as(admin)
        .post(`/projects/${ids.project}/assignments`, { panelId: ids.panel, developerId: ids.fe, role: 'FRONTEND', allocationPct: 100, startDate: '2027-01-04', expectedEndDate: '2027-03-31' })
        .expect(409);
      expect(early.body.error.message).toContain('quotation is approved');

      const preview = (await as(admin).get(`/projects/${ids.project}/estimate/preview`).expect(200)).body.data;
      expect(preview.cost.quotation).toBeGreaterThan(0);
      expect(preview.schedule.completionDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      const draft = (await as(admin).get(`/projects/${ids.project}`).expect(200)).body.data;
      expect(draft.quotationNumber).toMatch(/^Q-\d{4}-\d{4}$/);

      await as(admin).patch(`/projects/${ids.project}`, { clientBudget: 1000, requestedDeadline: '2027-01-10', quotationValidUntil: '2027-02-01' }).expect(200);
      const saved = await as(admin).post(`/projects/${ids.project}/estimates`, {}).expect(201);
      ids.estimate = saved.body.data.id;
      const quoted = (await as(admin).get(`/projects/${ids.project}`).expect(200)).body.data;
      expect(quoted).toMatchObject({ status: 'ESTIMATED', clientBudget: 1000, requestedDeadline: '2027-01-10', quotationValidUntil: '2027-02-01' });
      expect(quoted.estimatedBudget).toBe(preview.cost.quotation);

      // Sent, rejected, revised, sent again, then approved.
      await as(admin).patch(`/projects/${ids.project}`, { status: 'SENT' }).expect(200);
      await as(admin).patch(`/projects/${ids.project}`, { status: 'REJECTED' }).expect(200);
      await as(admin).post(`/projects/${ids.project}/estimates`, {}).expect(201);
      expect((await as(admin).get(`/projects/${ids.project}`).expect(200)).body.data.status).toBe('ESTIMATED');
      await as(admin).patch(`/projects/${ids.project}`, { status: 'SENT' }).expect(200);
      await as(admin).patch(`/projects/${ids.project}`, { status: 'IN_PROGRESS' }).expect(409);

      await as(admin).post(`/estimates/${ids.estimate}/approve`).expect(200);
      await as(admin).patch(`/developers/${ids.fe}`, { monthlySalary: 9999 }).expect(200);
      const verify = await as(admin).get(`/estimates/${ids.estimate}/verify`).expect(200);
      expect(verify.body.data).toMatchObject({ reproduced: true, quotation: preview.cost.quotation });
      expect((await as(admin).get(`/projects/${ids.project}`).expect(200)).body.data).toMatchObject({ status: 'APPROVED', estimatedBudget: preview.cost.quotation });
    });

    it('prevents a developer being booked beyond capacity', async () => {
      const base = { panelId: ids.panel, startDate: '2027-01-04', expectedEndDate: '2027-03-31' };
      await as(admin)
        .post(`/projects/${ids.project}/assignments`, { ...base, developerId: ids.fe, role: 'FRONTEND', allocationPct: 100 })
        .expect(201);
      const over = await as(admin)
        .post(`/projects/${ids.project}/assignments`, { ...base, developerId: ids.fe, role: 'QA', allocationPct: 10 })
        .expect(409);
      expect(over.body.error.message).toContain('110% allocated');
      await as(admin)
        .post(`/projects/${ids.project}/assignments`, { ...base, developerId: ids.be, role: 'BACKEND', allocationPct: 100, assignedHours: 100 })
        .expect(201);
    });

    it('does not let two simultaneous requests over-book', async () => {
      const body = {
        panelId: ids.panel,
        developerId: ids.fe,
        startDate: '2027-06-01',
        expectedEndDate: '2027-06-30',
        allocationPct: 60,
      };
      const results = await Promise.all(
        ['QA', 'DEVOPS'].map((role) => as(admin).post(`/projects/${ids.project}/assignments`, { ...body, role })),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      const created = results.find((r) => r.status === 201)!.body.data.id;
      await as(admin).del(`/projects/${ids.project}/assignments/${created}`).expect(200);
    });

    it('adjusts the price up and down while the quotation is open', async () => {
      const draft = (await as(admin).post('/projects', { name: 'Adjust me', code: 'ADJ-1', clientName: 'Client', types: ['ERP'], startDate: '2027-01-04', currency: 'USD' }).expect(201)).body.data;
      await as(admin).post(`/projects/${draft.id}/panels`, { name: 'Core', frontendHours: 40, backendHours: 40, qaHours: 0, databaseComplexity: 'LOW' }).expect(201);
      const price = async () => (await as(admin).get(`/projects/${draft.id}/estimate/preview`).expect(200)).body.data.cost;
      const base = (await price()).quotation;

      await as(admin).patch(`/projects/${draft.id}`, { priceAdjustmentMode: 'PERCENT', priceAdjustmentValue: -10 }).expect(200);
      const lower = await price();
      expect(lower.quotation).toBeCloseTo(base * 0.9, 1);
      expect(lower).toMatchObject({ quotationBeforeAdjustment: base });

      await as(admin).patch(`/projects/${draft.id}`, { priceAdjustmentMode: 'AMOUNT', priceAdjustmentValue: 500 }).expect(200);
      expect((await price()).quotation).toBeCloseTo(base + 500, 1);
      await as(admin).patch(`/projects/${draft.id}`, { priceAdjustmentMode: 'PERCENT', priceAdjustmentValue: -150 }).expect(400);

      await as(admin).patch(`/projects/${draft.id}`, { priceAdjustmentMode: null, priceAdjustmentValue: null }).expect(200);
      const cleared = await price();
      expect(cleared.quotation).toBe(base);
      expect(cleared.priceAdjustment).toBeUndefined();
    });

    it('compares scenarios', async () => {
      const make = (name: string, team: object[]) =>
        as(admin).post(`/projects/${ids.project}/scenarios`, { name, team }).expect(201);
      const solo = await make('One', [{ developerId: ids.be, role: 'FULL_STACK', allocationPct: 100 }]);
      const pair = await make('Two', [
        { developerId: ids.be, role: 'BACKEND', allocationPct: 100 },
        { developerId: ids.fe, role: 'FRONTEND', allocationPct: 100 },
      ]);
      expect(pair.body.data.completionDate < solo.body.data.completionDate).toBe(true);
      await as(admin).post(`/projects/${ids.project}/scenarios/${pair.body.data.id}/approve`, { applyTeam: true }).expect(200);
    });

    it('produces PDF, Excel and CSV reports', async () => {
      for (const [format, magic] of [['PDF', '%PDF'], ['XLSX', 'PK'], ['CSV', '']] as const) {
        const report = await as(admin).post('/reports', { estimateId: ids.estimate, format }).expect(201);
        const file = await as(admin)
          .get(`/reports/${report.body.data.id}/download`)
          .buffer(true)
          .parse((res, done) => {
            const chunks: Buffer[] = [];
            res.on('data', (c: Buffer) => chunks.push(c));
            res.on('end', () => done(null, Buffer.concat(chunks)));
          })
          .expect(200);
        expect((file.body as Buffer).length).toBeGreaterThan(500);
        expect((file.body as Buffer).toString('latin1', 0, magic.length)).toBe(magic);
      }
    });

    it('makes a client quotation PDF without internal costs', async () => {
      const report = await as(admin).post('/reports', { estimateId: ids.estimate, format: 'PDF', kind: 'QUOTATION' }).expect(201);
      const file = await as(admin)
        .get(`/reports/${report.body.data.id}/download`)
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => done(null, Buffer.concat(chunks)));
        })
        .expect(200);
      expect((file.body as Buffer).toString('latin1', 0, 4)).toBe('%PDF');
      expect(file.headers['content-disposition']).toContain('quotation');
    });

    it('tracks actual cost and progress', async () => {
      await as(admin)
        .post(`/projects/${ids.project}/actuals`, { type: 'LABOR', date: '2027-01-05', developerId: ids.be, hours: 10, panelId: ids.panel })
        .expect(201);
      await as(admin).patch(`/projects/${ids.project}/progress/${ids.panel}`, { progressPct: 50 }).expect(200);
      const res = await as(admin).get(`/projects/${ids.project}/tracking`).expect(200);
      expect(res.body.data).toMatchObject({ actualCost: 250, actualHours: 10, progressPct: 50 });
      await as(admin).get('/dashboard').expect(200);
    });
  });

  describe('active and inactive records', () => {
    it('hides inactive records unless all are requested', async () => {
      const created = await as(admin)
        .post('/developers', {
          fullName: 'Idle Person', employeeId: 'E-idle', email: 'idle@example.com', designation: 'Engineer',
          experienceLevel: 'MID', employmentType: 'FULL_TIME', monthlySalary: 1000,
          workingDaysPerMonth: 22, workingHoursPerDay: 8, joiningDate: '2026-01-01',
        })
        .expect(201);
      const id = created.body.data.id;
      await as(admin).patch(`/developers/${id}`, { isActive: false }).expect(200);
      const names = async (url: string) => (await as(admin).get(url).expect(200)).body.data.map((d: { id: string }) => d.id);
      expect(await names('/developers')).not.toContain(id);
      expect(await names('/developers?scope=all')).toContain(id);
      await as(admin)
        .post(`/projects/${ids.project}/assignments`, {
          panelId: ids.panel, developerId: id, role: 'QA', allocationPct: 10,
          startDate: '2027-07-01', expectedEndDate: '2027-07-31',
        })
        .expect(409);

      await as(admin).patch(`/projects/${ids.project}`, { isActive: false }).expect(200);
      expect(await names('/projects')).not.toContain(ids.project);
      expect(await names('/projects?scope=all')).toContain(ids.project);
      expect(await names('/estimates')).toHaveLength(0);
      expect((await names(`/projects/${ids.project}/estimates`)).length).toBeGreaterThan(0);
      await as(admin).patch(`/projects/${ids.project}`, { isActive: true }).expect(200);
    });
  });

  describe('editing', () => {
    const put = (url: string, body: object) => api().put(`/api${url}`).auth(admin, { type: 'bearer' }).send(body);

    it('renames departments and holidays', async () => {
      const department = (await as(admin).post('/departments', { name: 'Edit me' }).expect(201)).body.data;
      const renamed = await as(admin).patch(`/departments/${department.id}`, { name: 'Edited' }).expect(200);
      expect(renamed.body.data.name).toBe('Edited');

      const holiday = (await as(admin).post('/settings/holidays', { date: '2030-05-01', name: 'May' }).expect(201)).body.data;
      await as(admin).post('/settings/holidays', { date: '2030-05-02', name: 'Other' }).expect(201);
      await as(admin).patch(`/settings/holidays/${holiday.id}`, { date: '2030-05-02', name: 'May' }).expect(409);
      await as(admin).patch(`/settings/holidays/${holiday.id}`, { date: '2030-05-01', name: 'May Day' }).expect(200);
    });

    it('manages clients and keeps project names in step', async () => {
      const client = (await as(admin).post('/clients', { name: 'Globex', email: 'ops@globex.test' }).expect(201)).body.data;
      await as(admin).post('/clients', { name: 'globex' }).expect(409);
      expect((await as(admin).get('/clients/options').expect(200)).body.data.map((c: { name: string }) => c.name)).toContain('Globex');

      const project = (
        await as(admin)
          .post('/projects', { name: 'Client link', code: 'CLI-1', clientName: 'Globex', types: ['WEB_APPLICATION', 'ERP'], startDate: '2030-01-01', currency: 'USD' })
          .expect(201)
      ).body.data;
      await as(admin).del(`/clients/${client.id}`).expect(409);
      await as(admin).patch(`/clients/${client.id}`, { name: 'Globex Corp' }).expect(200);
      expect((await as(admin).get(`/projects/${project.id}`).expect(200)).body.data.clientName).toBe('Globex Corp');

      await as(admin).patch(`/clients/${client.id}`, { isActive: false }).expect(200);
      expect((await as(admin).get('/clients/options').expect(200)).body.data.map((c: { name: string }) => c.name)).not.toContain('Globex Corp');
      await as(admin).del(`/projects/${project.id}`).expect(200);
      await as(admin).del(`/clients/${client.id}`).expect(200);
    });

    it('edits a user, including the developer link', async () => {
      const user = (
        await as(admin)
          .post('/users', { email: 'edit@example.com', name: 'Edit', role: 'VIEWER', password: 'Str0ngPassword!', developerId: ids.be })
          .expect(201)
      ).body.data;
      const res = await as(admin).patch(`/users/${user.id}`, { email: 'Edited@example.com', developerId: null }).expect(200);
      expect(res.body.data).toMatchObject({ email: 'edited@example.com', developer: null });
      await login('edited@example.com', 'Str0ngPassword!').expect(200);
    });

    it('corrects an actual entry and reprices it', async () => {
      const base = `/projects/${ids.project}`;
      const entry = { type: 'LABOR', date: '2027-02-01', developerId: ids.fe, hours: 2 };
      const { id } = (await as(admin).post(`${base}/actuals`, entry).expect(201)).body.data;
      const read = async () => {
        const tracking = await as(admin).get(`${base}/tracking`).expect(200);
        return tracking.body.data.entries.find((e: { id: string }) => e.id === id);
      };
      const before = await read();
      await as(admin).patch(`${base}/actuals/${id}`, { ...entry, hours: 4 }).expect(200);
      // Twice the hours at the rate first recorded.
      expect(Number((await read()).amount)).toBeCloseTo(Number(before.amount) * 2, 1);
    });

    it('edits dependencies and refuses a cycle', async () => {
      const base = `/projects/${ids.project}`;
      // A panel with QA hours, so there is a built-in order that a dependency can contradict.
      await as(admin).post(`${base}/panels`, { name: 'Loop', frontendHours: 8, backendHours: 8, qaHours: 4 }).expect(201);
      const all: { id: string; name: string; discipline: string }[] = (await as(admin).get(`${base}/tasks`).expect(200)).body.data.tasks;
      const tasks = all.filter((t) => t.name.startsWith('Loop'));
      const fe = tasks.find((t) => t.discipline === 'FRONTEND')!.id;
      const be = tasks.find((t) => t.discipline === 'BACKEND')!.id;
      const qa = tasks.find((t) => t.discipline === 'QA')!.id;
      const { id } = (await as(admin).post(`${base}/dependencies`, { predecessorId: be, successorId: fe }).expect(201)).body.data;
      await as(admin).patch(`${base}/dependencies/${id}`, { predecessorId: be, successorId: fe, lagDays: 3 }).expect(200);
      // QA already follows development, so putting it first would loop.
      const cycle = await as(admin).patch(`${base}/dependencies/${id}`, { predecessorId: qa, successorId: fe });
      expect(cycle.status).toBeGreaterThanOrEqual(400);
      const after = (await as(admin).get(`${base}/tasks`).expect(200)).body.data.dependencies;
      expect(after).toContainEqual({ id, predecessorId: be, successorId: fe, lagDays: 3 });
    });

    it('renames and recalculates a scenario', async () => {
      const base = `/projects/${ids.project}/scenarios`;
      const team = [{ developerId: ids.fe, role: 'FULL_STACK', allocationPct: 100 }];
      const { id } = (await as(admin).post(base, { name: 'To edit', team }).expect(201)).body.data;
      const res = await put(`${base}/${id}`, { name: 'Edited', team: [{ ...team[0], allocationPct: 50 }] }).expect(200);
      expect(res.body.data).toMatchObject({ id, name: 'Edited', isSelected: false });
      expect(res.body.data.team[0].allocationPct).toBe(50);
    });
  });

  describe('role-based access', () => {
    it('hides money and blocks writes for a developer', async () => {
      await as(admin)
        .post('/users', { email: 'limited@example.com', name: 'Limited', role: 'DEVELOPER', password: 'Str0ngPassword!', developerId: ids.fe })
        .expect(201);
      const token = (await login('limited@example.com', 'Str0ngPassword!').expect(200)).body.data.accessToken;
      const list = await as(token).get('/projects').expect(200);
      expect(list.body.data).toHaveLength(1);
      expect(list.body.data[0]).not.toHaveProperty('estimatedBudget');
      await as(token).get('/developers').expect(403);
      await as(token).get(`/projects/${ids.project}/estimate/preview`).expect(403);
      await as(token).post('/projects', {}).expect(403);
      await as(token).get(`/projects/${ids.project}/schedule`).expect(200);
    });
  });
});

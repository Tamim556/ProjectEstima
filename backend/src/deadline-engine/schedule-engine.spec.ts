import { runEstimate } from '../estimation/engine';
import { assign, dev, input, panel } from '../estimation/fixtures.spec-helper';
import { applyTeam } from '../scenarios/team';

const threePeople = () =>
  input({
    developers: [dev('fe'), dev('be'), dev('qa')],
    panels: [panel('A', 40, 80, { qaHours: 8 })],
    assignments: [assign('A', 'fe', 'FRONTEND'), assign('A', 'be', 'BACKEND'), assign('A', 'qa', 'QA')],
  });

describe('schedule engine', () => {
  it('runs frontend and backend in parallel, then QA', () => {
    const { schedule } = runEstimate(threePeople());
    const ends = Object.fromEntries(schedule.tasks.map((t) => [t.name, t.end]));
    expect(ends).toEqual({ 'A - Frontend': '2027-01-08', 'A - Backend': '2027-01-15', 'A - QA': '2027-01-18' });
    expect(schedule).toMatchObject({ completionDate: '2027-01-18', totalWorkingDays: 11, totalCalendarDays: 15 });
    expect(schedule.criticalPath).toEqual(['A - Backend', 'A - QA']);
  });

  it('serialises work when one person does both', () => {
    const data = threePeople();
    data.assignments = [assign('A', 'fe', 'FULL_STACK'), assign('A', 'qa', 'QA')];
    // 120h = 15 working days, QA on the 16th.
    expect(runEstimate(data).schedule.completionDate).toBe('2027-01-25');
  });

  it('honours allocation percentage', () => {
    const data = threePeople();
    data.assignments[1].allocationPct = 50;
    // Backend at 4h/day takes 20 working days (to 29 Jan); QA follows on 1 Feb.
    expect(runEstimate(data).schedule.panels[0].end).toBe('2027-02-01');
  });

  it('skips weekends and public holidays', () => {
    const data = threePeople();
    data.holidays = [{ date: '2027-01-05', name: 'Holiday' }];
    const { schedule } = runEstimate(data);
    expect(schedule.completionDate).toBe('2027-01-19');
    expect(schedule.developers.flatMap((d) => d.daily).map((d) => d.date)).not.toContain('2027-01-05');
  });

  it('reduces capacity for commitments on other projects', () => {
    const data = threePeople();
    data.developers[1].externalLoad = [{ start: '2027-01-01', end: '2027-03-31', pct: 50 }];
    const { schedule } = runEstimate(data);
    expect(schedule.completionDate).toBe('2027-02-01');
    expect(schedule.risks.join()).toContain('other projects');
  });

  it('waits for the joining date', () => {
    const data = threePeople();
    data.developers[1].joiningDate = '2027-01-11';
    expect(runEstimate(data).schedule.completionDate).toBe('2027-01-25');
  });

  it('honours user dependencies with lag', () => {
    const data = threePeople();
    data.dependencies = [
      { predecessor: { panelId: 'A', discipline: 'BACKEND' }, successor: { panelId: 'A', discipline: 'FRONTEND' }, lagDays: 2 },
    ];
    const frontend = runEstimate(data).schedule.tasks.find((t) => t.name === 'A - Frontend')!;
    expect(frontend.start).toBe('2027-01-20');
  });

  it('rejects dependency cycles', () => {
    const data = threePeople();
    data.dependencies = [
      { predecessor: { panelId: 'A', discipline: 'QA' }, successor: { panelId: 'A', discipline: 'BACKEND' }, lagDays: 0 },
    ];
    expect(() => runEstimate(data)).toThrow('cycle');
  });

  it('reports an unschedulable plan instead of inventing a date', () => {
    const data = threePeople();
    data.developers[1].unavailable = true;
    data.settings.maxScheduleDays = 60;
    const { schedule } = runEstimate(data);
    expect(schedule).toMatchObject({ schedulable: false, completionDate: null });
  });

  it('blocks development on architecture work and releases after QA', () => {
    const data = threePeople();
    const task = (id: string, category: string) => ({
      id, name: id, category, developerId: 'be', hours: 8, hourlyRate: null, fixedCost: 0, recurrence: 'ONE_TIME' as const, startDate: null,
    });
    data.expenses = [task('arch', 'SYSTEM_ARCHITECTURE'), task('release', 'DEPLOYMENT')];
    const byName = Object.fromEntries(runEstimate(data).schedule.tasks.map((t) => [t.name, t]));
    expect(byName['A - Backend'].start).toBe('2027-01-05');
    expect(byName['release'].start! > byName['A - QA'].end!).toBe(true);
  });

  it('keeps API work inside the same allocation as the panel assignment', () => {
    const data = input({
      developers: [dev('be')],
      panels: [panel('A', 0, 40)],
      assignments: [assign('A', 'be', 'BACKEND', { allocationPct: 50 })],
      apis: [{ id: 'x', name: 'X', panelId: 'A', developerId: 'be', hours: 8, setupCost: 0, monthlyCost: 0, annualCost: 0 }],
    });
    // 48h at 4h a day is 12 working days.
    expect(runEstimate(data).schedule.completionDate).toBe('2027-01-19');
  });

  it('delivers sooner with a larger team', () => {
    const data = input({ developers: ['a', 'b', 'c', 'd'].map((d) => dev(d)), panels: [panel('A', 160, 160), panel('B', 160, 160)] });
    const finish = (ids: string[]) =>
      runEstimate(applyTeam(data, ids.map((developerId) => ({ developerId, role: 'FULL_STACK' as const, allocationPct: 100 })))).schedule;
    const two = finish(['a', 'b']);
    const four = finish(['a', 'b', 'c', 'd']);
    expect(four.completionDate! < two.completionDate!).toBe(true);
    expect(four.developers.reduce((t, d) => t + d.hours, 0)).toBeCloseTo(640);
  });
});

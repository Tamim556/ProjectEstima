import { round } from '../estimation/money';
import { EngineInput, ScheduledChunk, ScheduleResult, WorkChunk } from '../estimation/types';
import { addDays, calendarDaysInclusive, makeCalendar } from './calendar';

const EPS = 1e-6;

interface Node {
  chunk: WorkChunk;
  resource: string;
  remaining: number;
  preds: Map<string, number>; // predecessor task key -> lag (working days)
  priority: number;
  readyDay: number | null;
  startDay: number | null;
  endDay: number | null;
  startDate: string | null;
  endDate: string | null;
}

/** Finish-to-start links between tasks: predecessor task keys (with lag) for every task key. */
function buildDependencies(input: EngineInput, chunks: WorkChunk[]): Map<string, Map<string, number>> {
  const deps = new Map<string, Map<string, number>>();
  const keys = new Set(chunks.map((c) => c.taskKey));
  keys.forEach((k) => deps.set(k, new Map()));
  const link = (from: string, to: string, lag = 0) => {
    if (from !== to && keys.has(from) && keys.has(to)) deps.get(to)!.set(from, lag);
  };
  const keysWhere = (test: (c: WorkChunk) => boolean) => [...new Set(chunks.filter(test).map((c) => c.taskKey))];

  const before = keysWhere((c) => c.phase === 'BEFORE');
  const development = keysWhere((c) => c.phase === 'DEVELOPMENT');
  const qa = keysWhere((c) => c.phase === 'QA');
  const deployment = keysWhere((c) => c.phase === 'DEPLOYMENT');
  const testing = keysWhere((c) => c.phase === 'TESTING');
  const release = keysWhere((c) => c.phase === 'RELEASE');

  if (input.settings.architectureBlocksDevelopment)
    for (const b of before) for (const d of development) link(b, d);

  for (const panel of input.panels) {
    const panelKey = (d: string) => `panel:${panel.id}:${d}`;
    const code = [
      panelKey('FRONTEND'),
      panelKey('BACKEND'),
      ...keysWhere((c) => c.kind === 'API' && c.panelId === panel.id),
    ];
    for (const k of code) {
      link(k, panelKey('QA'));
      link(k, panelKey('DEPLOYMENT'));
    }
    link(panelKey('QA'), panelKey('DEPLOYMENT'));
  }
  for (const t of testing) for (const d of [...development, ...qa]) link(d, t);
  for (const r of release) for (const d of [...development, ...qa, ...testing]) link(d, r);
  // Panel deployment cannot precede project-wide testing.
  for (const d of deployment) for (const t of testing) link(t, d);

  for (const dep of input.dependencies)
    link(
      `panel:${dep.predecessor.panelId}:${dep.predecessor.discipline}`,
      `panel:${dep.successor.panelId}:${dep.successor.discipline}`,
      dep.lagDays,
    );
  return deps;
}

/** Longest downstream chain (in hours) per task; also rejects dependency cycles. */
function priorities(chunks: WorkChunk[], deps: Map<string, Map<string, number>>): Map<string, number> {
  const hours = new Map<string, number>();
  for (const c of chunks) hours.set(c.taskKey, Math.max(hours.get(c.taskKey) ?? 0, c.hours));
  const successors = new Map<string, string[]>();
  deps.forEach((preds, to) => preds.forEach((_, from) => successors.set(from, [...(successors.get(from) ?? []), to])));
  const memo = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (key: string): number => {
    const known = memo.get(key);
    if (known !== undefined) return known;
    if (visiting.has(key)) throw new Error('Task dependencies contain a cycle');
    visiting.add(key);
    const value = hours.get(key)! + Math.max(0, ...(successors.get(key) ?? []).map(visit));
    visiting.delete(key);
    memo.set(key, value);
    return value;
  };
  deps.forEach((_, key) => visit(key));
  return memo;
}

export function calculateSchedule(input: EngineInput, chunks: WorkChunk[]): ScheduleResult {
  const s = input.settings;
  const calendar = makeCalendar(
    s.weekendDays,
    input.holidays.map((h) => h.date),
  );
  const developers = new Map(input.developers.map((d) => [d.id, d]));
  const deps = buildDependencies(input, chunks);
  const priority = priorities(chunks, deps);
  const risks: string[] = [];

  const nodes: Node[] = chunks.map((chunk) => ({
    chunk,
    resource: chunk.developerId ?? `unassigned:${chunk.discipline ?? 'TASK'}`,
    remaining: chunk.hours,
    preds: deps.get(chunk.taskKey)!,
    priority: priority.get(chunk.taskKey)!,
    readyDay: null,
    startDay: null,
    endDay: null,
    startDate: null,
    endDate: null,
  }));
  nodes.sort((a, b) => b.priority - a.priority || a.chunk.key.localeCompare(b.chunk.key));

  const byTask = new Map<string, Node[]>();
  for (const n of nodes) byTask.set(n.chunk.taskKey, [...(byTask.get(n.chunk.taskKey) ?? []), n]);
  const taskEndDay = (key: string): number | null => {
    const list = byTask.get(key)!;
    return list.every((n) => n.endDay !== null) ? Math.max(...list.map((n) => n.endDay!)) : null;
  };

  const daily = new Map<string, Map<string, number>>(); // resource -> date -> hours
  let open = nodes.length;
  let workingDay = 0;
  let firstWorked: string | null = null;
  let lastWorked: string | null = null;

  let date = input.project.startDate;
  for (let guard = 0; open > 0 && guard < s.maxScheduleDays; guard++, date = addDays(date, 1)) {
    if (!calendar.isWorkingDay(date)) continue;

    // Readiness is fixed at the start of the day, so successors start the next working day.
    for (const n of nodes) {
      if (n.readyDay !== null) continue;
      const ready = [...n.preds].every(([key, lag]) => {
        const end = taskEndDay(key);
        return end !== null && workingDay >= end + 1 + lag;
      });
      if (ready && (!n.chunk.earliestStart || date >= n.chunk.earliestStart)) n.readyDay = workingDay;
    }

    const capacity = new Map<string, number>();
    const dayCapacity = (resource: string): number => {
      const dev = developers.get(resource);
      if (!dev) return s.dailyHours;
      if (dev.unavailable || date < dev.joiningDate) return 0;
      const busy = dev.externalLoad
        .filter((l) => l.start <= date && date <= l.end)
        .reduce((t, l) => t + l.pct, 0);
      return (dev.dailyHours * Math.max(0, 100 - busy)) / 100;
    };
    const assignmentUsed = new Map<string, number>();

    for (const n of nodes) {
      if (n.endDay !== null || n.readyDay === null) continue;
      if (!capacity.has(n.resource)) capacity.set(n.resource, dayCapacity(n.resource));
      const dev = developers.get(n.resource);
      const limitKey = n.chunk.limitKey ?? n.chunk.assignmentId ?? n.chunk.key;
      const cap = (((dev?.dailyHours ?? s.dailyHours) * n.chunk.allocationPct) / 100) - (assignmentUsed.get(limitKey) ?? 0);
      const hours = Math.min(n.remaining, capacity.get(n.resource)!, cap);
      if (hours <= EPS) continue;

      n.remaining -= hours;
      capacity.set(n.resource, capacity.get(n.resource)! - hours);
      assignmentUsed.set(limitKey, (assignmentUsed.get(limitKey) ?? 0) + hours);
      if (n.startDay === null) {
        n.startDay = workingDay;
        n.startDate = date;
      }
      const log = daily.get(n.resource) ?? new Map<string, number>();
      log.set(date, (log.get(date) ?? 0) + hours);
      daily.set(n.resource, log);
      firstWorked ??= date;
      lastWorked = date;
      if (n.remaining <= EPS) {
        n.endDay = workingDay;
        n.endDate = date;
        open--;
      }
    }
    workingDay++;
  }

  const schedulable = open === 0;
  if (!schedulable) {
    const stuck = [...new Set(nodes.filter((n) => n.endDay === null).map((n) => n.chunk.developerName))];
    risks.push(`Work cannot finish within ${s.maxScheduleDays} days. Check capacity of: ${stuck.join(', ')}`);
  }

  // Critical path: walk back from the latest finish through the constraint that set each start.
  const critical = new Set<Node>();
  let current: Node | undefined = schedulable
    ? [...nodes].sort((a, b) => b.endDay! - a.endDay! || b.priority - a.priority)[0]
    : undefined;
  while (current && !critical.has(current)) {
    critical.add(current);
    const node: Node = current;
    const latest = (list: Node[]) => list.sort((a, b) => b.endDay! - a.endDay! || b.priority - a.priority)[0];
    const byDependency = latest([...node.preds.keys()].flatMap((k) => byTask.get(k)!));
    const byResource = latest(
      nodes.filter((n) => n !== node && n.resource === node.resource && n.endDay! <= node.startDay!),
    );
    current = node.startDay! > node.readyDay! ? (byResource ?? byDependency) : byDependency;
  }

  const items: ScheduledChunk[] = nodes
    .map((n) => ({
      ...n.chunk,
      start: n.startDate,
      end: n.endDate,
      critical: critical.has(n),
      waitedDays: n.startDay !== null && n.readyDay !== null ? n.startDay - n.readyDay : 0,
    }))
    .sort((a, b) => (a.start ?? '9999').localeCompare(b.start ?? '9999') || a.taskName.localeCompare(b.taskName));

  const min = (values: (string | null)[]) => (values.filter(Boolean) as string[]).sort()[0] ?? null;
  const max = (values: (string | null)[]) => (values.filter(Boolean) as string[]).sort().pop() ?? null;
  const endOf = (list: ScheduledChunk[]) => (list.some((i) => !i.end) ? null : max(list.map((i) => i.end)));

  const tasks = [...byTask.keys()]
    .map((key) => {
      const list = items.filter((i) => i.taskKey === key);
      return {
        key,
        name: list[0].taskName,
        panelId: list[0].panelId,
        phase: list[0].phase,
        start: min(list.map((i) => i.start)),
        end: endOf(list),
        critical: list.some((i) => i.critical),
        dependsOn: [...deps.get(key)!.keys()],
        developers: [...new Set(list.map((i) => i.developerName))],
      };
    })
    .sort((a, b) => (a.start ?? '9999').localeCompare(b.start ?? '9999') || a.name.localeCompare(b.name));

  const panels = input.panels.map((p) => {
    const list = items.filter((i) => i.panelId === p.id);
    return {
      panelId: p.id,
      name: p.name,
      start: min(list.map((i) => i.start)),
      end: list.length ? endOf(list) : null,
      hours: round(list.reduce((t, i) => t + i.hours, 0)),
    };
  });

  const completionDate = schedulable ? lastWorked : null;
  const developerSchedules = [...new Set(nodes.map((n) => n.resource))].map((resource) => {
    const own = items.filter((i) => (i.developerId ?? `unassigned:${i.discipline ?? 'TASK'}`) === resource);
    const log = [...(daily.get(resource) ?? new Map<string, number>())].map(([d, h]) => ({
      date: d,
      hours: round(h),
    }));
    const start = log[0]?.date ?? null;
    const end = log[log.length - 1]?.date ?? null;
    const dailyHours = developers.get(resource)?.dailyHours ?? s.dailyHours;
    const span = start && end ? calendar.workingDaysBetween(start, end) : 0;
    const hours = round(own.reduce((t, i) => t + i.hours, 0));
    return {
      developerId: developers.has(resource) ? resource : null,
      name: developers.get(resource)?.name ?? `Unassigned (${resource.split(':')[1]})`,
      hours,
      start,
      end,
      utilizationPct: span ? round((log.reduce((t, l) => t + l.hours, 0) / (span * dailyHours)) * 100, 1) : 0,
      daily: log,
    };
  });

  // Potential delays.
  if (nodes.some((n) => !n.chunk.developerId))
    risks.push('Some work is unassigned; dates assume someone picks it up at full capacity');
  for (const dev of input.developers) {
    if (!nodes.some((n) => n.resource === dev.id)) continue;
    if (dev.onLeave) risks.push(`${dev.name} is marked On Leave`);
    if (dev.unavailable) risks.push(`${dev.name} is marked Unavailable`);
    if (dev.externalLoad.length) risks.push(`${dev.name} is also committed to other projects`);
  }
  for (const n of nodes) {
    const waited = n.startDay !== null && n.readyDay !== null ? n.startDay - n.readyDay : 0;
    if (waited >= 5 && critical.has(n))
      risks.push(`${n.chunk.taskName} waits ${waited} working days for ${n.chunk.developerName}`);
  }
  for (const a of input.assignments) {
    const end = max(items.filter((i) => i.assignmentId === a.id).map((i) => i.end));
    if (end && a.expectedEndDate && end > a.expectedEndDate)
      risks.push(
        `${developers.get(a.developerId)?.name}: work on ${input.panels.find((p) => p.id === a.panelId)?.name} ` +
          `runs to ${end}, past the assignment end ${a.expectedEndDate}`,
      );
  }

  return {
    schedulable,
    startDate: firstWorked,
    completionDate,
    totalWorkingDays:
      completionDate && nodes.length ? calendar.workingDaysBetween(input.project.startDate, completionDate) : 0,
    totalCalendarDays:
      completionDate && nodes.length ? calendarDaysInclusive(input.project.startDate, completionDate) : 0,
    items,
    tasks,
    panels,
    developers: developerSchedules,
    criticalPath: tasks
      .filter((t) => t.critical)
      .sort((a, b) => (a.end ?? '').localeCompare(b.end ?? ''))
      .map((t) => t.name),
    risks,
  };
}

import { round } from './money';
import { Discipline, DeveloperRole, EngineInput, EnginePanel, WorkChunk } from './types';

export const ROLE_DISCIPLINES: Record<DeveloperRole, Discipline[]> = {
  FRONTEND: ['FRONTEND'],
  BACKEND: ['BACKEND'],
  FULL_STACK: ['FRONTEND', 'BACKEND'],
  QA: ['QA'],
  DEVOPS: ['DEPLOYMENT'],
  UI_UX: [],
  PROJECT_MANAGER: [],
};

export const DISCIPLINES: Discipline[] = ['FRONTEND', 'BACKEND', 'QA', 'DEPLOYMENT'];

const LABEL: Record<Discipline, string> = {
  FRONTEND: 'Frontend',
  BACKEND: 'Backend',
  QA: 'QA',
  DEPLOYMENT: 'Deployment',
};

const BEFORE = ['UI_UX_DESIGN', 'DATABASE_ARCHITECTURE', 'SYSTEM_ARCHITECTURE'];
const TESTING = ['SECURITY_TESTING', 'QA_TESTING'];

export function panelHours(panel: EnginePanel, input: EngineInput): Record<Discipline, number> {
  const s = input.settings;
  const feBase = panel.frontendHours ?? panel.screens * s.hoursPerScreen;
  const beBase = panel.backendHours ?? panel.crudModules * s.hoursPerCrudModule;
  const frontend = round(feBase * s.complexityMultipliers[panel.frontendComplexity]);
  const backend = round(
    beBase * s.complexityMultipliers[panel.backendComplexity] * (1 + s.databaseOverheadPct[panel.databaseComplexity] / 100) +
      (panel.requiresAuth ? s.authHours : 0) +
      (panel.requiresRbac ? s.rbacHours : 0),
  );
  return {
    FRONTEND: frontend,
    BACKEND: backend,
    QA: round(panel.qaHours ?? ((frontend + backend) * s.qaOverheadPct) / 100),
    DEPLOYMENT: round(panel.deploymentHours ?? 0),
  };
}

/** Turns demand (panels, APIs, tasks) and supply (assignments) into work chunks without double counting. */
export function buildWorkPlan(input: EngineInput): { chunks: WorkChunk[]; warnings: string[] } {
  const chunks: WorkChunk[] = [];
  const warnings: string[] = [];
  const developers = new Map(input.developers.map((d) => [d.id, d]));
  const devName = (id: string | null) => (id ? (developers.get(id)?.name ?? 'Unknown developer') : 'Unassigned');

  const teamSize = new Set(input.assignments.map((a) => a.developerId)).size;
  const teamFactor = 1 + (input.settings.communicationOverheadPct / 100) * Math.max(0, teamSize - 1);

  for (const panel of input.panels) {
    const demand = panelHours(panel, input);
    for (const d of DISCIPLINES) demand[d] = round(demand[d] * teamFactor);
    const remaining = { ...demand };
    const assignments = input.assignments.filter((a) => a.panelId === panel.id);

    const push = (discipline: Discipline | null, hours: number, a: (typeof assignments)[number] | null) => {
      if (hours <= 0) return;
      const taskKey = discipline ? `panel:${panel.id}:${discipline}` : `panel:${panel.id}:EXTRA:${a!.id}`;
      chunks.push({
        key: `${taskKey}:${a?.id ?? 'unassigned'}:${chunks.length}`,
        taskKey,
        taskName: `${panel.name} - ${discipline ? LABEL[discipline] : a!.role.replace('_', ' ')}`,
        kind: 'PANEL',
        phase: discipline === 'QA' ? 'QA' : discipline === 'DEPLOYMENT' ? 'DEPLOYMENT' : discipline ? 'DEVELOPMENT' : 'PARALLEL',
        panelId: panel.id,
        panelName: panel.name,
        discipline,
        developerId: a?.developerId ?? null,
        developerName: devName(a?.developerId ?? null),
        assignmentId: a?.id ?? null,
        hours: round(hours),
        allocationPct: a?.allocationPct ?? 100,
        earliestStart: a?.startDate ?? null,
      });
    };

    // Explicit hours first, specialists before full stack.
    const explicit = assignments
      .filter((a) => a.assignedHours !== null)
      .sort((a, b) => ROLE_DISCIPLINES[a.role].length - ROLE_DISCIPLINES[b.role].length || a.id.localeCompare(b.id));
    for (const a of explicit) {
      const eligible = ROLE_DISCIPLINES[a.role];
      let left = a.assignedHours!;
      if (eligible.length === 0) {
        push(null, left, a);
        continue;
      }
      const open = eligible.reduce((t, d) => t + remaining[d], 0);
      const take = Math.min(left, open);
      for (const d of eligible) {
        const share = open > 0 ? round((take * remaining[d]) / open) : 0;
        if (share > 0) {
          push(d, share, a);
          remaining[d] = round(Math.max(0, remaining[d] - share));
        }
      }
      left = round(left - take);
      if (left > 0.01) {
        push(eligible[0], left, a);
        warnings.push(`${devName(a.developerId)} is assigned ${left}h more than ${panel.name} requires for ${a.role}`);
      }
    }

    const implicit = assignments.filter((a) => a.assignedHours === null).sort((a, b) => a.id.localeCompare(b.id));
    for (const a of implicit) {
      if (ROLE_DISCIPLINES[a.role].length === 0)
        warnings.push(`${devName(a.developerId)} (${a.role}) on ${panel.name} needs explicit hours; ignored`);
    }
    for (const d of DISCIPLINES) {
      const need = remaining[d];
      if (need <= 0.01) continue;
      const eligible = implicit.filter((a) => ROLE_DISCIPLINES[a.role].includes(d));
      if (eligible.length === 0) {
        push(d, need, null);
        warnings.push(`${panel.name}: ${need}h of ${LABEL[d]} work has no developer`);
        continue;
      }
      const totalPct = eligible.reduce((t, a) => t + a.allocationPct, 0);
      let given = 0;
      eligible.forEach((a, i) => {
        const share = i === eligible.length - 1 ? round(need - given) : round((need * a.allocationPct) / totalPct);
        given = round(given + share);
        push(d, share, a);
      });
    }
  }

  // Work outside an assignment is still bounded by how much of the developer this project has.
  const projectLimit = (developerId: string | null) => {
    const own = input.assignments.filter((a) => a.developerId === developerId);
    return own.length
      ? { allocationPct: Math.max(...own.map((a) => a.allocationPct)), limitKey: `project:${developerId}` }
      : { allocationPct: 100 };
  };

  for (const api of input.apis) {
    if (api.hours <= 0) continue;
    const panel = input.panels.find((p) => p.id === api.panelId);
    const own = input.assignments.find((a) => a.developerId === api.developerId && a.panelId === api.panelId);
    if (!api.developerId) warnings.push(`API integration "${api.name}" has no developer`);
    chunks.push({
      key: `api:${api.id}`,
      taskKey: `api:${api.id}`,
      taskName: `API - ${api.name}`,
      kind: 'API',
      phase: 'DEVELOPMENT',
      panelId: panel?.id ?? null,
      panelName: panel?.name ?? null,
      discipline: 'BACKEND',
      developerId: api.developerId,
      developerName: devName(api.developerId),
      assignmentId: null,
      hours: api.hours,
      ...(own ? { allocationPct: own.allocationPct, limitKey: own.id } : projectLimit(api.developerId)),
      earliestStart: null,
    });
  }

  for (const e of input.expenses) {
    if (e.hours <= 0) continue;
    chunks.push({
      key: `task:${e.id}`,
      taskKey: `task:${e.id}`,
      taskName: e.name,
      kind: 'TASK',
      phase: BEFORE.includes(e.category)
        ? 'BEFORE'
        : TESTING.includes(e.category)
          ? 'TESTING'
          : e.category === 'DEPLOYMENT'
            ? 'RELEASE'
            : 'PARALLEL',
      panelId: null,
      panelName: null,
      discipline: null,
      developerId: e.developerId,
      developerName: devName(e.developerId),
      assignmentId: null,
      hours: e.hours,
      ...projectLimit(e.developerId),
      earliestStart: e.startDate,
    });
  }

  return { chunks, warnings };
}

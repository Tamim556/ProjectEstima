import { DeveloperRole, Discipline, EngineAssignment, EngineInput } from '../estimation/types';
import { DISCIPLINES, ROLE_DISCIPLINES, panelHours } from '../estimation/work-plan';

export interface TeamMember {
  developerId: string;
  role: DeveloperRole;
  allocationPct: number;
}

const FALLBACK: Record<Discipline, DeveloperRole[]> = {
  FRONTEND: ['FULL_STACK'],
  BACKEND: ['FULL_STACK'],
  QA: ['FULL_STACK', 'BACKEND', 'FRONTEND'],
  DEPLOYMENT: ['BACKEND', 'FULL_STACK', 'FRONTEND'],
};

/** Rebuilds assignments for a hypothetical team: every panel is shared by the eligible members. */
export function applyTeam(input: EngineInput, team: TeamMember[]): EngineInput {
  const assignments: EngineAssignment[] = [];
  const add = (panelId: string, m: TeamMember, role: DeveloperRole) => {
    if (assignments.some((a) => a.panelId === panelId && a.developerId === m.developerId && a.role === role)) return;
    assignments.push({
      id: `s${String(assignments.length).padStart(5, '0')}`,
      panelId,
      developerId: m.developerId,
      role,
      assignedHours: null,
      allocationPct: m.allocationPct,
      startDate: null,
      expectedEndDate: null,
    });
  };

  for (const panel of input.panels) {
    const demand = panelHours(panel, input);
    for (const discipline of DISCIPLINES) {
      if (demand[discipline] <= 0) continue;
      const direct = team.filter((m) => ROLE_DISCIPLINES[m.role].includes(discipline));
      if (direct.length) {
        direct.forEach((m) => add(panel.id, m, m.role));
        continue;
      }
      // No specialist: borrow someone who can cover the work, under the covering role.
      const role = FALLBACK[discipline].find((r) => team.some((m) => m.role === r));
      if (!role) continue;
      const covering: DeveloperRole =
        discipline === 'QA' ? 'QA' : discipline === 'DEPLOYMENT' ? 'DEVOPS' : (role as DeveloperRole);
      team.filter((m) => m.role === role).forEach((m) => add(panel.id, m, covering));
    }
  }

  const members = new Set(team.map((m) => m.developerId));
  const backend = team.filter((m) => ROLE_DISCIPLINES[m.role].includes('BACKEND'));
  let next = 0;
  const apis = input.apis.map((api) =>
    (api.developerId && members.has(api.developerId)) || !backend.length
      ? api
      : { ...api, developerId: backend[next++ % backend.length].developerId },
  );

  return { ...input, assignments, apis };
}

'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useDevelopers } from '@/components/projects/sections';
import { Button, Card, Dialog, Empty, ErrorState, Input, Select, Spinner } from '@/components/ui';
import { confirm } from '@/components/ui/confirm';
import { useAction, useGet } from '@/hooks';
import { money, words } from '@/lib/utils';
import { api } from '@/services/api';
import { useCan } from '@/stores/auth';
import type { Project, Scenario } from '@/types';

const ROLES = ['FULL_STACK', 'FRONTEND', 'BACKEND', 'QA', 'DEVOPS'];
const emptyMember = () => ({ developerId: '', role: 'FULL_STACK', allocationPct: 100 });

/** One row per developer and role: a scenario built from assignments repeats them per panel. */
const initialTeam = (scenario?: Scenario) =>
  scenario?.team.length ? [...new Map(scenario.team.map((m) => [`${m.developerId}/${m.role}`, { ...m }])).values()] : [emptyMember()];

function ScenarioDialog({ project, scenario, open, onClose }: { project: Project; scenario?: Scenario; open: boolean; onClose: () => void }) {
  const developers = useDevelopers();
  const { submit, pending } = useAction();
  const [name, setName] = useState(scenario?.name ?? '');
  const [team, setTeam] = useState(() => initialTeam(scenario));
  const [error, setError] = useState('');
  const update = (i: number, patch: object) => setTeam(team.map((m, j) => (i === j ? { ...m, ...patch } : m)));

  async function save(useCurrent: boolean) {
    setError('');
    if (!name.trim()) return setError('Give the scenario a name');
    if (!useCurrent && team.some((m) => !m.developerId)) return setError('Choose a developer on every row');
    try {
      const body = { name: name.trim(), ...(!useCurrent && { team }) };
      const base = `/projects/${project.id}/scenarios`;
      await submit(() => (scenario ? api.put(`${base}/${scenario.id}`, body) : api.post(base, body)), 'Scenario calculated');
      if (!scenario) {
        setName('');
        setTeam([emptyMember()]);
      }
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={scenario ? 'Edit scenario' : 'New scenario'} wide>
      <div className="space-y-3">
        <Input aria-label="Scenario name" placeholder="Scenario name, e.g. Three developers" value={name} onChange={(e) => setName(e.target.value)} />
        {team.map((member, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <Select aria-label="Developer" className="min-w-52 flex-1" value={member.developerId} onChange={(e) => update(i, { developerId: e.target.value })}>
              <option value="">Developer…</option>
              {developers.map((d) => (
                <option key={d.value} value={d.value} disabled={d.disabled}>{d.label}</option>
              ))}
            </Select>
            <Select aria-label="Role" className="w-40" value={member.role} onChange={(e) => update(i, { role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>{words(r)}</option>
              ))}
            </Select>
            <Input aria-label="Allocation %" type="number" min={1} max={100} className="w-24" value={member.allocationPct} onChange={(e) => update(i, { allocationPct: Number(e.target.value) })} />
            <Button variant="ghost" size="icon" aria-label="Remove member" disabled={team.length === 1} onClick={() => setTeam(team.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => setTeam([...team, emptyMember()])}>
          <Plus className="h-4 w-4" /> Add member
        </Button>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={pending} onClick={() => save(true)}>
            Use current assignments
          </Button>
          <Button loading={pending} onClick={() => save(false)}>
            Calculate this team
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function ScenariosSection({ project }: { project: Project }) {
  const can = useCan();
  const { act } = useAction();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Scenario | null>(null);
  const { data, error, refetch } = useGet<Scenario[]>(`/projects/${project.id}/scenarios`);
  if (error) return <ErrorState error={error} retry={() => refetch()} />;
  if (!data) return <Spinner />;

  const rows: [string, (s: Scenario) => React.ReactNode, ((s: Scenario) => number)?][] = [
    ['Total budget (quotation)', (s) => money(s.quotation, s.currency), (s) => s.quotation],
    ['Internal cost', (s) => money(s.internalCost, s.currency), (s) => s.internalCost],
    ['Development cost', (s) => money(s.developmentCost, s.currency)],
    ['Developers', (s) => s.developerCount],
    ['Total working hours', (s) => s.totalHours],
    ['Completion date', (s) => s.completionDate ?? 'Unschedulable', (s) => Date.parse(s.completionDate ?? '9999-12-31')],
    ['Working days', (s) => s.workingDays],
    ['Developer workload', (s) => s.workload.map((w) => <div key={w.name} className="text-xs">{w.name}: {w.hours}h ({w.utilizationPct}%)</div>)],
    ['Warnings', (s) => (s.warnings.length ? <span title={s.warnings.join('\n')}>{s.warnings.length}</span> : 'None')],
  ];

  return (
    <Card
      title="Estimation scenarios"
      actions={
        can('estimates:write') && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> New scenario
          </Button>
        )
      }
    >
      {!data.length ? (
        <Empty>Create two or more scenarios to compare team setups</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="p-2" />
                {data.map((s) => (
                  <th key={s.id} className="min-w-44 p-2">
                    {s.name} {s.isSelected && <span className="text-xs text-primary">(selected)</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell, rank]) => {
                const best = rank && data.length > 1 ? Math.min(...data.map(rank)) : null;
                return (
                  <tr key={label} className="border-b border-border align-top">
                    <th className="p-2 text-left text-xs font-medium text-muted">{label}</th>
                    {data.map((s) => (
                      <td key={s.id} className="p-2 tabular-nums">
                        {cell(s)}
                        {rank && best === rank(s) && <span className="ml-2 text-xs font-semibold text-primary">Best</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr>
                <td />
                {data.map((s) => (
                  <td key={s.id} className="space-x-1 p-2">
                    {can('estimates:approve') && (
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (await confirm('Approve scenario', `"${s.name}" becomes the approved estimate and replaces the current assignments.`, 'Approve'))
                            act(() => api.post(`/projects/${project.id}/scenarios/${s.id}/approve`, { applyTeam: true }), 'Scenario approved');
                        }}
                      >
                        Approve
                      </Button>
                    )}
                    {can('estimates:write') && (
                      <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                        Edit
                      </Button>
                    )}
                    {can('estimates:write') && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          if (await confirm('Delete scenario', s.name)) act(() => api.delete(`/projects/${project.id}/scenarios/${s.id}`), 'Deleted');
                        }}
                      >
                        Delete
                      </Button>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <ScenarioDialog project={project} open={open} onClose={() => setOpen(false)} />
      {editing && <ScenarioDialog key={editing.id} project={project} scenario={editing} open onClose={() => setEditing(null)} />}
    </Card>
  );
}

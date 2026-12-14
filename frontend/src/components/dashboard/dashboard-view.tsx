'use client';

import { ArrowRight, BookOpen, FolderPlus, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { Badge, Card, Empty, ErrorState, PageHeader, Spinner, Stat, Table } from '@/components/ui';
import { useGet } from '@/hooks';
import { money, number, words } from '@/lib/utils';
import { useCan } from '@/stores/auth';
import type { Dashboard } from '@/types';
import { BarCard } from './charts';

const CARDS: [string, string, boolean?][] = [
  ['totalProjects', 'Total projects'],
  ['activeProjects', 'Active projects'],
  ['completedProjects', 'Completed projects'],
  ['totalDevelopers', 'Total developers'],
  ['availableDevelopers', 'Available developers'],
  ['totalEstimatedBudget', 'Total estimated budget', true],
  ['totalActualBudget', 'Total actual budget', true],
  ['upcomingDeadlines', 'Upcoming deadlines'],
];

const ACTIONS = [
  { href: '/developers', title: 'Add your team', text: 'Developers and salaries', icon: UserPlus, permission: 'developers:write' },
  { href: '/projects/new', title: 'Start an estimate', text: 'Price and delivery date for a project', icon: FolderPlus, permission: 'projects:write' },
  { href: '/help/first-estimate', title: 'Learn how it works', text: 'A short step-by-step guide', icon: BookOpen, permission: 'dashboard:read' },
];

function QuickActions() {
  const can = useCan();
  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      {ACTIONS.filter((a) => can(a.permission)).map(({ href, title, text, icon: Icon }) => (
        <Link key={href} href={href} className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">{title}</span>
            <span className="block text-sm text-muted">{text}</span>
          </span>
          <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted group-hover:text-primary" />
        </Link>
      ))}
    </div>
  );
}

export function DashboardView() {
  const { data, error, refetch } = useGet<Dashboard>('/dashboard');
  if (error) return <ErrorState error={error} retry={() => refetch()} />;
  if (!data) return <Spinner />;
  const budget = [
    { key: 'estimated', label: 'Estimated' },
    { key: 'actual', label: 'Actual' },
  ];

  return (
    <>
      <PageHeader title="Dashboard" description={`Your projects at a glance. Budgets are shown in ${data.currency}.`} />
      <QuickActions />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.filter(([key]) => data.cards[key] !== undefined && data.cards[key] !== null).map(([key, label, isMoney]) => (
          <Stat key={key} label={label} value={isMoney ? money(data.cards[key], data.currency) : number(data.cards[key])} />
        ))}
      </div>
      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <BarCard title="Monthly project budget (by start month)" data={data.monthlyBudget} category="month" series={[budget[0]]} />
        <BarCard title="Estimated vs actual budget" data={data.comparison} category="name" series={budget} />
        <BarCard
          title="Project cost comparison"
          data={data.comparison && [...data.comparison].sort((a, b) => b.estimated - a.estimated)}
          category="name"
          series={[budget[0]]}
          horizontal
        />
        <BarCard
          title="Project status distribution"
          data={data.statusDistribution.map((s) => ({ ...s, status: words(s.status) }))}
          category="status"
          series={[{ key: 'count', label: 'Projects' }]}
          horizontal
        />
        <BarCard title="Developer workload today" data={data.workload} category="name" series={[{ key: 'allocation', label: 'Allocated' }]} unit="%" horizontal />
        <Card title="Upcoming deadlines">
          {!data.upcoming.length && <Empty>No open deadlines</Empty>}
          <ul className="divide-y divide-border text-sm">
            {data.upcoming.map((u) => (
              <li key={u.id} className="flex justify-between py-2">
                <Link href={`/projects/${u.id}`} className="hover:underline">
                  {u.name}
                </Link>
                <span className={u.overdue ? 'text-danger' : 'text-muted'}>
                  {u.deadline}
                  {u.overdue && ' (overdue)'}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card title="Recent projects">
        <Table
          rows={data.recent}
          rowKey={(r) => r.id}
          columns={[
            { header: 'Project', cell: (r) => <Link href={`/projects/${r.id}`} className="font-medium hover:underline">{r.name}</Link> },
            { header: 'Manager', cell: (r) => r.manager ?? '—' },
            { header: 'Est. budget', align: 'right', cell: (r) => money(r.estimatedBudget, r.currency) },
            { header: 'Est. deadline', cell: (r) => r.estimatedDeadline ?? '—' },
            { header: 'Developers', cell: (r) => r.developers.join(', ') || '—' },
            { header: 'Status', cell: (r) => <Badge value={r.status} /> },
          ]}
        />
      </Card>
    </>
  );
}

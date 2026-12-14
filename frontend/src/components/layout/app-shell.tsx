'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Calculator, CircleHelp, FileText, FolderKanban, GitCompare, LayoutDashboard, LogOut, Menu, Moon, Plug, Settings, Sun, Users } from 'lucide-react';
import { useTheme } from 'next-themes';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { helpFor } from '@/components/help/content';
import { Button, Spinner } from '@/components/ui';
import { cn, words } from '@/lib/utils';
import { api, refresh } from '@/services/api';
import { useAuth, useCan } from '@/stores/auth';
import type { User } from '@/types';

const NAV = [
  { group: '', href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:read' },
  { group: 'Work', href: '/projects', label: 'Projects', icon: FolderKanban, permission: 'projects:read' },
  { href: '/developers', label: 'Developers', icon: Users, permission: 'developers:read' },
  { group: 'Price & delivery', href: '/estimations', label: 'Estimations', icon: Calculator, permission: 'estimates:read' },
  { href: '/scenarios', label: 'Scenarios', icon: GitCompare, permission: 'estimates:read' },
  { href: '/reports', label: 'Reports', icon: FileText, permission: 'reports:read' },
  { group: 'Setup', href: '/apis', label: 'API Catalog', icon: Plug, permission: 'estimates:read' },
  { href: '/settings', label: 'Settings', icon: Settings, permission: 'settings:write' },
];

/** Menu entries the user may open, under the heading each group starts with. */
function sections(can: (permission: string) => boolean) {
  const groups: [string, { href: string; label: string; icon: typeof Users }[]][] = [];
  for (const item of NAV) {
    if (item.group !== undefined) groups.push([item.group, []]);
    if (can(item.permission)) groups[groups.length - 1][1].push(item);
  }
  groups.push(['Support', [{ href: '/help', label: 'Help & guides', icon: CircleHelp }]]);
  return groups.filter(([, items]) => items.length);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, set } = useAuth();
  const can = useCan();
  const router = useRouter();
  const path = usePathname();
  const client = useQueryClient();
  const { resolvedTheme, setTheme } = useTheme();
  const [menu, setMenu] = useState(false);

  // Restores the session after a reload; the API stays the real gatekeeper.
  useEffect(() => {
    if (user) return;
    (async () => {
      try {
        if (!useAuth.getState().token && !(await refresh())) return router.replace('/login');
        set({ user: await api.get<User>('/auth/me') });
      } catch {
        router.replace('/login');
      }
    })();
  }, [user, router, set]);

  useEffect(() => setMenu(false), [path]);

  if (!user) return <Spinner />;

  const current = NAV.find((n) => path.startsWith(n.href));
  const allowed = !current || can(current.permission);

  async function logout() {
    await api.post('/auth/logout').catch(() => undefined);
    set({ token: null, user: null });
    client.clear();
    router.replace('/login');
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 w-60 shrink-0 overflow-y-auto border-r border-border bg-card p-3 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          menu ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="mb-5 flex items-center gap-2.5 px-2 py-1 text-lg font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-text">
            <Calculator className="h-5 w-5" />
          </span>
          ProjectEstima
        </div>
        <nav aria-label="Main" className="space-y-4">
          {sections(can).map(([group, items]) => (
            <div key={group}>
              {group && <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-muted">{group}</div>}
              {items.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={path.startsWith(href) ? 'page' : undefined}
                  className={cn(
                    'mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-hover',
                    path.startsWith(href) && 'bg-primary/10 font-semibold text-primary hover:bg-primary/10',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      {menu && <button aria-label="Close menu" className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 md:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}>
            <Menu className="h-4 w-4" />
          </Button>
          <div className="ml-auto flex items-center gap-2.5">
            <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {user.name.trim().charAt(0).toUpperCase()}
            </span>
            <div className="text-xs">
              <div className="font-semibold">{user.name}</div>
              <div className="text-muted">{words(user.role)}</div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Help for this page"
            title="Help for this page"
            onClick={() => router.push(path.startsWith('/help') ? '/help' : `/help/${helpFor(path, new URLSearchParams(window.location.search).get('tab'))}`)}
          >
            <CircleHelp className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Toggle dark mode" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
            <Sun className="hidden h-4 w-4 dark:block" />
            <Moon className="h-4 w-4 dark:hidden" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Log out" onClick={logout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-6">
          {allowed ? children : <p className="p-8 text-center text-sm text-muted">Your role does not have access to this page.</p>}
        </main>
      </div>
    </div>
  );
}

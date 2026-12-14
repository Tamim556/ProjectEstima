'use client';

import { ArrowUpRight, Clock, Search } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { Empty, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import { ARTICLES, HELP_UPDATED, TOPICS, type Article } from './content';

const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const textOf = (a: Article) =>
  [a.title, a.summary, ...a.sections.flatMap((s) => [s.title, s.text ?? '', ...(s.steps ?? []), ...(s.bullets ?? [])])].join(' ');

/** Renders **bold** and [Label](/path) chips. */
function Rich({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)]*\))/).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i} className="font-semibold text-text">{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((.+)\)$/);
    if (link)
      return (
        <Link key={i} href={link[2]} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-primary/25 bg-primary/10 px-1.5 font-semibold text-primary">
          {link[1]} <ArrowUpRight className="h-3 w-3" />
        </Link>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function TopicList({ current, search }: { current: string; search: string }) {
  const q = search.trim().toLowerCase();
  const topics = TOPICS.map((t) => ({ ...t, articles: t.articles.filter((a) => !q || textOf(a).toLowerCase().includes(q)) })).filter(
    (t) => t.articles.length,
  );
  if (!topics.length) return <Empty>No guide matches “{search}”</Empty>;
  return (
    <ul className="space-y-3">
      {topics.map((topic) => (
        <li key={topic.title}>
          <div className="mb-1 text-sm font-semibold">{topic.title}</div>
          <ul className="border-l border-border">
            {topic.articles.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/help/${a.slug}`}
                  aria-current={a.slug === current ? 'page' : undefined}
                  className={cn(
                    '-ml-px block border-l-2 border-transparent py-1 pl-3 pr-2 text-sm text-muted hover:text-text',
                    a.slug === current && 'rounded-r-md border-primary bg-primary/10 font-semibold text-primary',
                  )}
                >
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function HelpView({ slug }: { slug: string }) {
  const [search, setSearch] = useState('');
  const article = ARTICLES.find((a) => a.slug === slug) ?? ARTICLES[0];
  const index = ARTICLES.indexOf(article);
  const minutes = Math.max(1, Math.round(textOf(article).split(/\s+/).length / 200));

  return (
    <div className="gap-8 md:grid md:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_11rem]">
      <aside className="mb-6 md:sticky md:top-4 md:mb-0 md:max-h-[calc(100vh-6rem)] md:self-start md:overflow-y-auto">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Topics</div>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <Input aria-label="Search help" placeholder="Search help…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <nav aria-label="Help topics" className="max-h-64 overflow-y-auto md:max-h-none">
          <TopicList current={article.slug} search={search} />
        </nav>
      </aside>

      <article className="min-w-0 max-w-3xl">
        <h1 className="text-2xl font-bold">{article.title}</h1>
        <p className="mt-2 text-muted">{article.summary}</p>
        <p className="mt-2 flex items-center gap-1 text-xs text-muted">
          <Clock className="h-3 w-3" /> {minutes} min read · Updated {HELP_UPDATED}
        </p>

        {article.sections.map((section) => (
          <section key={section.title} id={anchor(section.title)} className="mt-8 scroll-mt-4">
            <h2 className="mb-3 text-lg font-bold">{section.title}</h2>
            {section.text && (
              <p className="mb-3 text-sm leading-7">
                <Rich text={section.text} />
              </p>
            )}
            {section.steps && (
              <ol className="text-sm leading-7">
                {section.steps.map((step, i) => (
                  <li key={step} className="relative flex gap-3 pb-3 last:pb-0">
                    {i < section.steps!.length - 1 && <span aria-hidden className="absolute bottom-0 left-3.5 top-7 w-px bg-primary/25" />}
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-semibold text-primary">
                      {i + 1}
                    </span>
                    <span>
                      <Rich text={step} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {section.bullets && (
              <ul className="list-disc space-y-2 pl-5 text-sm leading-7 marker:text-primary">
                {section.bullets.map((bullet) => (
                  <li key={bullet}>
                    <Rich text={bullet} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <div className="mt-10 flex justify-between gap-3 border-t border-border pt-4 text-sm">
          {[ARTICLES[index - 1], ARTICLES[index + 1]].map((a, i) =>
            a ? (
              <Link key={a.slug} href={`/help/${a.slug}`} className={cn('text-primary', i === 1 && 'ml-auto text-right')}>
                <span className="block text-xs text-muted">{i ? 'Next' : 'Previous'}</span>
                {a.title}
              </Link>
            ) : null,
          )}
        </div>
      </article>

      <nav aria-label="On this page" className="hidden xl:sticky xl:top-4 xl:block xl:self-start">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">On this page</div>
        <ul className="border-l border-border text-sm">
          {article.sections.map((s) => (
            <li key={s.title}>
              <a href={`#${anchor(s.title)}`} className="block py-1 pl-3 text-muted hover:text-primary">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

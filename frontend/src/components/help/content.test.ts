import { describe, expect, it } from 'vitest';
import { ARTICLES, helpFor } from './content';

const slugs = ARTICLES.map((a) => a.slug);

describe('help content', () => {
  it('has unique article addresses', () => {
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('has a guide for every page and project tab', () => {
    const pages = ['dashboard', 'projects', 'projects/new', 'projects/x', 'projects/x/wizard', 'developers', 'developers/x', 'apis', 'estimations', 'scenarios', 'reports', 'settings'];
    for (const page of pages) expect(slugs).toContain(helpFor(`/${page}`));
    for (const tab of ['panels', 'apis', 'team', 'expenses', 'estimate', 'timeline', 'scenarios', 'tracking'])
      expect(slugs).toContain(helpFor('/projects/x', tab));
    expect(helpFor('/projects/x', 'team')).toBe('team');
  });
});

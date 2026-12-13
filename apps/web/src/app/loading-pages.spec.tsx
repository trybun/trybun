import { CATALOGUES, type Locale } from '@trybun/i18n/catalogues';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { createTranslator } from 'next-intl';
import type { ReactElement } from 'react';
import { prerender } from 'react-dom/static';
import { describe, expect, it, vi } from 'vitest';
import { TestIntlProvider } from '../../test/dom/intl.js';

const APP_DIR = import.meta.dirname;
let locale: Locale = 'en';
vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: string) =>
    Promise.resolve(
      createTranslator({ locale, messages: CATALOGUES[locale], namespace: namespace as never }),
    ),
}));

/** The files of the App Router with one of these names, relative to `src/app`. */
function routeFiles(name: string, dir = APP_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return routeFiles(name, path);
    }
    return entry.name === name ? [relative(APP_DIR, path)] : [];
  });
}

/**
 * The pages that read data on the server and show a skeleton while they load (#719 step 3d
 * decisions 7680735265), by the folder of their `page.tsx` and `loading.tsx`. A page with routes
 * below it sits with its `loading.tsx` in the route group `(index)`, as a `loading.tsx` wraps
 * every page below its folder (Next.js, "Opting for loading skeletons on a specific route").
 * Not here: the pages that redirect – whose redirect a started skeleton would turn into one in the
 * browser (ADR 0022) – and those without a read of the API.
 */
const WITH_SKELETON: [page: string, load: () => Promise<{ default: () => Loading }>][] = [
  [
    '(portal)/portal/projects/[projectId]/(index)',
    () => import('./(portal)/portal/projects/[projectId]/(index)/loading.js'),
  ],
  ['(portal)/portal/tickets/(index)', () => import('./(portal)/portal/tickets/(index)/loading.js')],
  [
    '(portal)/portal/tickets/[identifier]/(index)',
    () => import('./(portal)/portal/tickets/[identifier]/(index)/loading.js'),
  ],
  ['(team)/admin/(index)', () => import('./(team)/admin/(index)/loading.js')],
  ['(team)/admin/about', () => import('./(team)/admin/about/loading.js')],
  ['(team)/admin/accounts', () => import('./(team)/admin/accounts/loading.js')],
  [
    '(team)/admin/organizations/(index)',
    () => import('./(team)/admin/organizations/(index)/loading.js'),
  ],
  [
    '(team)/admin/organizations/[organizationId]',
    () => import('./(team)/admin/organizations/[organizationId]/loading.js'),
  ],
  ['(team)/projects/(index)', () => import('./(team)/projects/(index)/loading.js')],
  [
    '(team)/projects/[projectId]/settings',
    () => import('./(team)/projects/[projectId]/settings/loading.js'),
  ],
  ['(team)/tickets/(index)', () => import('./(team)/tickets/(index)/loading.js')],
  ['(team)/tickets/[identifier]', () => import('./(team)/tickets/[identifier]/loading.js')],
  ['(team)/tickets/new', () => import('./(team)/tickets/new/loading.js')],
];

/** The folders above a file, up to `src/app`, nearest first. */
function ancestors(file: string): string[] {
  const folders: string[] = [];
  for (let folder = dirname(file); folder !== '.'; folder = dirname(folder)) {
    folders.push(folder);
  }
  return [...folders, '.'];
}

type Loading = ReactElement | Promise<ReactElement>;

async function html(load: () => Promise<{ default: () => Loading }>): Promise<string> {
  const { default: Loading } = await load();
  const { prelude } = await prerender(
    <TestIntlProvider locale={locale}>{await Loading()}</TestIntlProvider>,
  );
  return new Response(prelude).text();
}

describe('the skeletons of the pages', () => {
  it('belong to the pages that read data on the server, and to no other', () => {
    expect(routeFiles('loading.tsx').sort()).toEqual(
      WITH_SKELETON.map(([page]) => join(...page.split('/'), 'loading.tsx')).sort(),
    );
  });

  // A `loading.tsx` wraps its page and every route below it: a page below another one's skeleton
  // would show that skeleton, and its redirect or not-found would answer `200` (ADR 0022).
  it.each(routeFiles('page.tsx'))('%s is wrapped by no skeleton but its own', (page) => {
    const folders = ancestors(page);
    const wrapping = folders.filter((folder) => existsSync(join(APP_DIR, folder, 'loading.tsx')));

    expect(wrapping).toEqual(
      WITH_SKELETON.some(([folder]) => join(...folder.split('/')) === folders[0])
        ? [folders[0]]
        : [],
    );
  });

  it.each(WITH_SKELETON)('%s says it is loading, with decorative shapes only', async (_, load) => {
    locale = 'en';
    const page = await html(load);

    expect(page).toContain('<span class="sr-only">Loading the page…</span>');
    expect(page).not.toMatch(/role="(status|alert)"|aria-live|aria-busy/);
    const shapes = page.match(/<div[^>]*data-slot="skeleton"[^>]*>/g) ?? [];
    expect(shapes.length).toBeGreaterThan(0);
    for (const shape of shapes) {
      expect(shape).toContain('aria-hidden="true"');
    }
    expect(page).not.toMatch(/<(button|a)\b/);
  });

  // Invite and New organization come with the page for every person who can open it.
  it.each(
    WITH_SKELETON.filter(([page]) =>
      ['(team)/admin/accounts', '(team)/admin/organizations/(index)'].includes(page),
    ),
  )('%s keeps the space of its action', async (_, load) => {
    expect(await html(load)).toMatch(/<div data-slot="action-space" aria-hidden="true"/);
  });

  // Under the `h1` of the Administrator panel, which its layout keeps while a page loads.
  it.each(WITH_SKELETON)('%s continues the outline of its layout', async (path, load) => {
    locale = 'pl';
    const page = await html(load);

    expect(page).toContain('Wczytywanie strony…');
    if (path.startsWith('(team)/admin')) {
      expect(page).not.toMatch(/<h1\b/);
    } else {
      expect(page).not.toMatch(/<h[2-6]\b/);
    }
  });
});

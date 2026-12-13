import { CATALOGUES, type Locale } from '@trybun/i18n/catalogues';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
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

/** The `loading.tsx` files of the App Router, relative to `src/app`. */
function loadingFiles(dir = APP_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return loadingFiles(path);
    }
    return entry.name === 'loading.tsx' ? [relative(APP_DIR, path)] : [];
  });
}

/**
 * The pages that read data on the server and show a skeleton while they load (#719 step 3d
 * decisions 7680735265). Not here: the pages that redirect – whose redirect a started skeleton
 * would turn into one in the browser (ADR 0022) – and those without a read of the API.
 */
const WITH_SKELETON: [page: string, load: () => Promise<{ default: () => Loading }>][] = [
  [
    '(portal)/portal/projects/[projectId]',
    () => import('./(portal)/portal/projects/[projectId]/loading.js'),
  ],
  ['(portal)/portal/tickets', () => import('./(portal)/portal/tickets/loading.js')],
  [
    '(portal)/portal/tickets/[identifier]',
    () => import('./(portal)/portal/tickets/[identifier]/loading.js'),
  ],
  ['(team)/admin', () => import('./(team)/admin/loading.js')],
  ['(team)/admin/about', () => import('./(team)/admin/about/loading.js')],
  ['(team)/admin/accounts', () => import('./(team)/admin/accounts/loading.js')],
  ['(team)/admin/organizations', () => import('./(team)/admin/organizations/loading.js')],
  [
    '(team)/admin/organizations/[organizationId]',
    () => import('./(team)/admin/organizations/[organizationId]/loading.js'),
  ],
  ['(team)/projects', () => import('./(team)/projects/loading.js')],
  [
    '(team)/projects/[projectId]/settings',
    () => import('./(team)/projects/[projectId]/settings/loading.js'),
  ],
  ['(team)/tickets', () => import('./(team)/tickets/loading.js')],
  ['(team)/tickets/[identifier]', () => import('./(team)/tickets/[identifier]/loading.js')],
  ['(team)/tickets/new', () => import('./(team)/tickets/new/loading.js')],
];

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
    expect(loadingFiles().sort()).toEqual(
      WITH_SKELETON.map(([page]) => join(...page.split('/'), 'loading.tsx')).sort(),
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

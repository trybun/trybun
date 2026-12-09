import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  analyseClientNamespaces,
  type ClientNamespaces,
} from '../../../test/i18n/client-namespaces.js';

/** A small application on disk: the analysis reads files, so the cases are real modules. */
function analyse(files: Record<string, string>): ClientNamespaces {
  const root = mkdtempSync(join(tmpdir(), 'trybun-client-namespaces-'));
  roots.push(root);
  for (const [path, source] of Object.entries({ 'tsconfig.json': '{}', ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), source);
  }
  return analyseClientNamespaces({
    sources: join(root, 'src'),
    tsconfig: join(root, 'tsconfig.json'),
    root,
  });
}
const roots: string[] = [];
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

const ROOT_LAYOUT = {
  'src/app/layout.tsx': "const messages = pickClientMessages(all, 'root');",
};
const client = (namespace: string, imports = '') =>
  `'use client';\nimport { useTranslations } from 'next-intl';\n${imports}\nuseTranslations('${namespace}.labels');`;
const namespaces = (analysis: ClientNamespaces, route: string) =>
  analysis.uses
    .get(route)
    ?.map((use) => use.namespace)
    .sort();

describe('analyseClientNamespaces', () => {
  it('follows a component of one feature that another feature renders, with its chain', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/org/layout.tsx': "pickClientMessages(all, 'organizations');",
      'src/app/org/page.tsx': "import { Members } from '../../features/org/members.js';",
      'src/features/org/members.tsx': client('organizations', "import '../users/badge.js';"),
      // No `'use client'` of its own: a client module imports it, so it runs in the browser.
      'src/features/users/badge.tsx':
        "import { useTranslations } from 'next-intl';\nuseTranslations('userStates');",
    });

    expect(namespaces(analysis, 'organizations')).toEqual(['organizations', 'userStates']);
    expect(
      analysis.uses.get('organizations')!.find((use) => use.namespace === 'userStates'),
    ).toEqual({
      namespace: 'userStates',
      chain: ['app/org/page.tsx', 'features/org/members.tsx', 'features/users/badge.tsx'],
    });
    expect(analysis.problems).toEqual([]);
  });

  it('leaves out Server Components and type-only imports', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/page.tsx': [
        "import '../features/server-view.js';",
        "import type { Props } from '../features/typed.js';",
        "import { type Other } from '../features/typed-named.js';",
        "import '../features/view.js';",
      ].join('\n'),
      'src/features/server-view.tsx':
        "import { useTranslations } from 'next-intl';\nuseTranslations('server');",
      'src/features/typed.tsx': client('typed'),
      'src/features/typed-named.tsx': client('typedNamed'),
      'src/features/view.tsx': client('view'),
    });

    expect(namespaces(analysis, 'root')).toEqual(['view']);
  });

  it('follows re-exports, dynamic imports and an aliased hook', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/page.tsx': "export { View } from '../features/index.js';",
      'src/features/index.ts': "export * from './view.js';",
      'src/features/view.tsx': client('view', "const Lazy = import('./lazy.js');"),
      'src/features/lazy.tsx':
        "import { useTranslations as useT } from 'next-intl';\nuseT('lazy');",
    });

    expect(namespaces(analysis, 'root')).toEqual(['lazy', 'view']);
  });

  it('checks the modules of a nested provider and of a provider component under their own routes', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      // A page of the root renders the shell too: the menu still reads the shell's messages.
      'src/app/page.tsx': "import { Shell } from '../features/shell.js';",
      'src/app/(team)/layout.tsx': "import { Shell } from '../../features/shell.js';",
      'src/app/(team)/page.tsx': "import '../../features/home.js';",
      'src/app/(team)/admin/layout.tsx': "pickClientMessages(all, 'administration');",
      'src/app/(team)/admin/page.tsx': "import '../../../features/admin.js';",
      'src/features/shell.tsx': "import './menu.js';\npickClientMessages(all, 'shell');",
      'src/features/menu.tsx': client('appShell'),
      'src/features/home.tsx': client('home'),
      'src/features/admin.tsx': client('administration'),
    });

    expect(namespaces(analysis, 'shell')).toEqual(['appShell', 'home']);
    expect(namespaces(analysis, 'administration')).toEqual(['administration']);
    expect(namespaces(analysis, 'root')).toEqual([]);
    expect(analysis.providers.map(({ route, parent }) => `${route} < ${parent}`).sort()).toEqual([
      'administration < shell',
      'root < null',
      'shell < root',
    ]);
  });

  it('reports what it cannot decide', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/page.tsx': "import '../features/view.js';",
      'src/features/view.tsx': [
        "'use client';",
        "import { useTranslations } from 'next-intl';",
        'useTranslations(namespace);',
        'useTranslations();',
        'import(path);',
        'pickClientMessages(all, route);',
      ].join('\n'),
      // `global-error` replaces the root layout: no provider is around it.
      'src/app/global-error.tsx': "import '../features/error-view.js';",
      'src/features/error-view.tsx': client('errorPage'),
    });

    expect(analysis.problems.sort()).toEqual([
      'app/global-error.tsx: reads messages, but no provider is around it',
      'features/view.tsx: a namespace that is not a literal string: namespace',
      'features/view.tsx: an import() of a module that is not a literal string',
      'features/view.tsx: pickClientMessages without a literal route',
      'features/view.tsx: useTranslations() without a namespace reads every message',
    ]);
  });

  it('reads a hook called through the module and reports one that is passed on as a value', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/page.tsx': [
        "import '../features/whole-module.js';",
        "import '../features/aliased.js';",
        "import '../features/passed-on.js';",
        "import '../features/re-exported.js';",
        "import '../features/everything.js';",
        "import '../features/typed.js';",
      ].join('\n'),
      'src/features/whole-module.tsx':
        "'use client';\nimport * as intl from 'next-intl';\nintl.useTranslations('whole');",
      'src/features/aliased.tsx':
        "'use client';\nimport { useTranslations } from 'next-intl';\nconst useT = useTranslations;",
      'src/features/passed-on.tsx':
        "'use client';\nimport { useTranslations } from 'next-intl';\nexport { useTranslations };",
      'src/features/re-exported.ts': "export { useTranslations } from 'next-intl';",
      'src/features/everything.ts': "export * from 'next-intl';",
      // A type of the hook reads nothing.
      'src/features/typed.tsx': [
        "'use client';",
        "import { useTranslations } from 'next-intl';",
        'type T = ReturnType<typeof useTranslations>;',
        "useTranslations('typed');",
      ].join('\n'),
    });

    expect(namespaces(analysis, 'root')).toEqual(['typed', 'whole']);
    expect(analysis.problems.sort()).toEqual([
      'features/aliased.tsx: useTranslations used other than by a call: useTranslations',
      'features/everything.ts: re-exports useTranslations, which hides its readers',
      'features/passed-on.tsx: useTranslations used other than by a call: useTranslations',
      'features/re-exported.ts: re-exports useTranslations, which hides its readers',
    ]);
  });

  it('finds the provider a layout renders through a module of its own', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/(team)/layout.tsx': "import { Frame } from '../../features/frame.js';",
      'src/app/(team)/page.tsx': "import '../../features/home.js';",
      'src/features/frame.tsx': "import { Shell } from './shell.js';",
      'src/features/shell.tsx': "pickClientMessages(all, 'shell');",
      'src/features/home.tsx': client('home'),
    });

    expect(namespaces(analysis, 'shell')).toEqual(['home']);
    expect(analysis.providers.find(({ route }) => route === 'shell')?.parent).toBe('root');
    expect(analysis.problems).toEqual([]);
  });

  it('reports a layout that renders two providers and a provider under two routes', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/a/layout.tsx': [
        "import { Shell } from '../../features/shell.js';",
        "import { Other } from '../../features/other.js';",
      ].join('\n'),
      'src/app/b/layout.tsx': "pickClientMessages(all, 'b');",
      'src/app/b/inner/layout.tsx': "import { Shell } from '../../../features/shell.js';",
      'src/features/shell.tsx': "pickClientMessages(all, 'shell');",
      'src/features/other.tsx': "pickClientMessages(all, 'other');",
    });

    expect(analysis.problems.sort()).toEqual([
      'app/a/layout.tsx: renders the providers of other, shell',
      'features/shell.tsx: rendered under the providers of b, root',
    ]);
  });

  it('follows no declaration file and no type-only re-export', () => {
    const analysis = analyse({
      ...ROOT_LAYOUT,
      'src/app/page.tsx': "import '../features/view.js';",
      'src/features/view.tsx': client(
        'view',
        "import '../lib/typed.js';\nexport type { T } from './typed-reader.js';",
      ),
      // Types run nowhere: what a declaration file imports is not part of the page.
      'src/lib/typed.d.ts': "import './declared-reader.js';",
      'src/lib/declared-reader.tsx': client('declared'),
      'src/features/typed-reader.tsx': client('typedReader'),
    });

    expect(namespaces(analysis, 'root')).toEqual(['view']);
  });

  it('reads a module as a client module when a client module imports it after a server one', () => {
    // Either order of the imports: a module first reached from the server is reached again from
    // the client.
    for (const imports of [
      "import './view.js';\nimport './shared.js';",
      "import './shared.js';\nimport './view.js';",
    ]) {
      const analysis = analyse({
        ...ROOT_LAYOUT,
        'src/app/page.tsx': imports.replaceAll("'./", "'../features/"),
        'src/features/view.tsx': client('view', "import './shared.js';"),
        'src/features/shared.tsx':
          "import { useTranslations } from 'next-intl';\nuseTranslations('shared');",
      });

      expect(namespaces(analysis, 'root')).toEqual(['shared', 'view']);
    }
  });

  it('reports a segment without a provider above it', () => {
    const analysis = analyse({ 'src/app/page.tsx': '' });

    expect(analysis.problems).toEqual(['app/page.tsx: no provider of messages above it']);
  });
});

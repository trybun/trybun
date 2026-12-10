// Lint configuration of apps/web: layers of §18.5.
import nextPlugin from '@next/eslint-plugin-next';
import { defineConfig } from 'eslint/config';
import { base, packageBoundaries, restrictedImports } from './base.js';
import { react } from './react.js';

/**
 * The link parts of `@trybun/ui` take the link of a router through `render` (§18.6). The
 * application binds `next/link` once, in wrappers of the same names; a link part imported straight
 * from the library would render a plain `a` and load the whole page on a click.
 */
const LINK_PARTS = ['text-link', 'back-link', 'list-row'];
export const LINK_PART_WRAPPERS = LINK_PARTS.map(
  (part) => `src/features/app-shell/components/${part}.tsx`,
);

/**
 * @param {{ allowedPackages: string[], root: string }} options `root` is the application folder
 */
export function nextjs({ allowedPackages, root }) {
  return defineConfig(
    ...base,
    packageBoundaries(allowedPackages),
    ...react,
    {
      name: 'trybun/next',
      plugins: { '@next/next': nextPlugin },
      rules: {
        ...nextPlugin.configs.recommended.rules,
        ...nextPlugin.configs['core-web-vitals'].rules,
        'import-x/no-restricted-paths': [
          'error',
          {
            basePath: root,
            zones: [
              {
                target: './src/lib',
                from: ['./src/features', './src/app'],
                message: 'Dependencies point one way: app → features → lib (§18.5).',
              },
              {
                target: './src/features',
                from: './src/app',
                message: 'Dependencies point one way: app → features → lib (§18.5).',
              },
            ],
          },
        ],
      },
    },
    {
      name: 'trybun/next-link-parts',
      ignores: LINK_PART_WRAPPERS,
      rules: {
        'no-restricted-imports': restrictedImports({
          group: LINK_PARTS.map((part) => `@trybun/ui/components/${part}`),
          message:
            'Import the link part from features/app-shell/components, which binds the link of Next.js (§18.6).',
        }),
      },
    },
    {
      name: 'trybun/next-app-router',
      files: ['src/app/**'],
      rules: {
        'import-x/no-default-export': 'off',
        'check-file/folder-naming-convention': [
          'error',
          { 'src/app/**/': 'NEXT_JS_APP_ROUTER_CASE' },
        ],
      },
    },
    {
      name: 'trybun/next-generated',
      // The openapi-typescript types of the API, generated from its OpenAPI document (§14.2).
      ignores: ['src/lib/api-client/schema.d.ts'],
    },
    {
      name: 'trybun/next-module-declarations',
      // Declarations of the default exports of Next.js entry points (`next/link`, `next/image`).
      files: ['src/lib/next/next-modules.d.ts'],
      rules: { 'import-x/no-default-export': 'off' },
    },
    {
      name: 'trybun/next-intl-request-config',
      // next-intl requires the request configuration as the default export.
      files: ['src/lib/i18n/request.ts'],
      rules: { 'import-x/no-default-export': 'off' },
    },
    {
      name: 'trybun/next-environment',
      // The environment module, the instrumentation hook, the integration test set-up, which
      // passes the database of its container to the migrations, and the Playwright configuration,
      // which reads whether it runs in CI.
      files: [
        'src/lib/env/**',
        'src/instrumentation.ts',
        'test/setup/containers.ts',
        'playwright.config.ts',
      ],
      rules: { 'no-restricted-properties': 'off' },
    },
    {
      name: 'trybun/next-image-mock',
      // The stand-in of `next/image` in component tests renders the plain element, as the image
      // server of Next.js does not run there (#730).
      files: ['test/dom/next-image.tsx'],
      rules: { '@next/next/no-img-element': 'off' },
    },
  );
}

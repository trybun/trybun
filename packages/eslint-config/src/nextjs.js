// Lint configuration of apps/web: layers of §18.5.
import nextPlugin from '@next/eslint-plugin-next';
import { defineConfig } from 'eslint/config';
import { base, packageBoundaries, restrictedImports } from './base.js';
import { JSX_TEXT_LITERALS, NO_AS_CHILD, react } from './react.js';

/**
 * The link parts of `@trybun/ui` take the link of a router through `render` (§18.6). The
 * application binds `next/link` once, in wrappers of the same names; a link part imported straight
 * from the library would render a plain `a` and load the whole page on a click.
 */
const LINK_PARTS = ['text-link', 'back-link', 'list-row'];
export const LINK_PART_WRAPPERS = LINK_PARTS.map(
  (part) => `src/features/app-shell/components/${part}.tsx`,
);

/** A link part imported from the library instead of its wrapper (§18.6). */
const LINK_PARTS_FROM_WRAPPERS = {
  group: LINK_PARTS.map((part) => `@trybun/ui/components/${part}`),
  message:
    'Import the link part from features/app-shell/components, which binds the link of Next.js (§18.6).',
};

/**
 * The places that say a text through the raw `announce()` of `@trybun/ui` (§18 situation map): a
 * warning that appears after a choice (item 51), the status of a place said with its visible
 * words after the person's own action (`announceFromElement()`, item 47), and the regions left to
 * round 2 of the map. Every
 * other result of a change shown in place is said through `announceChange()` (A2), one API.
 */
export const RAW_ANNOUNCE_MODULES = [
  'src/features/tickets/components/visibility-choice.tsx',
  'src/features/app-shell/components/query-error-retry.tsx',
  'src/features/app-shell/use-empty-announcement.ts',
  'src/features/app-shell/alert-said-again.ts',
  // The status of a place said with its visible words after the person's own action (item 47).
  'src/features/tickets/components/ticket-list.tsx',
  'src/features/help/components/help-search.tsx',
];

/** The raw `announce()` outside the places that keep it (§18 situation map, A2). */
const RAW_ANNOUNCE = {
  group: ['@trybun/ui/lib/announce', '@trybun/ui/lib/announce-from-element'],
  message:
    'Say the result of a change with announceChange() of @trybun/ui/components/toast (§18 situation map, A2); the raw announce() stays in RAW_ANNOUNCE_MODULES only.',
};

/** The test of the E2E specs, the one module that imports the test of Playwright (#730). */
const E2E_TEST_MODULE = 'e2e/test.ts';

/** The one module that loads a new document, which component tests replace (#730). */
const PAGE_NAVIGATION_MODULE = 'src/lib/browser/page-navigation.ts';
const LEAVE_THROUGH_MODULE = `Load a new document through pageNavigation of ${PAGE_NAVIGATION_MODULE}, which tests replace; jsdom implements no navigation (#730).`;

/** A navigation to another document outside `pageNavigation`: a call, or an assigned address. */
const PAGE_NAVIGATIONS = [
  "MemberExpression[object.name='location'][property.name=/^(assign|replace|reload)$/]",
  "MemberExpression[object.property.name='location'][property.name=/^(assign|replace|reload)$/]",
  "AssignmentExpression > MemberExpression.left[object.name='location'][property.name='href']",
  "AssignmentExpression > MemberExpression.left[object.property.name='location'][property.name='href']",
  "AssignmentExpression > MemberExpression.left[property.name='location']",
].map((selector) => ({ selector, message: LEAVE_THROUGH_MODULE }));

/**
 * A mutation that does not say whether it is a change of the person (§18.5): the query client ends
 * a stale Undo only for one (ADR 0030), so a forgotten mark would leave an Undo that reverses an
 * older state.
 */
const MUTATION_META_MESSAGE =
  'Declare meta: { personChange } in the options of every useMutation: the query client ends a stale Undo for a change of the person (§18.5, ADR 0030).';
const MUTATION_WITHOUT_META = [
  // Options whose own properties have no `meta` – a `meta` deeper inside, e.g. of a query that
  // `onSuccess` invalidates, does not count.
  {
    selector:
      "CallExpression[callee.name='useMutation'] > ObjectExpression.arguments:not(:has(> Property[key.name='meta']))",
    message: MUTATION_META_MESSAGE,
  },
  // Options that are not written in place cannot be checked.
  {
    selector: "CallExpression[callee.name='useMutation'][arguments.0.type!='ObjectExpression']",
    message: MUTATION_META_MESSAGE,
  },
];

/**
 * The code of an error taken only from an `ApiError` (§18.5): a request that never reached Trybun has
 * none, so its message would be that of an unexpected error instead of the connection (#806).
 * It holds the ternary that the forms repeated, whatever it gives for another error; other ways to
 * write it are left to the review.
 */
const CODE_WITHOUT_NETWORK_ERROR = {
  selector:
    "ConditionalExpression[test.operator='instanceof'][test.right.name='ApiError'][consequent.property.name='code']:not([alternate.type='Identifier'][alternate.name!='undefined'])",
  message:
    'Use refusalCodeOf() of lib/errors/form-errors: it also gives the code of a request that never reached Trybun (§18.5).',
};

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
      rules: { 'no-restricted-imports': restrictedImports(LINK_PARTS_FROM_WRAPPERS, RAW_ANNOUNCE) },
    },
    {
      name: 'trybun/next-link-part-wrappers',
      // The wrappers may import their link parts, never the raw announce(); `trybun/next-link-parts`
      // leaves them out.
      files: LINK_PART_WRAPPERS,
      rules: { 'no-restricted-imports': restrictedImports(RAW_ANNOUNCE) },
    },
    {
      name: 'trybun/next-raw-announce-modules',
      // The places that keep the raw announce(). The rule replaces the one of
      // `trybun/next-link-parts`, so it keeps its pattern.
      files: RAW_ANNOUNCE_MODULES,
      rules: { 'no-restricted-imports': restrictedImports(LINK_PARTS_FROM_WRAPPERS) },
    },
    {
      name: 'trybun/next-e2e-test',
      // Every E2E spec uses the test of e2e/test.ts, which fails it on the errors of the browser
      // (#730). The rule replaces the one of `trybun/next-link-parts`, so it keeps its patterns.
      files: ['e2e/**'],
      ignores: [E2E_TEST_MODULE],
      rules: {
        'no-restricted-imports': restrictedImports(LINK_PARTS_FROM_WRAPPERS, RAW_ANNOUNCE, {
          group: ['@playwright/test'],
          importNames: ['test'],
          message: `Import test from ${E2E_TEST_MODULE}, which fails a test on the errors of the browser (#730).`,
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
      name: 'trybun/next-page-navigation',
      // The rule replaces the one of `trybun/react`, so it keeps its selectors; it also holds the
      // mark of every mutation (ADR 0030) and the code of a failed change (#806).
      files: ['src/**/*.{ts,tsx}'],
      ignores: [PAGE_NAVIGATION_MODULE, '**/*.spec.{ts,tsx}', '**/*.stories.tsx'],
      rules: {
        'no-restricted-syntax': [
          'error',
          ...JSX_TEXT_LITERALS,
          NO_AS_CHILD,
          ...PAGE_NAVIGATIONS,
          ...MUTATION_WITHOUT_META,
          CODE_WITHOUT_NETWORK_ERROR,
        ],
      },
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

// Shared lint rules of every package and application (§17.1, §18.9).
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import checkFile from 'eslint-plugin-check-file';
import { importX } from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Imports forbidden everywhere: Radix UI and vaul are not used (§14.5, §18.9), and the plain `cn`
 * does not merge the role names of the theme (`rounded-control`, `shadow-overlay`), so components
 * take the configured one of `@trybun/ui/lib/utils` (§18.6). The shadcn CLI writes
 * `import { cn } from 'cn'` into new registry components.
 */
export const FORBIDDEN_IMPORT_PATTERNS = [
  {
    group: ['radix-ui', '@radix-ui/*', 'vaul'],
    message: 'Use the Base UI primitives of @trybun/ui (§14.5).',
  },
  {
    regex: '^cn$',
    message:
      "Import cn from '@trybun/ui/lib/utils', which merges the role names of the theme (§18.6).",
  },
];

/** Configuration files and files whose default export a framework requires. */
export const FRAMEWORK_FILES = [
  '**/*.config.{ts,js,mjs}',
  // Storybook: the configuration and the component meta of every story file (CSF).
  '**/.storybook/{main,preview}.{ts,tsx}',
  '**/*.stories.tsx',
];

/**
 * `no-restricted-imports` with the patterns forbidden everywhere and the given extra patterns.
 * Flat config replaces a rule's options, so every override lists all patterns it needs.
 * @param {Array<object>} patterns
 */
export function restrictedImports(...patterns) {
  return ['error', { patterns: [...FORBIDDEN_IMPORT_PATTERNS, ...patterns] }];
}

/** Shared tooling every package may use. */
const TOOLING_PACKAGES = ['@trybun/eslint-config', '@trybun/tsconfig'];

/**
 * Package boundaries (§14.6): the only `@trybun/*` packages a package may import.
 * @param {string[]} allowedPackages
 */
export function packageBoundaries(allowedPackages) {
  const allowed = [...TOOLING_PACKAGES, ...allowedPackages].map((name) =>
    name.replace('@trybun/', ''),
  );
  return {
    name: 'trybun/package-boundaries',
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: `^@trybun/(?!(${allowed.join('|')})(/|$))`,
              message: `This package may import only ${allowedPackages.join(', ') || 'no other @trybun/* package'} (§14.6).`,
            },
          ],
        },
      ],
    },
  };
}

export const base = defineConfig(
  {
    name: 'trybun/ignores',
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/next-env.d.ts',
      '**/src/generated/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    name: 'trybun/base',
    languageOptions: {
      parserOptions: { projectService: true },
    },
    plugins: { 'import-x': importX, 'check-file': checkFile },
    settings: {
      // Without a parser for TypeScript, import-x cannot read dependencies, e.g. for no-cycle.
      'import-x/extensions': ['.ts', '.tsx', '.js', '.mjs'],
      'import-x/parsers': { '@typescript-eslint/parser': ['.ts', '.tsx'] },
      // Without `nodePath: false` the resolver also searches NODE_PATH, which the command shims of
      // pnpm set to the folder that links every workspace package and every hoisted dependency. An
      // import then resolves to a package the importing package does not declare, but only when
      // ESLint is started through pnpm: Node.js (for `import`) and TypeScript never read NODE_PATH.
      'import-x/resolver-next': [
        createTypeScriptImportResolver({ alwaysTryTypes: true, nodePath: false }),
      ],
      // The workspace packages are internal: `no-cycle` skips external modules (`ignoreExternal`
      // below), and import-x counts an import by package name that resolves outside the linted
      // package as external, so without this a cycle across two `@trybun/*` packages would no longer
      // be reported.
      'import-x/internal-regex': '^@trybun/',
    },
    rules: {
      'no-console': 'error',
      // Coverage-ignore comments are suppressions (§2.14).
      'no-warning-comments': [
        'error',
        { terms: ['v8 ignore', 'c8 ignore', 'istanbul ignore'], location: 'start' },
      ],
      'no-restricted-imports': restrictedImports(),
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read the environment only in the configuration module (§18.3).',
        },
      ],
      // Parsing the dependencies in node_modules for cycles costs up to 6 s per package and can find
      // none: a dependency never imports the code of this repository.
      'import-x/no-cycle': ['error', { ignoreExternal: true }],
      'import-x/no-relative-packages': 'error',
      'import-x/no-default-export': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
        { selector: 'import', format: ['camelCase', 'PascalCase'] },
        { selector: 'variable', format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
        {
          // UPPER_SNAKE_CASE module constants (§17.1) keep the plain variable rule.
          selector: 'variable',
          types: ['boolean'],
          filter: { regex: '^[A-Z][A-Z0-9_]*$', match: false },
          format: ['PascalCase'],
          prefix: ['is', 'has', 'can', 'should'],
        },
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        { selector: 'typeLike', format: ['PascalCase'] },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: { regex: '^I[A-Z]', match: false },
        },
        {
          selector: 'classProperty',
          modifiers: ['static', 'readonly'],
          format: ['UPPER_CASE', 'camelCase'],
        },
        { selector: ['objectLiteralProperty', 'typeProperty'], format: null },
      ],
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx,js,mjs}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '{src,test}/**/': 'KEBAB_CASE' }],
    },
  },
  {
    name: 'trybun/framework-files',
    files: FRAMEWORK_FILES,
    rules: { 'import-x/no-default-export': 'off' },
  },
  {
    name: 'trybun/javascript',
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettier,
);

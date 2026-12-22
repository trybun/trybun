import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { library } from './library.js';
import { nestjs } from './nestjs.js';
import { nextjs } from './nextjs.js';
import { react } from './react.js';
import { COLOUR_MIX, tailwind } from './tailwind.js';

const FIXTURES = join(import.meta.dirname, '../test/fixtures');

// The checked rules need no type information, so the fixtures are linted without a project.
const withoutTypes = { ...tseslint.configs.disableTypeChecked, files: ['**/*.{ts,tsx}'] };

/** The messages reported for `code` in the file `filePath` of the fixture `fixture`. */
async function messages(config, fixture, filePath, code) {
  const eslint = new ESLint({
    cwd: join(FIXTURES, fixture),
    overrideConfigFile: true,
    overrideConfig: [...config, withoutTypes],
  });
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages;
}

/** Rule IDs reported for `code` in the file `filePath` of the fixture `fixture`. */
async function ruleIds(config, fixture, filePath, code) {
  return (await messages(config, fixture, filePath, code)).map(
    (message) => message.ruleId ?? message.message,
  );
}

/** Rule IDs reported for the existing fixture file `filePath`. */
async function ruleIdsOfFile(config, fixture, filePath) {
  const eslint = new ESLint({
    cwd: join(FIXTURES, fixture),
    overrideConfigFile: true,
    overrideConfig: [...config, withoutTypes],
  });
  const [result] = await eslint.lintFiles([filePath]);
  return result.messages.map((message) => message.ruleId ?? message.message);
}

/** Rule IDs reported with type information (the fixture's tsconfig.json) for `code`. */
async function typedRuleIds(config, fixture, filePath, code) {
  const cwd = join(FIXTURES, fixture);
  const file = join(cwd, filePath);
  await writeFile(file, code);
  try {
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [
        ...config,
        {
          languageOptions: {
            parserOptions: {
              projectService: false,
              project: './tsconfig.json',
              tsconfigRootDir: cwd,
            },
          },
        },
      ],
    });
    const [result] = await eslint.lintFiles([file]);
    return result.messages.map((message) => message.ruleId ?? message.message);
  } finally {
    await rm(file);
  }
}

const server = nestjs({
  allowedPackages: ['@trybun/contracts', '@trybun/i18n'],
  root: join(FIXTURES, 'server'),
});
const web = nextjs({
  allowedPackages: ['@trybun/contracts', '@trybun/i18n', '@trybun/ui'],
  root: join(FIXTURES, 'web'),
});
const ui = [
  ...library({ allowedPackages: ['@trybun/i18n'] }),
  ...react,
  ...tailwind({ entryPoint: join(FIXTURES, 'ui/src/styles/globals.css') }),
];

describe('lint rules', () => {
  // The first type-aware lint builds the TypeScript program of the fixture, which typescript-eslint
  // then reuses; on a busy CI runner that alone can take longer than the timeout of a test. The
  // warm-up lints the file the tests use, so the program already contains it.
  beforeAll(async () => {
    await typedRuleIds(server, 'server', 'src/modules/tickets/naming-case.ts', 'export {};\n');
  }, 60_000);

  it.each([
    [
      'a cross-boundary import (ui → server)',
      ui,
      'ui',
      'src/components/button.tsx',
      "import { ApiModule } from '@trybun/server/api.module';\nexport const x = ApiModule;\n",
      '@typescript-eslint/no-restricted-imports',
    ],
    [
      'an import of an application from contracts',
      library(),
      'contracts',
      'src/tickets/index.ts',
      "import { x } from '@trybun/web/lib';\nexport const y = x;\n",
      '@typescript-eslint/no-restricted-imports',
    ],
    [
      'NestJS in a domain file',
      server,
      'server',
      'src/modules/tickets/domain/status-transitions.ts',
      "import { Injectable } from '@nestjs/common';\nexport const x = Injectable;\n",
      'no-restricted-imports',
    ],
    [
      'Prisma in a domain file',
      server,
      'server',
      'src/modules/tickets/domain/status-transitions.ts',
      "import { Prisma } from '@prisma/client';\nexport const x = Prisma;\n",
      'no-restricted-imports',
    ],
    [
      'reading the clock in a domain file',
      server,
      'server',
      'src/modules/tickets/domain/sla.ts',
      'export const now = () => Date.now();\n',
      'no-restricted-syntax',
    ],
    [
      'Prisma in a controller',
      server,
      'server',
      'src/modules/tickets/tickets.controller.ts',
      "import { Prisma } from '@prisma/client';\nexport const x = Prisma;\n",
      'no-restricted-imports',
    ],
    [
      'a parameter without its schema',
      server,
      'server',
      'src/modules/tickets/tickets.controller.ts',
      "import { Body, Controller, Post } from '@nestjs/common';\n@Controller('tickets')\nexport class TicketsController {\n  @Post()\n  create(@Body() body: unknown) {\n    return body;\n  }\n}\n",
      'no-restricted-syntax',
    ],
    [
      'platform importing a feature module',
      server,
      'server',
      'src/platform/outbox/outbox.service.ts',
      "import { ticketsService } from '../../modules/tickets/tickets.service.js';\nexport const x = ticketsService;\n",
      'import-x/no-restricted-paths',
    ],
    [
      'process.env outside the configuration',
      server,
      'server',
      'src/modules/tickets/tickets.service.ts',
      'export const domain = process.env.TRYBUN_DOMAIN;\n',
      'no-restricted-properties',
    ],
    [
      'console',
      server,
      'server',
      'src/modules/tickets/tickets.service.ts',
      "console.log('x');\n",
      'no-console',
    ],
    [
      'a default export outside framework files',
      server,
      'server',
      'src/modules/tickets/tickets.service.ts',
      'export default class TicketsService {}\n',
      'import-x/no-default-export',
    ],
    [
      'a file name that is not kebab-case',
      server,
      'server',
      'src/modules/tickets/ticketsService.ts',
      'export const x = 1;\n',
      'check-file/filename-naming-convention',
    ],
    ...['Query', 'Param', 'MessageBody'].map((decorator) => [
      `@${decorator}() without its schema`,
      server,
      'server',
      'src/modules/tickets/tickets.gateway.ts',
      `import { ${decorator} } from '@nestjs/common';\nexport class TicketsGateway {\n  handle(@${decorator}() value: unknown) {\n    return value;\n  }\n}\n`,
      'no-restricted-syntax',
    ]),
    [
      'Prisma in a gateway',
      server,
      'server',
      'src/modules/tickets/tickets.gateway.ts',
      "import { Prisma } from '@prisma/client';\nexport const x = Prisma;\n",
      'no-restricted-imports',
    ],
    [
      'Prisma in a processor',
      server,
      'server',
      'src/modules/tickets/tickets.processor.ts',
      "import { Prisma } from '@prisma/client';\nexport const x = Prisma;\n",
      'no-restricted-imports',
    ],
    [
      'a service in a domain file',
      server,
      'server',
      'src/modules/tickets/domain/status-transitions.ts',
      "import { ticketsService } from '../tickets.service.js';\nexport const x = ticketsService;\n",
      'no-restricted-imports',
    ],
    [
      'a relative import of another package',
      library(),
      'contracts',
      'src/tickets/index.ts',
      "import { button } from '../../../ui/src/components/button.js';\nexport const x = button;\n",
      'import-x/no-relative-packages',
    ],
    [
      'a link part imported straight from the library, without the link of Next.js (#614)',
      web,
      'web',
      'src/features/tickets/ticket-links.tsx',
      "import { TextLink } from '@trybun/ui/components/text-link';\nexport const x = TextLink;\n",
      'no-restricted-imports',
    ],
    [
      'the back link imported straight from the library in a route (#614)',
      web,
      'web',
      'src/app/(team)/tickets/[id]/page.tsx',
      'import { BackLink } from \'@trybun/ui/components/back-link\';\nexport default function TicketPage() {\n  return <BackLink href="/tickets" />;\n}\n',
      'no-restricted-imports',
    ],
    [
      'a link part re-exported from the library outside its wrapper (#614)',
      web,
      'web',
      'src/features/tickets/ticket-rows.tsx',
      "export { ListRow } from '@trybun/ui/components/list-row';\n",
      'no-restricted-imports',
    ],
    [
      'the raw announce() outside the places that keep it (§18 situation map, A2)',
      web,
      'web',
      'src/features/comments/components/comment-form.tsx',
      "import { announce } from '@trybun/ui/lib/announce';\nexport const x = announce;\n",
      'no-restricted-imports',
    ],
    [
      'the raw announce() in a wrapper of a link part (§18 situation map, A2)',
      web,
      'web',
      'src/features/app-shell/components/text-link.tsx',
      "import { announce } from '@trybun/ui/lib/announce';\nexport const x = announce;\n",
      'no-restricted-imports',
    ],
    [
      'the raw announce() in the E2E code, next to the e2e test rule (§18 situation map, A2)',
      web,
      'web',
      'e2e/pages/tickets.page.ts',
      "import { announce } from '@trybun/ui/lib/announce';\nexport const x = announce;\n",
      'no-restricted-imports',
    ],
    [
      'a link part from the library in a place that keeps the raw announce() (§18 situation map, A2)',
      web,
      'web',
      'src/features/tickets/components/visibility-choice.tsx',
      "import { TextLink } from '@trybun/ui/components/text-link';\nexport const x = TextLink;\n",
      'no-restricted-imports',
    ],
    [
      'the plain cn package in the web application, beside the rule of the link parts (#614)',
      web,
      'web',
      'src/features/tickets/ticket-links.tsx',
      "import { cn } from 'cn';\nexport const x = cn;\n",
      'no-restricted-imports',
    ],
    [
      'the parts of a list row imported straight from the library (#614)',
      web,
      'web',
      'src/features/tickets/ticket-rows.tsx',
      "import { RowList } from '@trybun/ui/components/list-row';\nexport const x = RowList;\n",
      'no-restricted-imports',
    ],
    [
      'a feature importing a route',
      web,
      'web',
      'src/features/tickets/ticket-page.ts',
      "import { layout } from '../../app/app-layout.js';\nexport const x = layout;\n",
      'import-x/no-restricted-paths',
    ],
    [
      'a string literal in an accessible name',
      web,
      'web',
      'src/features/tickets/close-button.tsx',
      'export function CloseButton() {\n  return <button aria-label="Close" />;\n}\n',
      'no-restricted-syntax',
    ],
    [
      'an img element in the web app (Next.js rules)',
      web,
      'web',
      'src/features/tickets/avatar.tsx',
      'export function Avatar({ src }: { src: string }) {\n  return <img src={src} alt={src} />;\n}\n',
      '@next/next/no-img-element',
    ],
    [
      'a React component that mutates its props',
      web,
      'web',
      'src/features/tickets/ticket-title.tsx',
      'export function TicketTitle(props: { title: string }) {\n  props.title = props.title.trim();\n  return <h1>{props.title}</h1>;\n}\n',
      'react-hooks/immutability',
    ],
    [
      'a string literal in JSX',
      web,
      'web',
      'src/features/tickets/ticket-title.tsx',
      'export function TicketTitle() {\n  return <h1>Tickets</h1>;\n}\n',
      'no-restricted-syntax',
    ],
    [
      'an arbitrary colour (bg-[#E0482C])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('bg-[#E0482C]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary spacing in JSX (p-[13px])',
      ui,
      'ui',
      'src/components/banner.tsx',
      'export function Banner() {\n  return <div className="hover:p-[13px]" />;\n}\n',
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a constant named as classes (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_CLASS = 'hover:p-[13px]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in the lists of a constant named as styles (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const SIZE_STYLES = { reading: ['flex', 'text-[0.875em]'] };\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a variable named as a class name (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export function padding(isWide: boolean) {\n  const paddingClassName = isWide ? 'p-[13px]' : 'p-3';\n  return paddingClassName;\n}\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a prop whose name ends in ClassName (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      'function Mark(props: { markClassName?: string }) {\n  return <span className={props.markClassName} />;\n}\nexport function Banner() {\n  return <Mark markClassName="p-[13px]" />;\n}\n',
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a constant named bannerClasses (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const bannerClasses = 'hover:p-[13px]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a constant named bannerClassNames (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const bannerClassNames = 'hover:p-[13px]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a constant named BANNER_CLASS_NAME (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_CLASS_NAME = 'hover:p-[13px]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a constant named BANNER_CLASS_NAMES (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_CLASS_NAMES = 'hover:p-[13px]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a constant named BANNER_CLASSES (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_CLASSES = 'hover:p-[13px]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an unknown class in a constant named as classes (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_CLASS = 'flex nosuchclass';\n",
      'better-tailwindcss/no-unknown-classes',
    ],
    [
      'a literal colour in a constant named as classes (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_CLASS = '[color:#E0482C]';\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a branch of a prop whose name ends in ClassName (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "function Mark(props: { markClassName?: string }) {\n  return <span className={props.markClassName} />;\n}\nexport function Banner({ isWide }: { isWide: boolean }) {\n  return <Mark markClassName={isWide ? 'p-[13px]' : 'p-3'} />;\n}\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value a function named as a class name returns (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const bannerClassName = (isWide: boolean) => (isWide ? 'p-[13px]' : 'p-3');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a nested object of a constant named as styles (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const BANNER_STYLES = { size: { wide: 'p-[13px]', narrow: 'p-3' } };\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an arbitrary value in a class string passed through cn as an argument (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nconst row = (className: string) => className;\nexport const banner = row(cn('p-[13px]'));\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a literal colour in an arbitrary property',
      ui,
      'ui',
      'src/components/banner.tsx',
      "import { cva } from 'class-variance-authority';\nexport const banner = cva('[--tint:oklch(0.6_0.2_30)]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'the brand accent as a text colour (text-brand-accent)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('hover:text-brand-accent');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'the brand accent with the important suffix (text-brand-accent!)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('text-brand-accent!');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'the brand accent through its variable (text-(--color-brand-accent))',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('text-(--color-brand-accent)');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'the brand accent as a background (bg-brand-accent/50)',
      ui,
      'ui',
      'src/components/banner.tsx',
      'export function Banner() {\n  return <div className="bg-brand-accent/50" />;\n}\n',
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline removed beside a focus ring (outline-none)',
      ui,
      'ui',
      'src/components/banner.tsx',
      'export function Banner() {\n  return <button type="button" className="outline-none focus-visible:ring-2" />;\n}\n',
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline removed on focus only (focus-visible:outline-none)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('focus-visible:ring-2 focus-visible:outline-none');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline removed with the important suffix (outline-none!)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('outline-none!');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline removed inside an arbitrary variant ([&_a]:focus-visible:outline-none)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[&_a]:focus-visible:outline-none');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline of no width (focus-visible:outline-0)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('focus-visible:outline-0');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a numbered duration (duration-150)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('transition-colors duration-150');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a numbered duration with a variant and the important suffix (md:duration-100!)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('md:duration-100!');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a numbered delay (delay-75)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('delay-75');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a numbered animation duration (animation-duration-300)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('animate-in animation-duration-300');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a time in an arbitrary property ([transition:opacity_500ms])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[transition:opacity_500ms]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a time inside a calc of an arbitrary duration (duration-[calc(var(--x)*400ms)])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('duration-[calc(var(--x)*400ms)]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a time in an arbitrary variable ([--fade:0.5s])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[--fade:0.5s]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a curve in an arbitrary easing (ease-[cubic-bezier(0.2,0,0,1)])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('ease-[cubic-bezier(0.2,0,0,1)]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a stepped curve in an arbitrary property ([transition:opacity_var(--transition-duration-fast)_steps(4)])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[transition:opacity_var(--transition-duration-fast)_steps(4)]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a negative time in an arbitrary property ([animation-delay:-1s])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[animation-delay:-1s]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a time in capitals in an arbitrary duration (duration-[300MS])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('duration-[300MS]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a linear() curve in an arbitrary property ([transition:opacity_var(--transition-duration-fast)_linear(0,1)])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[transition:opacity_var(--transition-duration-fast)_linear(0,1)]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a numbered icon size (size-4)',
      ui,
      'ui',
      'src/components/banner.tsx',
      'const cn = (...classes: string[]) => classes.join(\' \');\nexport const banner = cn("size-4");\n',
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a numbered icon size with a variant and the important suffix (md:size-3.5!)',
      ui,
      'ui',
      'src/components/banner.tsx',
      'const cn = (...classes: string[]) => classes.join(\' \');\nexport const banner = cn("md:size-3.5!");\n',
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      "a numbered icon size of the svg of a component ([&_svg:not([class*='size-'])]:size-5)",
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn(\"[&_svg:not([class*='size-'])]:size-5\");\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline removed by an arbitrary property ([outline:none])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[outline:none]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline that forced colours draw at rest, with the important prefix (!outline-hidden)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('!outline-hidden');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline that forced colours draw at rest from a width on (md:outline-hidden)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('md:outline-hidden');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline that forced colours draw on everything but the focused element (not-focus:outline-hidden)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('not-focus:outline-hidden');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline removed with the important prefix (focus-visible:!outline-none)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('focus-visible:!outline-none');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline that forced colours draw at rest, with the important suffix (outline-hidden!)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('outline-hidden!');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline without a style, by an arbitrary property ([outline-style:none])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[outline-style:none]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline of no width, by an arbitrary property (focus:[outline-width:0])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('focus:[outline-width:0]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline in a colour of its own, by an arbitrary property ([outline-color:transparent])',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('[outline-color:transparent]');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline that forced colours draw in a state that shows no ring (hover:outline-hidden)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('hover:outline-hidden');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'an outline that forced colours draw at rest (outline-hidden without a variant)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('outline-hidden data-highlighted:bg-accent');\n",
      'better-tailwindcss/no-restricted-classes',
    ],
    [
      'a colour outside the theme (bg-red-500)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('bg-red-500');\n",
      'better-tailwindcss/no-unknown-classes',
    ],
    [
      'asChild',
      ui,
      'ui',
      'src/components/menu.tsx',
      'export function Menu({ trigger }: { trigger: React.ReactNode }) {\n  return <div asChild>{trigger}</div>;\n}\n',
      'no-restricted-syntax',
    ],
    [
      'Radix UI',
      ui,
      'ui',
      'src/components/dialog.tsx',
      "import { Dialog } from 'radix-ui';\nexport const x = Dialog;\n",
      'no-restricted-imports',
    ],
    [
      'a radius outside the roles of the theme (rounded-lg)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('rounded-lg');\n",
      'better-tailwindcss/no-unknown-classes',
    ],
    [
      'the plain cn, which does not merge the role names of the theme',
      ui,
      'ui',
      'src/components/banner.tsx',
      "import { cn } from 'cn';\nexport const banner = cn('p-2');\n",
      'no-restricted-imports',
    ],
    [
      'a v8 coverage-ignore comment',
      library(),
      'contracts',
      'src/tickets/index.ts',
      '/* v8 ignore next -- @preserve */\nexport const x = 1;\n',
      'no-warning-comments',
    ],
    [
      'an istanbul coverage-ignore comment',
      server,
      'server',
      'src/modules/tickets/tickets.service.ts',
      '// istanbul ignore next\nexport const x = 1;\n',
      'no-warning-comments',
    ],
    [
      'a c8 coverage-ignore comment',
      web,
      'web',
      'src/features/tickets/ticket-list.ts',
      '/* c8 ignore start */\nexport const x = 1;\n/* c8 ignore stop */\n',
      'no-warning-comments',
    ],
    [
      'lib importing a feature',
      web,
      'web',
      'src/lib/api-client/client.ts',
      "import { ticketList } from '../../features/tickets/ticket-list.js';\nexport const x = ticketList;\n",
      'import-x/no-restricted-paths',
    ],
    [
      'console in a test set-up file of a library other than the console check (#730)',
      ui,
      'ui',
      'test/setup/other-setup.ts',
      "console.error('x');\n",
      'no-console',
    ],
    [
      'an img element in a test helper other than the next/image stand-in (#730)',
      web,
      'web',
      'test/dom/avatar.tsx',
      'export function Avatar({ src }: { src: string }) {\n  return <img src={src} alt={src} />;\n}\n',
      '@next/next/no-img-element',
    ],
    [
      'window.location.assign outside pageNavigation (#730)',
      web,
      'web',
      'src/features/invitations/land.ts',
      'export const land = (path: string) => window.location.assign(path);\n',
      'no-restricted-syntax',
    ],
    [
      'location.replace outside pageNavigation (#730)',
      web,
      'web',
      'src/features/invitations/land.ts',
      'export const reopen = (path: string) => location.replace(path);\n',
      'no-restricted-syntax',
    ],
    [
      'window.location.reload outside pageNavigation (#730)',
      web,
      'web',
      'src/features/app-shell/reload.tsx',
      'export function Reload() {\n  return <button type="button" onClick={() => window.location.reload()} />;\n}\n',
      'no-restricted-syntax',
    ],
    [
      'an address assigned to window.location.href (#730)',
      web,
      'web',
      'src/features/invitations/land.ts',
      'export const land = (path: string) => {\n  window.location.href = path;\n};\n',
      'no-restricted-syntax',
    ],
    [
      'an address assigned to window.location (#730)',
      web,
      'web',
      'src/features/invitations/land.ts',
      'export const land = (path: string) => {\n  window.location = path as unknown as Location;\n};\n',
      'no-restricted-syntax',
    ],
    [
      'a mutation without meta (ADR 0030)',
      web,
      'web',
      'src/features/projects/mutations.ts',
      "import { useMutation } from '@tanstack/react-query';\nexport const useSave = () => useMutation({ mutationFn: async () => 1 });\n",
      'no-restricted-syntax',
    ],
    [
      'a mutation whose only meta is deeper than its options (ADR 0030)',
      web,
      'web',
      'src/features/projects/mutations.ts',
      "import { useMutation } from '@tanstack/react-query';\nexport const useSave = () =>\n  useMutation({ mutationFn: () => Promise.resolve({ meta: 1 }) });\n",
      'no-restricted-syntax',
    ],
    [
      'a mutation with options not written in place (ADR 0030)',
      web,
      'web',
      'src/features/projects/mutations.ts',
      "import { useMutation } from '@tanstack/react-query';\nconst options = { meta: { personChange: true }, mutationFn: () => Promise.resolve(1) };\nexport const useSave = () => useMutation(options);\n",
      'no-restricted-syntax',
    ],
    [
      'the code of an error that forgets a failed connection (#806)',
      web,
      'web',
      'src/features/projects/error-code.ts',
      "import { ApiError } from '../../lib/errors/api-error.js';\nexport const codeOf = (error: unknown) =>\n  error instanceof ApiError ? error.code : undefined;\n",
      'no-restricted-syntax',
    ],
    [
      'the code of an error that forgets a failed connection, with another fallback (#806)',
      web,
      'web',
      'src/features/projects/error-code.ts',
      "import { ApiError } from '../../lib/errors/api-error.js';\nexport const codeOf = (error: unknown) =>\n  error instanceof ApiError ? error.code : null;\n",
      'no-restricted-syntax',
    ],
    [
      'a string literal in JSX next to the navigation rule of the web app (#730)',
      web,
      'web',
      'src/features/app-shell/reload.tsx',
      'export function Reload() {\n  return <p>Reload</p>;\n}\n',
      'no-restricted-syntax',
    ],
    [
      'the test of Playwright imported in an e2e spec (#730)',
      web,
      'web',
      'e2e/tickets.spec.ts',
      "import { expect, test } from '@playwright/test';\nexport const x = [expect, test];\n",
      'no-restricted-imports',
    ],
    [
      'a link part from the library in an e2e helper, next to the e2e test rule (#730)',
      web,
      'web',
      'e2e/links.ts',
      "import { TextLink } from '@trybun/ui/components/text-link';\nexport const x = TextLink;\n",
      'no-restricted-imports',
    ],
  ])('reports %s', async (_case, config, fixture, filePath, code, ruleId) => {
    expect(await ruleIds(config, fixture, filePath, code)).toContain(ruleId);
  });

  it.each([
    [
      'a parameter with its schema',
      server,
      'server',
      'src/modules/tickets/tickets.controller.ts',
      "import { Body, Controller, Post } from '@nestjs/common';\nimport { z } from 'zod';\n@Controller('tickets')\nexport class TicketsController {\n  @Post()\n  create(@Body({ schema: z.object({}) }) body: unknown) {\n    return body;\n  }\n}\n",
    ],
    [
      'process.env in the configuration',
      server,
      'server',
      'src/platform/config/config.module.ts',
      'export const env = process.env;\n',
    ],
    [
      'an allowed package import',
      web,
      'web',
      'src/features/tickets/ticket-schema.ts',
      "import { problemDetailsSchema } from '@trybun/contracts/problem-details';\nexport const x = problemDetailsSchema;\n",
    ],
    [
      'punctuation between expressions in JSX',
      web,
      'web',
      'src/features/tickets/ticket-key.tsx',
      'export function TicketKey({ project, num }: { project: string; num: number }) {\n  return (\n    <span>\n      {project}-{num}\n    </span>\n  );\n}\n',
    ],
    [
      'a string literal in a story',
      ui,
      'ui',
      'src/components/button.stories.tsx',
      'export function Primary() {\n  return <button type="button">Save</button>;\n}\n',
    ],
    [
      'theme tokens, the brand accent as fill and stroke, CSS variables and CSS-wide keywords in classes',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('bg-primary fill-brand-accent hover:stroke-brand-accent h-(--drawer-height) rounded-[inherit] [--bleed:3rem]');\n",
    ],
    [
      'an icon size token and the square sizes that are not icons',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn(\"size-8 *:size-11 [&_svg:not([class*='size-'])]:size-icon\");\n",
    ],
    [
      'motion tokens, a zero time and the easing keywords in classes',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('transition-opacity duration-fast ease-sheet data-swiping:duration-0 hover:ease-out focus:ease-linear data-open:[transition-duration:0s] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*var(--transition-duration-swipe))] [transition:transform_var(--transition-duration-stack)_var(--ease-emphasized),height_var(--transition-duration-default)] [--gap:0.75rem]');\n",
    ],
    [
      'an outline hidden only in the state that shows the ring or the highlight, and an element without one',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('focus-unmarked focus-visible:ring-2 focus-visible:outline-hidden focus-visible:after:outline-hidden focus:outline-hidden data-highlighted:outline-hidden [&_a]:focus-visible:outline-hidden md:focus-visible:outline-hidden! outline-2 -outline-offset-2');\n",
    ],
    [
      'theme classes in constants, functions and props named as classes (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "function Mark(props: { markClassName?: string }) {\n  return <span className={props.markClassName} />;\n}\nexport const BANNER_CLASS_NAME = 'flex gap-2';\nexport const BANNER_STYLES = { wide: ['p-4'], narrow: 'p-3' };\nexport const bannerClassName = (isWide: boolean) => (isWide ? 'p-4' : 'p-3');\nexport function Banner({ isWide }: { isWide: boolean }) {\n  return <Mark markClassName={isWide ? 'p-4' : 'p-3'} />;\n}\n",
    ],
    [
      'words that are not classes in names that only resemble the convention (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const bannerClass = 'premium';\nexport const BANNER_STYLE = 'outlined';\nexport const classification = 'internal note';\n",
    ],
    [
      'style values that are not classes in a variable named styles in camel case (#597)',
      ui,
      'ui',
      'src/components/banner.tsx',
      "export const tableStyles = { gridTemplateColumns: '100px 1fr' };\n",
    ],
    [
      'the configuration entry of cn, used by lib/utils.ts',
      ui,
      'ui',
      'src/components/banner.tsx',
      "import { createCn } from 'cn/config';\nexport const cn = createCn();\n",
    ],
    [
      'a radius of the theme roles and a fixed radius',
      ui,
      'ui',
      'src/components/banner.tsx',
      "const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn('rounded-control md:rounded-full');\n",
    ],
    [
      'the default export of a story file',
      ui,
      'ui',
      'src/components/button.stories.tsx',
      "const meta = { title: 'Components/Button' };\nexport default meta;\n",
    ],
    [
      'the wrapper of the application that binds the link of Next.js to a link part (#614)',
      web,
      'web',
      'src/features/app-shell/components/text-link.tsx',
      "import { TextLink as UiTextLink } from '@trybun/ui/components/text-link';\nexport const TextLink = UiTextLink;\n",
    ],
    [
      'the raw announce() in a place that keeps it (§18 situation map, A2)',
      web,
      'web',
      'src/features/tickets/components/visibility-choice.tsx',
      "import { announce } from '@trybun/ui/lib/announce';\nexport const x = announce;\n",
    ],
    [
      'announceChange() in the web application (§18 situation map, A2)',
      web,
      'web',
      'src/features/comments/components/comment-form.tsx',
      "import { announceChange } from '@trybun/ui/components/toast';\nexport const x = announceChange;\n",
    ],
    [
      'a link part imported from its wrapper, and other parts from the library (#614)',
      web,
      'web',
      'src/features/tickets/ticket-links.tsx',
      "import { Text } from '@trybun/ui/components/text';\nimport { TextLink } from '../app-shell/components/text-link.js';\nexport const x = [Text, TextLink];\n",
    ],
    [
      'a default export of a route file',
      web,
      'web',
      'src/app/(team)/tickets/[id]/page.tsx',
      'export default function TicketPage() {\n  return <main />;\n}\n',
    ],
    [
      'the console check of the tests replacing the console methods (#730)',
      ui,
      'ui',
      'test/setup/fail-on-console.ts',
      'const original = console.error;\nconsole.error = (...args: unknown[]) => original(...args);\n',
    ],
    [
      'the plain img element of the next/image stand-in of component tests (#730)',
      web,
      'web',
      'test/dom/next-image.tsx',
      'export function NextImage({ src }: { src: string }) {\n  return <img src={src} alt={src} />;\n}\n',
    ],
    [
      'the navigations of pageNavigation, and reading the address (#730)',
      web,
      'web',
      'src/lib/browser/page-navigation.ts',
      'export const pageNavigation = {\n  assign(url: string) {\n    window.location.assign(url);\n  },\n};\nexport const page = new URL(window.location.href);\n',
    ],
    [
      'a mutation that declares whether it is a change of the person (ADR 0030)',
      web,
      'web',
      'src/features/projects/mutations.ts',
      "import { useMutation } from '@tanstack/react-query';\nexport const useSave = () =>\n  useMutation({ meta: { personChange: true }, mutationFn: async () => 1 });\n",
    ],
    [
      'reading the address of the page outside pageNavigation (#730)',
      web,
      'web',
      'src/lib/forms/page.ts',
      'export const page = () => new URL(window.location.href);\n',
    ],
    [
      'the test of Playwright in e2e/test.ts (#730)',
      web,
      'web',
      'e2e/test.ts',
      "import { test as base } from '@playwright/test';\nexport const test = base;\n",
    ],
    [
      'the types and expect of Playwright in an e2e spec (#730)',
      web,
      'web',
      'e2e/tickets.spec.ts',
      "import { expect, type Page } from '@playwright/test';\nimport { test } from './test.js';\nexport const x = (page: Page) => [expect, test, page];\n",
    ],
  ])('accepts %s', async (_case, config, fixture, filePath, code) => {
    expect(await ruleIds(config, fixture, filePath, code)).toEqual([]);
  });

  describe('the colour mixes and dark variants of Tailwind classes (#581, #704)', () => {
    const MIX = 'instead of mixing a colour with transparency';
    const DARK = 'Dark mode works through the tokens alone';

    /**
     * The messages for the single class `className`. `no-restricted-classes` reports only the first
     * restriction a class matches, so a class gets at most one message of the token lint.
     */
    async function messagesOf(className) {
      const code = `const cn = (...classes: string[]) => classes.join(' ');\nexport const banner = cn(${JSON.stringify(className)});\n`;
      const reported = await messages(ui, 'ui', 'src/components/banner.tsx', code);
      return reported.map((message) => message.message);
    }

    // Each class compiles, in Tailwind 4.3.5, to `color-mix(… N%, transparent)` or a `--tw-*-alpha`.
    it.each([
      'bg-primary/50',
      'hover:text-primary/[0.7]',
      'focus-visible:ring-primary/(--alpha)',
      'bg-primary/2.5',
      '!bg-primary/[50%]',
      'bg-primary/50!',
      'group-hover/item:text-primary/50',
      'border-bs-primary/50',
      'border-x-primary/50',
      'divide-primary/50',
      'outline-primary/50',
      'ring-offset-primary/50',
      'inset-ring-primary/50',
      'shadow-raised/50',
      'inset-shadow-xs/50',
      'inset-shadow-sm/50',
      'drop-shadow-sm/50',
      'drop-shadow-md/50',
      'text-shadow-sm/50',
      'fill-primary/50',
      'stroke-primary/50',
      'from-primary/50',
      'via-primary/50',
      'to-primary/50',
      'accent-primary/50',
      'caret-primary/50',
      'placeholder-primary/50',
      'decoration-primary/50',
      'scrollbar-thumb-primary/50',
      'scrollbar-track-primary/[0.3]',
      'bg-(--overlay)/50',
      'text-(--muted-foreground)/50',
      'text-(number:--overlay)/50',
      'fill-brand-accent/50',
      'bg-(color:--overlay)/50',
      'text-(color:--overlay)/50',
      'border-(color:--overlay)/50',
      '[color:var(--primary)]/50',
      'hover:[background-color:var(--primary)]/[0.5]',
      'scrollbar-thumb-[color:var(--primary)]/50',
      'shimmer-color-primary/50',
    ])('reports %s as a colour mix', async (className) => {
      expect(await messagesOf(className)).toEqual([expect.stringContaining(MIX)]);
    });

    it.each([
      'dark:bg-primary',
      'md:dark:text-primary',
      'dark:md:bg-primary',
      '*:dark:bg-primary',
      'dark:-mt-1',
      'not-dark:bg-primary',
      'hover:not-dark:bg-primary',
      'group-dark:bg-primary',
      'group-dark/item:bg-primary',
      'not-group-dark:bg-primary',
      'peer-dark:bg-primary',
      'in-dark:bg-primary',
      'has-dark:bg-primary',
      '[.dark_&]:bg-primary',
      '[.dark&]:bg-primary',
      '[&:is(.dark_*)]:bg-primary',
      '[:where(.dark)_&]:bg-primary',
      'in-[.dark]:bg-primary',
      'group-[.dark]:bg-primary',
      'peer-[.dark]:bg-primary',
      'has-[.dark]:bg-primary',
      'not-[.dark_&]:bg-primary',
      '[.dark_&[data-open]]:bg-primary',
      '[&:not([hidden]):is(.dark_*)]:bg-primary',
      '[@media(prefers-color-scheme:dark)]:bg-primary',
      '[@media(prefers-color-scheme:light)]:bg-primary',
      'not-[@media(prefers-color-scheme:dark)]:bg-primary',
    ])('reports %s as a dark variant', async (className) => {
      expect(await messagesOf(className)).toEqual([expect.stringContaining(DARK)]);
    });

    it.each([
      // fractions of sizes and ratios
      'top-1/2',
      '-translate-y-1/2',
      'inset-1/2',
      'basis-1/3',
      'size-1/2',
      'aspect-4/3',
      // the line height of a text size
      'text-sm/6',
      'text-sm/[1.5]',
      'text-sm/(--line-height)',
      'text-xs/snug',
      'text-(length:--size)/6',
      'text-(size:--size)/6',
      'text-(percentage:--size)/6',
      // a CSS-wide keyword, which a browser cannot mix
      'text-[inherit]/50',
      // the interpolation of a gradient
      'bg-linear-to-r/srgb',
      'bg-radial/longer',
      'bg-linear-to-r/[in_oklab]',
      'bg-conic-90/[in_hsl_longer_hue]',
      'bg-linear-to-r/(--interpolation)',
      // the alpha of a mask, which paints no colour
      'mask-radial-to-primary/50',
      // a group named dark, a darker class and the colour scheme
      'group-hover/dark:bg-primary',
      '[.darker_&]:bg-primary',
      '[.dark-mode_&]:bg-primary',
      'scheme-dark',
      '[color-scheme:dark]',
      // arbitrary variants with nested brackets that do not select the theme
      '[&[data-open]]:bg-primary',
      "[&_svg:not([class*='size-'])]:size-icon",
    ])('accepts %s', async (className) => {
      expect(await messagesOf(className)).toEqual([]);
    });

    // The plugin would report such a class once in any case, as an arbitrary value, so the pattern
    // itself is checked.
    it.each(['bg-[url(/1.png)]', 'bg-[url(/a/b.png)]'])(
      'does not take the slash in an arbitrary value for a colour mix (%s)',
      (className) => {
        expect(new RegExp(COLOUR_MIX).test(className)).toBe(false);
      },
    );
  });

  // The command shims of pnpm set NODE_PATH to the folder that links every workspace package (the
  // tests always run with it, see vitest.config.js). A resolver that read it would take the imports
  // of the cases out of the fixtures, and `import-x/no-cycle` would parse the real packages and
  // their dependencies in a test.
  it('does not resolve an import of a fixture to a package of the repository (#625)', async () => {
    const cwd = join(FIXTURES, 'web');
    const file = join(cwd, 'src/app/(team)/tickets/[id]/page.tsx');
    const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: web });
    const { settings } = await eslint.calculateConfigForFile(file);
    const [resolver] = settings['import-x/resolver-next'];
    expect(resolver.resolve('@trybun/ui/components/back-link', file)).toEqual({ found: false });
  });

  it('reports a dependency cycle between modules', async () => {
    expect(await ruleIdsOfFile(server, 'server', 'src/modules/cycles/cycle-a.ts')).toContain(
      'import-x/no-cycle',
    );
  });

  // `ignoreExternal` makes `import-x/no-cycle` skip an import by package name that resolves outside
  // the package of the linted file, which includes the other workspace packages;
  // `import-x/internal-regex` keeps them. The two packages are linked the way pnpm links a declared
  // workspace dependency.
  describe('a dependency cycle between two @trybun packages', () => {
    let workspace;

    beforeAll(async () => {
      // The resolver returns real paths, and `no-cycle` compares them with the linted file: the
      // temporary folder may be reached through a link (`/var` on macOS, a short name on Windows).
      workspace = await realpath(await mkdtemp(join(tmpdir(), 'trybun-eslint-cycle-')));
      const packages = [
        [
          'first',
          'a',
          "import { b } from '@trybun/second/b';\nexport const a = (): number => b() + 1;\n",
        ],
        [
          'second',
          'b',
          "import { a } from '@trybun/first/a';\nexport const b = (): number => (a ? 1 : 0);\n",
        ],
      ];
      await mkdir(join(workspace, 'node_modules/@trybun'), { recursive: true });
      for (const [name, file, code] of packages) {
        await mkdir(join(workspace, name, 'src'), { recursive: true });
        await writeFile(
          join(workspace, name, 'package.json'),
          JSON.stringify({
            name: `@trybun/${name}`,
            type: 'module',
            exports: { './*': './src/*.ts' },
          }),
        );
        await writeFile(join(workspace, name, 'src', `${file}.ts`), code);
        // A junction needs no privilege on Windows; other systems ignore the type.
        await symlink(
          join(workspace, name),
          join(workspace, 'node_modules/@trybun', name),
          'junction',
        );
      }
    });

    afterAll(async () => {
      if (workspace) await rm(workspace, { recursive: true, force: true });
    });

    it('is reported', async () => {
      const eslint = new ESLint({
        cwd: workspace,
        overrideConfigFile: true,
        overrideConfig: [...library(), withoutTypes],
      });
      const [result] = await eslint.lintFiles([join(workspace, 'first/src/a.ts')]);
      expect(result.messages.map((message) => message.ruleId)).toContain('import-x/no-cycle');
    });
  });

  it.each([
    ['an interface with an I prefix', 'export interface ITicket {\n  id: string;\n}\n'],
    ['a boolean without is/has/can/should', 'export const shared = true;\n'],
    ['a class property in snake_case', 'export class Ticket {\n  ticket_key = 1;\n}\n'],
  ])('reports %s (naming convention)', async (_case, code) => {
    expect(
      await typedRuleIds(server, 'server', 'src/modules/tickets/naming-case.ts', code),
    ).toContain('@typescript-eslint/naming-convention');
  });

  it.each([
    ['a boolean with a prefix', 'export const isShared = true;\n'],
    ['an UPPER_SNAKE_CASE boolean constant', 'export const IS_PRODUCTION = false;\n'],
    [
      'a PascalCase type and a camelCase function',
      'export type Ticket = { id: string };\nexport function assignTicket(): void {}\n',
    ],
  ])('accepts %s (naming convention)', async (_case, code) => {
    expect(
      await typedRuleIds(server, 'server', 'src/modules/tickets/naming-case.ts', code),
    ).toEqual([]);
  });
});

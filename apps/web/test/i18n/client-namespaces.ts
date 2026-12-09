import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import ts from 'typescript';

/**
 * The namespaces of `next-intl` that the client components under each provider of messages read,
 * found by following the real import graph (ADR 0010, #729) instead of the folder of a feature: a
 * component of one feature rendered by another is checked against the route that renders it.
 *
 * A provider is a module that calls `pickClientMessages(…, '<route>')`: a layout that renders
 * `NextIntlClientProvider`, or a component a layout renders, as `AccountShell`. A module is a
 * client module when it starts with `'use client'` or is imported by a client module; only those
 * read the messages of the provider, Server Components read every namespace of the request.
 */

/** A namespace a route reads, with the chain of imports from an entry of the route to its reader. */
export interface NamespaceUse {
  namespace: string;
  chain: string[];
}

/** A provider of messages: its route, its module and the route of the provider around it. */
export interface Provider {
  route: string;
  file: string;
  parent: string | null;
}

export interface ClientNamespaces {
  providers: Provider[];
  /** The namespaces each route reads, the first chain that reaches each. */
  uses: Map<string, NamespaceUse[]>;
  /** What the analysis cannot decide; the check fails on each. */
  problems: string[];
}

interface ModuleInfo {
  isClient: boolean;
  imports: string[];
  namespaces: string[];
  route: string | null;
  problems: string[];
}

/** The files of Next.js that a segment renders inside its layouts. */
const SEGMENT_FILE = /[/\\](page|layout|template|error|not-found|loading|default)\.tsx?$/;

/** `global-error` replaces the root layout, so no provider is around it. */
const GLOBAL_ERROR = /[/\\]global-error\.tsx?$/;

export function analyseClientNamespaces(options: {
  /** The folder of the application's sources (`apps/web/src`), with the `app` folder of Next.js. */
  sources: string;
  /** The `tsconfig.json` whose paths resolve the imports, as `@trybun/ui/*`. */
  tsconfig: string;
  /** Imports are followed only into files below this folder (the repository). */
  root: string;
}): ClientNamespaces {
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(options.tsconfig, (path) => ts.sys.readFile(path)).config,
    ts.sys,
    dirname(options.tsconfig),
  );
  const host = ts.createCompilerHost(config.options);
  const modules = new Map<string, ModuleInfo>();
  const display = (file: string) => relative(options.sources, file).replaceAll('\\', '/');

  function moduleOf(file: string): ModuleInfo {
    const known = modules.get(file);
    if (known) return known;
    const info = parseModule(file, display(file));
    info.imports = info.imports.flatMap((specifier) => {
      const resolved = ts.resolveModuleName(specifier, file, config.options, host).resolvedModule;
      const target = resolved?.resolvedFileName;
      return target !== undefined &&
        target.startsWith(options.root) &&
        !target.includes('/node_modules/') &&
        !target.endsWith('.d.ts')
        ? [target]
        : [];
    });
    modules.set(file, info);
    return info;
  }

  const files = readdirSync(options.sources, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.(spec|stories)\.tsx?$/.test(file))
    .map((file) => join(options.sources, file));
  const problems: string[] = [];
  const providerRoute = new Map<string, string>();
  for (const file of files) {
    const info = moduleOf(file);
    problems.push(...info.problems);
    if (info.route !== null) providerRoute.set(file, info.route);
  }

  /**
   * The providers a module renders: those it imports, directly or through modules that are no
   * providers themselves (a provider's own imports render inside it).
   */
  function providersBelow(file: string): Set<string> {
    const found = new Set<string>();
    const seen = new Set<string>([file]);
    const stack = [...moduleOf(file).imports];
    while (stack.length > 0) {
      const target = stack.pop()!;
      if (seen.has(target)) continue;
      seen.add(target);
      if (providerRoute.has(target)) found.add(target);
      else stack.push(...moduleOf(target).imports);
    }
    return found;
  }

  const app = join(options.sources, 'app');
  /** The route a layout puts its segment under: its own, or that of the provider it renders. */
  function routeOfLayout(layout: string): string | null {
    if (!existsSync(layout)) return null;
    const own = providerRoute.get(layout);
    if (own !== undefined) return own;
    const rendered = new Set([...providersBelow(layout)].map((file) => providerRoute.get(file)!));
    if (rendered.size > 1) {
      problems.push(
        `${display(layout)}: renders the providers of ${[...rendered].sort().join(', ')}`,
      );
    }
    return [...rendered][0] ?? null;
  }
  /** The route of the nearest layout at or above a folder of `app`. */
  function routeAbove(folder: string): string | null {
    for (let current = folder; current.startsWith(app); current = dirname(current)) {
      const route = routeOfLayout(join(current, 'layout.tsx'));
      if (route !== null) return route;
    }
    return null;
  }

  // The entries of each route: the segment files under its provider, and a provider component
  // itself (its imports render inside the provider it creates).
  const entries = new Map<string, string[]>();
  const enter = (route: string, file: string) =>
    entries.set(route, [...(entries.get(route) ?? []), file]);
  for (const file of files) {
    if (GLOBAL_ERROR.test(file)) {
      if (clientUses([file]).length > 0) {
        problems.push(`${display(file)}: reads messages, but no provider is around it`);
      }
    } else if (SEGMENT_FILE.test(file)) {
      const route = routeAbove(dirname(file));
      if (route === null) problems.push(`${display(file)}: no provider of messages above it`);
      else enter(route, file);
    } else if (providerRoute.has(file)) {
      enter(providerRoute.get(file)!, file);
    }
  }

  // The parent of a provider: for a layout, the route above its folder; for a provider component,
  // the route of the layouts that render it.
  const providers: Provider[] = [...providerRoute].map(([file, route]) => {
    const parents = SEGMENT_FILE.test(file)
      ? [routeAbove(dirname(dirname(file)))]
      : files
          .filter((layout) => /[/\\]layout\.tsx?$/.test(layout))
          .filter((layout) => !providerRoute.has(layout) && providersBelow(layout).has(file))
          .map((layout) => routeAbove(dirname(dirname(layout))));
    const distinct = [...new Set(parents)];
    if (distinct.length > 1) {
      problems.push(
        `${display(file)}: rendered under the providers of ${[...distinct].sort().join(', ')}`,
      );
    }
    return { route, file: display(file), parent: distinct[0] ?? null };
  });

  /** The namespaces the client modules reachable from the entries read, and the chains. */
  function clientUses(starts: string[]): NamespaceUse[] {
    const found = new Map<string, string[]>();
    const seen = new Set<string>();
    const stack = starts.map((file) => ({ file, isClient: false, chain: [file] }));
    while (stack.length > 0) {
      const { file, isClient: isImportedByClient, chain } = stack.pop()!;
      // Another provider replaces the messages: its modules are checked under its own route.
      if (chain.length > 1 && providerRoute.has(file)) continue;
      const info = moduleOf(file);
      const isClient = isImportedByClient || info.isClient;
      if (seen.has(`${isClient} ${file}`)) continue;
      seen.add(`${isClient} ${file}`);
      if (isClient) {
        for (const namespace of info.namespaces) {
          if (!found.has(namespace)) found.set(namespace, chain.map(display));
        }
      }
      for (const target of info.imports) {
        stack.push({ file: target, isClient, chain: [...chain, target] });
      }
    }
    return [...found].map(([namespace, chain]) => ({ namespace, chain }));
  }

  const uses = new Map([...entries].map(([route, starts]) => [route, clientUses(starts)] as const));
  return { providers, uses, problems };
}

/** The imports, the `useTranslations` namespaces and the provider route of one module. */
function parseModule(file: string, name: string): ModuleInfo {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const info: ModuleInfo = {
    isClient: false,
    imports: [],
    namespaces: [],
    route: null,
    problems: [],
  };
  for (const statement of source.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break;
    if (statement.expression.text === 'use client') info.isClient = true;
  }
  /** The local names of `useTranslations`, and of the whole module `next-intl`. */
  const hooks = new Set<string>();
  const modulesOfIntl = new Set<string>();
  /** A call of the hook: `useTranslations(…)`, an alias of it, or `intl.useTranslations(…)`. */
  const isHook = (node: ts.Node) =>
    (ts.isIdentifier(node) && hooks.has(node.text)) ||
    (ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      modulesOfIntl.has(node.expression.text) &&
      node.name.text === 'useTranslations');
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      if (node.moduleSpecifier.text === 'next-intl' && named && ts.isNamedImports(named)) {
        for (const element of named.elements) {
          if ((element.propertyName ?? element.name).text === 'useTranslations') {
            hooks.add(element.name.text);
          }
        }
      }
      if (node.moduleSpecifier.text === 'next-intl' && named && ts.isNamespaceImport(named)) {
        modulesOfIntl.add(named.name.text);
      }
      const isTypeOnly =
        clause?.isTypeOnly === true ||
        (clause?.name === undefined &&
          named !== undefined &&
          ts.isNamedImports(named) &&
          named.elements.length > 0 &&
          named.elements.every((element) => element.isTypeOnly));
      if (!isTypeOnly) info.imports.push(node.moduleSpecifier.text);
    } else if (
      ts.isExportDeclaration(node) &&
      !node.isTypeOnly &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      // A module that passes the hook on hides its readers: they import it from here.
      const clause = node.exportClause;
      if (
        node.moduleSpecifier.text === 'next-intl' &&
        (clause === undefined ||
          !ts.isNamedExports(clause) ||
          clause.elements.some(
            (element) => (element.propertyName ?? element.name).text === 'useTranslations',
          ))
      ) {
        info.problems.push(`${name}: re-exports useTranslations, which hides its readers`);
      }
      info.imports.push(node.moduleSpecifier.text);
    } else if (
      isHook(node) &&
      !(ts.isCallExpression(node.parent) && node.parent.expression === node) &&
      !ts.isImportSpecifier(node.parent) &&
      !ts.isTypeQueryNode(node.parent) &&
      !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)
    ) {
      // The hook as a value – an alias, a re-export, an argument – hides the namespaces it reads.
      info.problems.push(`${name}: useTranslations used other than by a call: ${node.getText()}`);
    } else if (ts.isCallExpression(node)) {
      const [first, second] = node.arguments;
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        if (first !== undefined && ts.isStringLiteralLike(first)) info.imports.push(first.text);
        else info.problems.push(`${name}: an import() of a module that is not a literal string`);
      } else if (isHook(node.expression)) {
        if (first === undefined) {
          info.problems.push(`${name}: useTranslations() without a namespace reads every message`);
        } else if (ts.isStringLiteralLike(first)) {
          info.namespaces.push(first.text.split('.')[0]!);
        } else {
          info.problems.push(
            `${name}: a namespace that is not a literal string: ${first.getText()}`,
          );
        }
      } else if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'pickClientMessages'
      ) {
        if (second !== undefined && ts.isStringLiteralLike(second)) info.route = second.text;
        else info.problems.push(`${name}: pickClientMessages without a literal route`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return info;
}

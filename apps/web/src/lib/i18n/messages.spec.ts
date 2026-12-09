import { join } from 'node:path';
import { CATALOGUES } from '@trybun/i18n/catalogues';
import { PSEUDO_LOCALE } from '@trybun/i18n/pseudo';
import { pseudoLocalize } from '@trybun/i18n/pseudo/messages';
import { describe, expect, it } from 'vitest';
import { analyseClientNamespaces } from '../../../test/i18n/client-namespaces.js';
import {
  CLIENT_NAMESPACES,
  type ClientMessagesRoute,
  getWebMessages,
  pickClientMessages,
} from './messages.js';

describe('getWebMessages', () => {
  it.each(['en', 'pl'] as const)(
    'returns the %s messages without the server namespaces',
    (locale) => {
      const messages = getWebMessages(locale);

      expect(Object.keys(messages)).not.toContain('emails');
      expect(Object.keys(messages)).not.toContain('keycloak');
      expect(messages.signIn).toEqual(CATALOGUES[locale].signIn);
    },
  );
});

describe('getWebMessages of the pseudo-locale', () => {
  it('returns the stretched English messages without the server namespaces', () => {
    const messages = getWebMessages(PSEUDO_LOCALE);

    expect(Object.keys(messages)).not.toContain('emails');
    expect(Object.keys(messages)).not.toContain('keycloak');
    expect(messages.signIn).toEqual(pseudoLocalize(CATALOGUES.en).signIn);
    expect(messages.signIn).not.toEqual(CATALOGUES.en.signIn);
  });

  it('generates them once', () => {
    expect(getWebMessages(PSEUDO_LOCALE).app).toBe(getWebMessages(PSEUDO_LOCALE).app);
  });
});

describe('pickClientMessages', () => {
  it.each(['en', 'pl'] as const)('passes the %s texts of the route only', (locale) => {
    const messages = pickClientMessages(getWebMessages(locale), 'projects');

    expect(Object.keys(messages).sort()).toEqual([...CLIENT_NAMESPACES.projects].sort());
    expect(messages.projects).toEqual(CATALOGUES[locale].projects);
  });

  it('passes no texts of a feature to the sign-in and the empty shell', () => {
    for (const route of ['root', 'signIn', 'shell'] as const) {
      expect(Object.keys(pickClientMessages(getWebMessages('en'), route))).not.toContain(
        'projects',
      );
    }
  });
});

const WEB = join(import.meta.dirname, '../../..');

/** The namespaces each route reads, along the real import graph (ADR 0010, #729). */
const ANALYSIS = analyseClientNamespaces({
  sources: join(WEB, 'src'),
  tsconfig: join(WEB, 'tsconfig.json'),
  root: join(WEB, '../..'),
});

/** The routes inside a route: those whose provider is under it, directly or not. */
function routesInside(route: string): Set<string> {
  const inside = new Set<string>();
  for (let hasGrown = true; hasGrown;) {
    hasGrown = false;
    for (const provider of ANALYSIS.providers) {
      const parent = provider.parent;
      if (
        parent !== null &&
        (parent === route || inside.has(parent)) &&
        !inside.has(provider.route)
      ) {
        inside.add(provider.route);
        hasGrown = true;
      }
    }
  }
  return inside;
}

describe('CLIENT_NAMESPACES', () => {
  it('contain the namespaces of their parent layouts', () => {
    const { root, shell, ...routes } = CLIENT_NAMESPACES;
    for (const namespaces of [shell, ...Object.values(routes)]) {
      expect(namespaces).toEqual(expect.arrayContaining([...root]));
    }
    expect(routes.administration).toEqual(expect.arrayContaining([...shell]));
    expect(routes.projects).toEqual(expect.arrayContaining([...shell]));
    expect(routes.organizations).toEqual(expect.arrayContaining([...routes.administration]));
    expect(routes.accounts).toEqual(expect.arrayContaining([...routes.administration]));
    expect(routes.settings).toEqual(expect.arrayContaining([...shell]));
    expect(routes.portal).toEqual(expect.arrayContaining([...shell]));
    expect(routes.tickets).toEqual(expect.arrayContaining([...shell]));
  });

  it('are known to the analysis of the import graph', () => {
    expect(ANALYSIS.problems).toEqual([]);
    expect(Object.keys(CLIENT_NAMESPACES).sort()).toEqual(
      [...new Set(ANALYSIS.providers.map((provider) => provider.route))].sort(),
    );
  });

  // A component of one feature that another renders is checked on the route that renders it: the
  // chain of imports names where it comes from (#729).
  it.each([...ANALYSIS.uses.keys()])('provide every namespace the route %s reads', (route) => {
    const provided: readonly string[] = CLIENT_NAMESPACES[route as ClientMessagesRoute];
    const missing = ANALYSIS.uses
      .get(route)!
      .filter(({ namespace }) => !provided.includes(namespace))
      .map(({ namespace, chain }) => `${namespace}: ${chain.join(' -> ')}`);

    expect(missing).toEqual([]);
  });

  // A route passes its parent's namespaces on to the routes inside it; a namespace of its own is
  // needed by it or by one of them.
  it.each(Object.keys(CLIENT_NAMESPACES))(
    'provide no namespace the route %s never reads',
    (route) => {
      const readers = [route, ...routesInside(route)];
      const read = new Set(
        readers.flatMap((reader) => (ANALYSIS.uses.get(reader) ?? []).map((use) => use.namespace)),
      );
      const inherited = new Set(
        ANALYSIS.providers
          .filter((provider) => provider.route === route && provider.parent !== null)
          .flatMap((provider) => [...CLIENT_NAMESPACES[provider.parent as ClientMessagesRoute]]),
      );
      const unused = CLIENT_NAMESPACES[route as ClientMessagesRoute].filter(
        (namespace) => !read.has(namespace) && !inherited.has(namespace),
      );

      expect(unused).toEqual([]);
    },
  );
});

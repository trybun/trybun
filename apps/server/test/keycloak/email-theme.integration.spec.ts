// The e-mail theme `trybun` against the e-mail templates and messages of the pinned Keycloak image
// (change specification 2026-12-05-keycloak-sign-in-theme.md, points 11 and 12): every e-mail a
// user of the realm can receive goes out with Trybun's texts, and a Keycloak update that changes
// what a template passes to a message fails here, so the texts change with it. Example: Keycloak's
// commit bacb4136b turned `{3}` of `executeActions` from text into an `<ol>` list without changing
// the number of arguments. The image is only read, Keycloak is not started.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { readThemesJar } from './themes-jar.js';

const MESSAGES_DIR = join(import.meta.dirname, '../../../../packages/i18n/messages');
/** The layout macro of the e-mail theme, generated from the tokens (point 9). */
const LAYOUT = readFileSync(
  join(import.meta.dirname, '../../../../docker/keycloak/themes/trybun/email/html/template.ftl'),
  'utf8',
);
const LOCALES = ['en', 'pl'] as const;

/** The e-mails of point 11, by template name: every one a user of the realm can receive. */
const COVERED = [
  'email-update-confirmation',
  'email-verification',
  'email-verification-with-code',
  'event-login_error',
  'event-remove_credential',
  'event-remove_totp',
  'event-update_credential',
  'event-update_password',
  'event-update_totp',
  'event-user_disabled_by_permanent_lockout',
  'event-user_disabled_by_temporary_lockout',
  'executeActions',
  'identity-provider-link',
  'org-invite',
  'password-reset',
  'workflow-notification',
];

/**
 * The e-mails left with Keycloak's texts, with their messages: `email-test` goes only to an
 * Administrator testing the SMTP settings, `verifiable-credential-offer` belongs to the preview
 * feature `oid4vc-vci`, which is off.
 */
const EXCLUDED = new Map([
  ['email-test', /^emailTest/],
  ['verifiable-credential-offer', /^verifiableCredentialOffer/],
]);

/**
 * The messages of a `.properties` file by key, one line per message as Keycloak writes them. Any
 * other line than a message, a comment or an empty one fails, so no message is skipped unseen.
 */
function properties(file: Buffer | undefined): Map<string, string> {
  const messages = new Map<string, string>();
  for (const line of (file ?? Buffer.alloc(0)).toString('utf8').split('\n')) {
    if (/^\s*([#!].*)?$/.test(line)) continue;
    const match = /^([A-Za-z][\w.-]*)=(.*)$/.exec(line);
    if (match?.[1] === undefined) throw new Error(`A line the test cannot read: ${line}`);
    messages.set(match[1], match[2] ?? '');
  }
  return messages;
}

/** Every `msg(…)` call of a template, whitespace collapsed, with nested parentheses. */
function messageCalls(template: string): string[] {
  const calls: string[] = [];
  for (
    let start = template.indexOf('msg(');
    start !== -1;
    start = template.indexOf('msg(', start + 1)
  ) {
    let depth = 0;
    let end = start + 3;
    do {
      if (template[end] === '(') depth += 1;
      if (template[end] === ')') depth -= 1;
      end += 1;
    } while (depth > 0 && end < template.length);
    calls.push(template.slice(start, end).replaceAll(/\s+/g, ' '));
  }
  return calls;
}

/** The arguments of a call `msg("key", a, f(b))` split at top-level commas. */
function callArguments(call: string): string[] {
  const inner = call.slice('msg('.length, -1);
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of inner) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current.trim());
  return parts;
}

/** The argument numbers a message uses, e.g. `[0, 3]` of "Open {0} within {3}". */
function argumentNumbers(message: string): number[] {
  // `<link3>text</link3>` of an HTML body links to argument 3.
  const numbers = [...message.matchAll(/\{(\d+)|<link(\d+)>/g)].map(([, n, link]) =>
    Number(n ?? link),
  );
  return [...new Set(numbers)].sort((a, b) => a - b);
}

describe('E-mail theme against the e-mails of the pinned Keycloak', () => {
  let templates: Map<string, string>;
  let upstreamEmail: Map<string, string>;
  let upstreamLogin: Map<string, string>;
  const ours = Object.fromEntries(
    LOCALES.map((locale) => {
      const catalogue = JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), 'utf8')) as {
        keycloak: { email: Record<string, string> };
      };
      return [locale, catalogue.keycloak.email];
    }),
  ) as Record<(typeof LOCALES)[number], Record<string, string>>;

  beforeAll(async () => {
    const jar = await readThemesJar(
      (path) =>
        /^theme\/base\/email\/(html|text)\/[\w-]+\.ftl$/.test(path) ||
        path === 'theme/base/email/messages/messages_en.properties' ||
        path === 'theme/base/login/messages/messages_en.properties',
    );
    templates = new Map(
      [...jar]
        .filter(([path]) => path.endsWith('.ftl'))
        .map(([path, content]) => [
          path.replace('theme/base/email/', ''),
          content.toString('utf8'),
        ]),
    );
    upstreamEmail = properties(jar.get('theme/base/email/messages/messages_en.properties'));
    upstreamLogin = properties(jar.get('theme/base/login/messages/messages_en.properties'));
  }, 180_000);

  it('covers or excludes every e-mail template', () => {
    for (const kind of ['html', 'text']) {
      const names = [...templates.keys()]
        .filter((path) => path.startsWith(`${kind}/`) && path !== `${kind}/template.ftl`)
        .map((path) => path.slice(kind.length + 1, -'.ftl'.length))
        .sort();
      expect(names, `the ${kind} e-mails of Keycloak`).toEqual(
        [...COVERED, ...EXCLUDED.keys()].sort(),
      );
    }
  });

  it.each(LOCALES)('has a text of its own for every message of the e-mails (%s)', (locale) => {
    const excluded = [...EXCLUDED.values()];
    const needed = [
      ...[...upstreamEmail.keys()].filter((key) => !excluded.some((prefix) => prefix.test(key))),
      // The names of the required actions of the action e-mail, also the ones only the login
      // bundle of Keycloak names.
      ...[...upstreamLogin.keys()].filter((key) => key.startsWith('requiredAction.')),
    ];
    const missing = [...new Set(needed)].filter((key) => typeof ours[locale][key] !== 'string');
    expect(missing).toEqual([]);
  });

  it('records what every template passes to its messages', () => {
    const calls = Object.fromEntries(
      [...templates]
        .filter(([path]) => !path.endsWith('/template.ftl'))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([path, template]) => [path, messageCalls(template)]),
    );
    expect(calls).toMatchSnapshot();
  });

  it('records the arguments of the messages Trybun overrides', () => {
    const placeholders = Object.fromEntries(
      Object.keys(ours.en)
        .filter((key) => upstreamEmail.has(key) || upstreamLogin.has(key))
        .sort()
        .map((key): [string, string[]] => {
          const message = upstreamEmail.get(key) ?? upstreamLogin.get(key) ?? '';
          return [key, [...message.matchAll(/\{[^{}]*\}/g)].map(([placeholder]) => placeholder)];
        }),
    );
    expect(placeholders).toMatchSnapshot();
  });

  // A named link, its fallback address and the address of the plain text lead to the same place.
  it.each(LOCALES)('links every action of an e-mail to one argument (%s)', (locale) => {
    const mismatched = Object.entries(ours[locale])
      .filter(([key, message]) => key.endsWith('Html') && /<link\d+>/.test(message))
      .filter(([key, message]) => {
        const named = [...message.matchAll(/<link(\d+)>/g)].map(([, n]) => n);
        const fallback = [...message.matchAll(/<link>\{(\d+)\}<\/link>/g)].map(([, n]) => n);
        const text = ours[locale][key.replace(/Html$/, '')] ?? '';
        const address = text
          .split('\n\n')
          .map((paragraph) => /^\{(\d+)\}$/.exec(paragraph)?.[1])
          .filter((n): n is string => n !== undefined);
        const all = new Set([...named, ...fallback, ...address]);
        return all.size !== 1 || fallback.length !== 1 || address.length !== 1;
      })
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  // Keys a template picks at run time (`requiredAction.${…}`, the subject and message keys of
  // `workflow-notification`) are in the snapshot of the calls instead.
  it.each(LOCALES)('uses no argument a template does not pass (%s)', (locale) => {
    const passed = new Map<string, number>();
    // Keycloak's templates and the layout of the theme, which passes its own messages.
    for (const template of [...templates.values(), LAYOUT]) {
      for (const call of messageCalls(template)) {
        const [key, ...values] = callArguments(call);
        const literal = /^["']([^"'$]+)["']$/.exec(key ?? '')?.[1];
        if (literal !== undefined) {
          passed.set(literal, Math.min(passed.get(literal) ?? 99, values.length));
        }
      }
    }
    const tooMany = [...passed]
      .filter(([key]) => key in ours[locale])
      .filter(([key, count]) => argumentNumbers(ours[locale][key] ?? '').some((n) => n >= count))
      .map(([key]) => key);
    expect(tooMany).toEqual([]);
  });

  // Keys Keycloak formats in Java (subjects, link-expiry units, required-action names) or picks at
  // run time get the arguments of Keycloak's own text.
  it.each(LOCALES)(
    "uses only the arguments of Keycloak's text for the other keys (%s)",
    (locale) => {
      const named = new Set(
        [...templates.values(), LAYOUT].flatMap((template) =>
          messageCalls(template)
            .map((call) => /^["']([^"'$]+)["']$/.exec(callArguments(call)[0] ?? '')?.[1])
            .filter((key): key is string => key !== undefined),
        ),
      );
      const extra = Object.entries(ours[locale])
        .filter(([key]) => !named.has(key))
        .filter(([key, message]) => {
          const upstream = upstreamEmail.get(key) ?? upstreamLogin.get(key);
          expect(upstream, `${key} is a message of Keycloak`).toBeDefined();
          const allowed = new Set(argumentNumbers(upstream ?? ''));
          return argumentNumbers(message).some((n) => !allowed.has(n));
        })
        .map(([key]) => key);
      expect(extra).toEqual([]);
    },
  );
});

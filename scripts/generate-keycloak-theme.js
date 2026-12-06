// Generates the Keycloak theme `trybun` (§13.1, §14.2, change specification
// 2026-12-05-keycloak-sign-in-theme.md), the whole folder docker/keycloak/themes/trybun:
// - the login theme (`login/`): `theme.properties` and one `messages_<locale>.properties` per
//   catalogue from the `keycloak.login` messages, the design tokens of `@trybun/ui`
//   (`resources/css/trybun-tokens.css`), the Manrope files with their licence (`resources/fonts/`)
//   and the outlined mark and favicon of `docs/brand` (`resources/img/`);
// - the e-mail theme (`email/`), once the catalogues have `keycloak.email` messages:
//   `theme.properties`, the messages, the layout `html/template.ftl` with the token values and the
//   e-mail mark of `docs/brand` (`resources/img/`).
// The mapping layer `login/resources/css/trybun.css`, the scripts of `login/resources/js/` and the
// few copied templates are written by hand. `--check` only compares the files with their sources
// and fails when they differ (`pnpm lint`).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, relative, sep } from 'node:path';
import process from 'node:process';
import {
  isArgumentElement,
  isDateElement,
  isLiteralElement,
  isPluralElement,
  isPoundElement,
  isTagElement,
  isTimeElement,
  parse,
} from '@formatjs/icu-messageformat-parser';
import { FONT_FILES, readFontFaces, readTokens, renderTokens } from './keycloak-theme-tokens.js';

const ROOT = join(import.meta.dirname, '..');
const MESSAGES_DIR = join(ROOT, 'packages/i18n/messages');
/** The theme `trybun`: its login theme in `login/`, its e-mail theme in `email/`. */
export const THEME_DIR = join(ROOT, 'docker/keycloak/themes/trybun');
const GLOBALS_CSS = join(ROOT, 'packages/ui/src/styles/globals.css');
const FONTSOURCE_DIR = dirname(
  createRequire(import.meta.url).resolve('@fontsource-variable/manrope/package.json'),
);
/** Folders whose every file the generator writes, so a file it no longer writes is stale. */
const GENERATED_DIRS = [
  'login/messages',
  'login/resources/fonts',
  'login/resources/img',
  'email/messages',
  'email/resources/img',
  'email/html',
];
/**
 * The files of the theme written by hand: the copied templates (each names the upstream template it
 * copies, checked by apps/server/test/keycloak/theme-templates.integration.spec.ts), the mapping
 * layer and the accessibility script.
 */
export const HAND_WRITTEN_FILES = [
  'login/login-reset-password.ftl',
  'login/resources/css/trybun.css',
  'login/resources/js/trybun-accessibility.js',
  'login/resources/js/trybun-title.js',
];
const BRAND_DIR = join(ROOT, 'docs/brand');

const HEADER = [
  '# Generated from packages/i18n/messages by scripts/generate-keycloak-theme.js.',
  '# Do not edit: change the catalogues and run `pnpm build`.',
];
// A Keycloak message key, e.g. `doLogIn` or `requiredAction.CONFIGURE_TOTP`.
const KEY = /^[A-Za-z][A-Za-z0-9._-]*$/;

/** A positional argument of Keycloak (`0`, `1`…). */
const POSITIONAL = /^\d+$/;

/**
 * One case of an ICU `plural` as the text of a Java `ChoiceFormat` case: literal text, and `#` as
 * the argument. The text may not hold the characters a choice case or a message format reads; in
 * an HTML body it is HTML-escaped like any literal text.
 * @param {import('@formatjs/icu-messageformat-parser').MessageFormatElement[]} elements
 * @param {string} argument
 * @param {string} message
 * @param {boolean} html
 */
function toChoiceCase(elements, argument, message, html) {
  return elements
    .map((element) => {
      if (isPoundElement(element)) return `{${argument}}`;
      if (isLiteralElement(element) && !/[|#<≤{}']/.test(element.value)) {
        return html ? escapeHtml(element.value) : element.value;
      }
      throw new Error(`A plural case holds only text and #, without | # < ≤ { } ': ${message}`);
    })
    .join('');
}

/** The styles of a date or time that Java's `MessageFormat` has under the same names. */
const DATE_TIME_STYLES = new Set(['short', 'medium', 'long', 'full']);

/** The rich-text tags of an HTML e-mail body that become the HTML element of the same name. */
const HTML_TAGS = new Set(['p', 'strong', 'ol', 'li']);

/** Literal text inside an HTML body: `&`, `<`, `>` and `"` as character references. */
function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * ICU elements as a Java `MessageFormat` pattern.
 * @param {import('@formatjs/icu-messageformat-parser').MessageFormatElement[]} elements
 * @param {string} message the whole message, for the errors
 * @param {boolean} html whether rich-text tags become HTML and literal text is HTML-escaped
 * @returns {string}
 */
function toPattern(elements, message, html) {
  return elements
    .map((element) => {
      if (isLiteralElement(element)) {
        const text = html ? escapeHtml(element.value) : element.value;
        return text.replaceAll("'", "''").replaceAll(/[{}]/g, "'$&'");
      }
      if (isArgumentElement(element) && POSITIONAL.test(element.value)) {
        return `{${element.value}}`;
      }
      if (isPluralElement(element) && POSITIONAL.test(element.value)) {
        const cases = Object.keys(element.options).sort().join(',');
        if (element.pluralType !== 'cardinal' || element.offset !== 0 || cases !== 'one,other') {
          throw new Error(`A plural has exactly the cases one and other, no offset: ${message}`);
        }
        const [one, other] = ['one', 'other'].map((name) =>
          toChoiceCase(element.options[name].value, element.value, message, html),
        );
        return `{${element.value},choice,0#${other}|1#${one}|1<${other}}`;
      }
      if (
        (isDateElement(element) || isTimeElement(element)) &&
        POSITIONAL.test(element.value) &&
        typeof element.style === 'string' &&
        DATE_TIME_STYLES.has(element.style)
      ) {
        // E.g. `{0, date, long}`: Java formats it in the language of the e-mail, with the time
        // zone in the style `long` of a time.
        return `{${element.value},${isDateElement(element) ? 'date' : 'time'},${element.style}}`;
      }
      if (html && isTagElement(element)) {
        const { value: tag, children } = element;
        if (HTML_TAGS.has(tag)) {
          return `<${tag}>${toPattern(children, message, html)}</${tag}>`;
        }
        if (tag === 'br' && children.length === 0) return '<br></br>';
        // `<link0>Set a new password</link0>`: a link to the address of argument 0, named by its
        // text (WCAG 2.4.4; #685).
        const linkTo = /^link(\d+)$/.exec(tag)?.[1];
        if (linkTo !== undefined && children.length > 0 && !children.some(isTagElement)) {
          return `<a href="{${linkTo}}">${toPattern(children, message, html)}</a>`;
        }
        const [argument] = children;
        if (
          tag === 'link' &&
          children.length === 1 &&
          isArgumentElement(argument) &&
          POSITIONAL.test(argument.value)
        ) {
          return `<a href="{${argument.value}}">{${argument.value}}</a>`;
        }
        throw new Error(
          `Only <p>, <strong>, <ol>, <li>, an empty <br></br>, <link> around one positional argument and <linkN>text</linkN> are allowed: ${message}`,
        );
      }
      throw new Error(
        `Only text, positional arguments ({0}), their plural, date and time are allowed${html ? ', with rich-text tags' : ''}: ${message}`,
      );
    })
    .join('');
}

/**
 * An ICU message as a Java `MessageFormat` pattern, which Keycloak applies to its messages.
 * Keycloak passes positional arguments, so only literal text, `{0}`, `{1}`… and a `plural` of a
 * positional argument with the cases `one` and `other` are allowed. A `plural` becomes a Java
 * `ChoiceFormat` in Keycloak's own form, `{0,choice,0#other|1#one|1<other}`: `one` for 1 and
 * `other` for every other number, 0 included – enough for the Polish genitive of the link-expiry
 * units ("1 minuty", "2 minut", "22 minut"; change specification 2026-12-05, point 2).
 *
 * A date or a time of a positional argument with an ICU style (`{0, date, long}`, `{0, time, long}`;
 * short, medium, long or full) keeps the style, which Java formats in the language of the e-mail.
 *
 * With `html` (the bodies of HTML e-mails, keys ending in `Html`), the rich-text tags of the
 * application become HTML: `<p>`, `<strong>`, `<ol>`, `<li>`, `<br></br>` (an empty tag, as `<br>`
 * does not parse), `<linkN>text</linkN>`, which becomes `<a href="{N}">text</a>`, and
 * `<link>{n}</link>`, which becomes `<a href="{n}">{n}</a>`; any other tag fails. Literal text is HTML-escaped, so a `<br/>` or `<img/>`, which the parser reads as text,
 * arrives as text, never as markup.
 * @param {string} message
 * @param {{ html?: boolean }} [options]
 */
export function toJavaMessageFormat(message, { html = false } = {}) {
  return toPattern(parse(message), message, html);
}

/** A value of a `.properties` file: ASCII only, with Unicode escapes for everything else. */
function escapeValue(value) {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replace(/^\s/, (space) => `\\${space}`)
    .replaceAll(
      /[^\x20-\x7e]/g,
      (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
    );
}

/**
 * The messages of one bundle of one locale as a `.properties` file.
 * @param {string} bundle `login` or `email`
 * @param {string} locale
 * @param {Record<string, unknown>} messages
 */
function renderMessages(bundle, locale, messages) {
  const lines = Object.entries(messages).map(([key, message]) => {
    if (!KEY.test(key) || typeof message !== 'string') {
      throw new Error(
        `keycloak.${bundle}.${key} (${locale}) must be a message with a Keycloak key`,
      );
    }
    // The HTML bodies of the e-mails take rich text (change specification point 2).
    const html = bundle === 'email' && key.endsWith('Html');
    return `${key}=${escapeValue(toJavaMessageFormat(message, { html }))}`;
  });
  return [...HEADER, ...lines.sort(), ''].join('\n');
}

/**
 * The pattern of a page title of one catalogue, `app.titlePart` with the heading as `part` and
 * `app.title` as `rest`: the text before and after the heading, as the application builds its own
 * titles ("Sign in – Trybun"; change specification point 7).
 * @param {Record<string, unknown>} catalogue
 * @param {string} locale
 * @returns {{ before: string, after: string }}
 */
export function titlePattern(catalogue, locale) {
  const app = /** @type {{ title?: unknown, titlePart?: unknown }} */ (catalogue.app ?? {});
  if (typeof app.title !== 'string' || typeof app.titlePart !== 'string') {
    throw new Error(`app.title and app.titlePart (${locale}) make the titles of the sign-in pages`);
  }
  // `app.title` as the application formats it (ICU): text only, quotes resolved.
  const title = parse(app.title)
    .map((element) => {
      if (isLiteralElement(element)) return element.value;
      throw new Error(`app.title (${locale}) holds text only`);
    })
    .join('');
  const parts = { before: '', after: '' };
  let side = /** @type {'before' | 'after'} */ ('before');
  for (const element of parse(app.titlePart)) {
    if (isLiteralElement(element)) parts[side] += element.value;
    else if (isArgumentElement(element) && element.value === 'part' && side === 'before')
      side = 'after';
    else if (isArgumentElement(element) && element.value === 'rest') parts[side] += title;
    else throw new Error(`app.titlePart (${locale}) holds text, {part} once and {rest}`);
  }
  if (side !== 'after') throw new Error(`app.titlePart (${locale}) has no {part}`);
  return parts;
}

/**
 * The files of the theme for the catalogues, by path relative to the theme folder: the login theme
 * from the sub-namespace `keycloak.login` and, once a catalogue has `keycloak.email`, the e-mail
 * theme from it (change specification 2026-12-05-keycloak-sign-in-theme.md, points 2 and 9).
 * @param {Record<string, { keycloak?: Record<string, unknown> }>} catalogues by locale; any other
 *   key of `keycloak` fails
 * @returns {Map<string, string>}
 */
export function renderTheme(catalogues) {
  const locales = Object.keys(catalogues).sort();
  const bundles = Object.fromEntries(
    locales.map((locale) => {
      const { login = {}, email = {}, ...other } = catalogues[locale].keycloak ?? {};
      const unknown = Object.keys(other);
      if (unknown.length > 0) {
        throw new Error(
          `keycloak.${unknown[0]} (${locale}): Keycloak messages belong to a theme (keycloak.login, keycloak.email)`,
        );
      }
      return [locale, { login, email }];
    }),
  );
  const files = new Map([
    [
      'login/theme.properties',
      [
        ...HEADER,
        'parent=keycloak.v2',
        `locales=${locales.join(',')}`,
        // Light only, like the application, until it has a dark theme (§15.5).
        'darkMode=false',
        // The parent's stylesheet first, then the generated tokens and the mapping layer.
        'styles=css/styles.css css/trybun-tokens.css css/trybun.css',
        // Accessibility fixes of keycloak.v2 that CSS cannot make (resources/js, by hand), then the
        // page titles: their generated patterns before the script that uses them.
        'scripts=js/trybun-accessibility.js js/trybun-title-data.js js/trybun-title.js',
        '',
      ].join('\n'),
    ],
  ]);
  const titles = Object.fromEntries(
    locales.map((locale) => [locale, titlePattern(catalogues[locale], locale)]),
  );
  files.set(
    'login/resources/js/trybun-title-data.js',
    [
      '// Generated from app.titlePart and app.title of packages/i18n/messages by',
      '// scripts/generate-keycloak-theme.js. Do not edit: change the catalogues and run `pnpm build`.',
      `window.trybunTitles = Object.freeze(${JSON.stringify(titles, null, 2)});`,
      '',
    ].join('\n'),
  );
  for (const locale of locales) {
    files.set(
      `login/messages/messages_${locale}.properties`,
      renderMessages('login', locale, bundles[locale].login),
    );
  }
  const hasEmail = locales.some((locale) => Object.keys(bundles[locale].email).length > 0);
  if (hasEmail) {
    files.set(
      'email/theme.properties',
      [...HEADER, 'parent=keycloak', `locales=${locales.join(',')}`, ''].join('\n'),
    );
    for (const locale of locales) {
      files.set(
        `email/messages/messages_${locale}.properties`,
        renderMessages('email', locale, bundles[locale].email),
      );
    }
  }
  return files;
}

/**
 * The generated resources of the theme by path relative to the theme folder: the tokens, the font
 * files with their licence, the mark and the favicon of the login theme, and with `email` the mark
 * of the e-mail theme (change specification point 10: a PNG, which every e-mail client shows).
 * @param {{
 *   globalsCss: string,
 *   fontsourceCss: string,
 *   readFont: (file: string) => Buffer,
 *   readBrand: (file: string) => Buffer,
 * }} sources
 * @param {{ email?: boolean }} [options] whether the theme has an e-mail theme
 * @returns {Map<string, string | Buffer>}
 */
export function renderResources(
  { globalsCss, fontsourceCss, readFont, readBrand },
  { email = false } = {},
) {
  const mark = readBrand('trybun-logo-light-outlined.svg');
  if (mark.includes('<text')) {
    throw new Error('The mark of the theme must have its wordmark as outlines, without <text>');
  }
  const header = [
    'Generated from packages/ui/src/styles/globals.css and @fontsource-variable/manrope by',
    'scripts/generate-keycloak-theme.js. Do not edit: change the sources and run `pnpm build`.',
  ];
  return new Map([
    [
      'login/resources/css/trybun-tokens.css',
      renderTokens(readTokens(globalsCss), readFontFaces(fontsourceCss), header),
    ],
    ...FONT_FILES.map((file) => [`login/resources/fonts/${file}`, readFont(`files/${file}`)]),
    ['login/resources/fonts/LICENSE', readFont('LICENSE')],
    ['login/resources/img/trybun-logo.svg', mark],
    ['login/resources/img/favicon.ico', readBrand('favicon.ico')],
    ...(email
      ? [
          ['email/resources/img/trybun-logo-light.png', readBrand('trybun-logo-light-email.png')],
          [
            'email/html/template.ftl',
            renderEmailLayout(readTokens(globalsCss).root, [
              'Generated from packages/ui/src/styles/globals.css by scripts/generate-keycloak-theme.js.',
              'Do not edit: change the sources and run `pnpm build`.',
            ]),
          ],
        ]
      : []),
  ]);
}

/** The fonts of the e-mails: system fonts, as web fonts reach few e-mail clients (#685). */
const EMAIL_FONTS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;

/**
 * The layout macro `emailLayout` of the e-mail theme (`email/html/template.ftl`; change
 * specification point 9, decisions on #685): one column of at most 600 px on the `--sunken`
 * background, a `--card` card with the `--primary` top border of the sign-in card, the mark (or the
 * product name as text when Keycloak sends without a request and has no `url`), the body in the
 * fonts and colours of the application and a footer with the product name and why the e-mail was
 * sent. E-mail clients read no custom properties, so the values of the tokens are written in.
 * @param {Map<string, string>} tokens the resolved tokens of `globals.css`
 * @param {string[]} header
 */
export function renderEmailLayout(tokens, header) {
  const token = (name) => {
    const value = tokens.get(name);
    if (value === undefined) throw new Error(`globals.css has no ${name} for the e-mail layout`);
    return value;
  };
  const px = (value) => {
    const rem = /^([\d.]+)rem$/.exec(value);
    return rem ? `${Number(rem[1]) * 16}px` : value;
  };
  const page = token('--sunken');
  const card = token('--card');
  const brand = token('--primary');
  const link = token('--link');
  const text = token('--foreground');
  const muted = token('--muted-foreground');
  const radius = px(token('--radius-dialog'));
  const lang = 'lang="${locale.language}" dir="${(ltr)?then(\'ltr\',\'rtl\')}"';
  const label = '${subject!realmName}';
  return `<#--
  ${header.join('\n  ')}
-->
<#macro emailLayout>
<!DOCTYPE html>
<html ${lang} xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting" content="true">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${label}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
p { margin: 0 0 16px; }
h2 { margin: 0 0 16px; font-size: 20px; line-height: 28px; }
a { color: ${link}; text-decoration: underline; word-break: break-all; }
ol, ul { margin: 0 0 16px; padding: 0 0 0 24px; }
li { margin: 0 0 8px; }
table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
</style>
<!--[if mso]><style>body, table, td, div, p, a, li, h2 { font-family: 'Segoe UI', Arial, sans-serif !important; }</style><![endif]-->
</head>
<body xml:lang="\${locale.language}" style="margin: 0; padding: 0; background-color: ${page};">
<div role="article" aria-roledescription="\${msg('emailRoleDescription')}" aria-label="${label}" ${lang} style="background-color: ${page}; padding: 32px 16px; font-size: medium; font-size: max(16px, 1rem);">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<div style="max-width: 600px; margin: 0 auto;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%;">
<tr>
<td bgcolor="${card}" style="background-color: ${card}; border-top: 4px solid ${brand}; border-radius: ${radius} ${radius} 0 0; padding: 24px 32px 16px 24px;">
<#-- 24 px, not 32: the plate of the mark adds the other 8 px, so the mark lines up with the text. -->
<#if url??>
<img src="\${url.resourcesUrl}/img/trybun-logo-light.png" width="176" height="54" alt="Trybun" style="display: block; width: 176px; max-width: 100%; height: auto; border: 0;">
<#else>
<p style="margin: 0; padding: 8px; font-family: ${EMAIL_FONTS}; font-size: 24px; line-height: 38px; font-weight: 800; color: ${text};">Trybun</p>
</#if>
</td>
</tr>
<tr>
<td bgcolor="${card}" style="background-color: ${card}; border-radius: 0 0 ${radius} ${radius}; padding: 16px 32px 16px; font-family: ${EMAIL_FONTS}; font-size: 16px; line-height: 24px; color: ${text};">
<#-- A link shows its address, which may be one long word (an action token). Keycloak's sanitizer
  removes a style of the link itself, so the body breaks such a word instead of widening the
  e-mail, and the style block breaks links anywhere (caniemail css-word-break). -->
<div style="font-family: ${EMAIL_FONTS}; font-size: 16px; line-height: 24px; color: ${text}; word-break: break-word; overflow-wrap: anywhere;">
<#nested>
</div>
</td>
</tr>
<tr>
<td style="padding: 24px 32px 0; font-family: ${EMAIL_FONTS}; font-size: 14px; line-height: 20px; color: ${muted}; text-align: center;">
<p style="margin: 0 0 4px;">Trybun</p>
<p style="margin: 0;">\${msg('emailFooterReason', realmName)}</p>
</td>
</tr>
</table>
</div>
<!--[if mso]></td></tr></table><![endif]-->
</div>
</body>
</html>
</#macro>
`;
}

/**
 * Every file the generator writes, by path relative to the theme folder: the theme of the
 * catalogues and its resources, with the e-mail resources only when there is an e-mail theme.
 * @param {Parameters<typeof renderTheme>[0]} catalogues
 * @param {Parameters<typeof renderResources>[0]} sources
 * @returns {Map<string, string | Buffer>}
 */
export function renderAllFiles(catalogues, sources) {
  const theme = renderTheme(catalogues);
  const email = theme.has('email/theme.properties');
  return new Map([...theme, ...renderResources(sources, { email })]);
}

/** The sources of the generated resources in this repository. */
export function readResourceSources() {
  return {
    globalsCss: readFileSync(GLOBALS_CSS, 'utf8'),
    fontsourceCss: readFileSync(join(FONTSOURCE_DIR, 'index.css'), 'utf8'),
    readFont: (file) => readFileSync(join(FONTSOURCE_DIR, file)),
    readBrand: (file) => readFileSync(join(BRAND_DIR, file)),
  };
}

/** The catalogues of `packages/i18n/messages` by locale. */
export function readCatalogues(dir = MESSAGES_DIR) {
  return Object.fromEntries(
    readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => [
        file.replace(/\.json$/, ''),
        JSON.parse(readFileSync(join(dir, file), 'utf8')),
      ]),
  );
}

/**
 * The theme files that differ from their sources, including stale files of the generated folders.
 * @param {Map<string, string | Buffer>} files
 * @param {string} themeDir
 */
export function findStaleFiles(files, themeDir) {
  const read = (path) => {
    try {
      return readFileSync(join(themeDir, path));
    } catch {
      return undefined;
    }
  };
  const existing = GENERATED_DIRS.flatMap((dir) => {
    try {
      return readdirSync(join(themeDir, dir)).map((file) => `${dir}/${file}`);
    } catch {
      return [];
    }
  });
  return [...new Set([...files.keys(), ...existing])]
    .filter((path) => {
      const actual = read(path);
      const expected = files.get(path);
      if (actual === undefined || expected === undefined) return actual !== expected;
      return !actual.equals(Buffer.isBuffer(expected) ? expected : Buffer.from(expected));
    })
    .sort();
}

/**
 * The paths of `paths` (relative to `dir`) that git ignores – the repository's `.gitignore` or the
 * developer's own excludes, such as `.DS_Store` or an editor's swap file. None outside a repository.
 * Such a file is not part of the theme, though the local Keycloak, which mounts the folder, serves it.
 * @param {string[]} paths
 * @param {string} dir
 */
function ignoredByGit(paths, dir) {
  if (paths.length === 0) return new Set();
  // NUL-separated (`-z`): git would quote a path with non-ASCII letters otherwise.
  const result = spawnSync('git', ['check-ignore', '-z', '--stdin'], {
    cwd: dir,
    input: paths.join('\0'),
    encoding: 'utf8',
  });
  // 0: some are ignored, 1: none is, 128: not a repository (or git failed).
  if (result.status !== 0) return new Set();
  return new Set(result.stdout.split('\0').filter(Boolean));
}

/**
 * The files of the theme the generator does not write, nobody writes by hand and git does not
 * ignore, outside the generated folders (whose extra files `findStaleFiles` lists), and the
 * hand-written files that are missing. The generator never removes them: a file someone added
 * stays until it is named in `HAND_WRITTEN_FILES` or deleted.
 * @param {Map<string, string | Buffer>} files
 * @param {string} themeDir
 * @returns {{ unknown: string[], missing: string[] }}
 */
export function findUnknownFiles(files, themeDir) {
  const present = readdirSync(themeDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(themeDir, join(entry.parentPath, entry.name)).split(sep).join('/'));
  const candidates = present.filter(
    (path) =>
      !files.has(path) &&
      !HAND_WRITTEN_FILES.includes(path) &&
      !GENERATED_DIRS.some((dir) => path.startsWith(`${dir}/`)),
  );
  const ignored = ignoredByGit(candidates, themeDir);
  return {
    unknown: candidates.filter((path) => !ignored.has(path)).sort(),
    missing: HAND_WRITTEN_FILES.filter((path) => !present.includes(path)).sort(),
  };
}

function main() {
  const files = renderAllFiles(readCatalogues(), readResourceSources());
  const { unknown, missing } = findUnknownFiles(files, THEME_DIR);
  const list = (paths) => paths.map((path) => `  ${relative(ROOT, join(THEME_DIR, path))}`);
  const problems = [
    ...(unknown.length > 0
      ? [
          'The Keycloak theme has files that are neither generated nor hand-written; delete them or',
          'add them to HAND_WRITTEN_FILES of scripts/generate-keycloak-theme.js:',
          ...list(unknown),
        ]
      : []),
    ...(missing.length > 0
      ? ['Hand-written files of the Keycloak theme are missing; restore them:', ...list(missing)]
      : []),
  ];
  if (problems.length > 0) {
    process.stderr.write([...problems, ''].join('\n'));
    process.exit(1);
  }
  if (process.argv.includes('--check')) {
    const stale = findStaleFiles(files, THEME_DIR);
    if (stale.length > 0) {
      const paths = stale.map((path) => `  ${relative(ROOT, join(THEME_DIR, path))}`);
      process.stderr.write(
        ['The Keycloak theme is out of date; run `pnpm build`:', ...paths, ''].join('\n'),
      );
      process.exit(1);
    }
    return;
  }
  for (const path of findStaleFiles(files, THEME_DIR)) {
    const content = files.get(path);
    if (content === undefined) {
      rmSync(join(THEME_DIR, path));
    } else {
      mkdirSync(join(THEME_DIR, path, '..'), { recursive: true });
      writeFileSync(join(THEME_DIR, path), content);
    }
  }
}

if (process.argv[1] === import.meta.filename) {
  main();
}

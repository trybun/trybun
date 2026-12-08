import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import colourNames from 'color-name';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import {
  CONTENT_HASH_PATTERN,
  findStaleFiles,
  findSourceProblems,
  findUnknownFiles,
  fingerprint,
  HAND_WRITTEN_FILES,
  HAND_WRITTEN_RESOURCES,
  hashedName,
  readCatalogues,
  readResourceSources,
  renderResources,
  renderAllFiles,
  renderEmailLayout,
  renderTheme,
  titlePattern,
  THEME_DIR,
  toJavaMessageFormat,
  withSourceHeader,
} from './generate-keycloak-theme.js';

/**
 * The case a Java `ChoiceFormat` picks for a number: the last limit at or below it, `n#` for
 * "from n", `n<` for "above n" (java.text.ChoiceFormat). Checked against Java 21's
 * MessageFormat for the patterns below (#685).
 */
function choose(pattern, number) {
  const [, argument, body] = /^\{(\d+),choice,(.*)\}$/.exec(pattern) ?? [];
  let picked = '';
  for (const choice of body.split('|')) {
    const [, limit, kind, text] = /^(\d+)([#<])(.*)$/.exec(choice) ?? [];
    const from = Number(limit);
    if (kind === '#' ? number >= from : number > from) picked = text;
  }
  return picked.replaceAll(`{${argument}}`, String(number));
}

/** A Java message with its choice formats picked for a number, the rest of the text kept. */
function formatChoices(message, number) {
  let result = '';
  let index = 0;
  for (let start = message.indexOf('{', index); start !== -1; start = message.indexOf('{', index)) {
    let depth = 0;
    let end = start;
    do {
      if (message[end] === '{') depth += 1;
      if (message[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0);
    const part = message.slice(start, end);
    result +=
      message.slice(index, start) + (/^\{\d+,choice,/.test(part) ? choose(part, number) : part);
    index = end;
  }
  return result + message.slice(index);
}

/** The title entries of a catalogue (`app.title`, `app.titlePart`), as every catalogue has them. */
const APP = { title: 'Trybun', titlePart: '{part} – {rest}' };

describe('toJavaMessageFormat', () => {
  it.each([
    ['Sign in to Trybun', 'Sign in to Trybun'],
    ['Sign in to {0}', 'Sign in to {0}'],
    ["Don't wait", "Don''t wait"],
    ["Use '{'braces'}'", "Use '{'braces'}'"],
  ])('%s → %s', (message, expected) => {
    expect(toJavaMessageFormat(message)).toBe(expected);
  });

  it.each(['Hello {name}', '{count, plural, one {#} other {#}}', '<b>bold</b>'])(
    'rejects %s, which Keycloak cannot format',
    (message) => {
      expect(() => toJavaMessageFormat(message)).toThrow(
        /Only text, positional arguments \(\{0\}\), their plural, date and time are allowed/,
      );
    },
  );

  describe('plural', () => {
    it("writes Keycloak's form, one for 1 and other for every other number", () => {
      expect(toJavaMessageFormat('{0, plural, one {minuty} other {minut}}')).toBe(
        '{0,choice,0#minut|1#minuty|1<minut}',
      );
    });

    it.each([
      [1, 'w ciągu 1 minuty'],
      [2, 'w ciągu 2 minut'],
      [5, 'w ciągu 5 minut'],
      [12, 'w ciągu 12 minut'],
      [22, 'w ciągu 22 minut'],
      [0, 'w ciągu 0 minut'],
    ])('gives the Polish genitive for %i: %s', (number, expected) => {
      const pattern = toJavaMessageFormat('{0, plural, one {# minuty} other {# minut}}');
      expect(`w ciągu ${choose(pattern, number)}`).toBe(expected);
    });

    it('turns # into the argument of the plural', () => {
      expect(toJavaMessageFormat('{1, plural, one {# day} other {# days}} left')).toBe(
        '{1,choice,0#{1} days|1#{1} day|1<{1} days} left',
      );
    });

    it.each([
      ['{0, plural, one {a} few {b} other {c}}', /exactly the cases one and other/],
      ['{0, plural, =0 {none} one {a} other {b}}', /exactly the cases one and other/],
      ['{0, plural, other {only}}', /exactly the cases one and other/],
      ['{0, plural, offset:1 one {a} other {b}}', /exactly the cases one and other/],
      ['{0, selectordinal, one {#st} other {#th}}', /exactly the cases one and other/],
      ['{0, plural, one {a|b} other {c}}', /holds only text and #/],
      ['{0, plural, one {a≤b} other {c}}', /holds only text and #/],
      ["{0, plural, one {it''s} other {c}}", /holds only text and #/],
      ['{0, plural, one {{1}} other {c}}', /holds only text and #/],
    ])('rejects %s', (message, error) => {
      expect(() => toJavaMessageFormat(message)).toThrow(error);
    });
  });
});

describe('the link-expiry units and days of the catalogues', () => {
  /** "w ciągu {n} {unit}": Keycloak writes the number, a space and the unit (LinkExpirationFormatterMethod). */
  const expiry = (locale, unit, number) => {
    const message =
      readCatalogues()[locale].keycloak.email[`linkExpirationFormatter.timePeriodUnit.${unit}`];
    return `${number} ${choose(toJavaMessageFormat(message), number)}`;
  };

  it.each([
    ['pl', 'seconds', ['1 sekundy', '2 sekund', '5 sekund', '12 sekund', '22 sekund']],
    ['pl', 'minutes', ['1 minuty', '2 minut', '5 minut', '12 minut', '22 minut']],
    ['pl', 'hours', ['1 godziny', '2 godzin', '5 godzin', '12 godzin', '22 godzin']],
    ['pl', 'days', ['1 dnia', '2 dni', '5 dni', '12 dni', '22 dni']],
    ['en', 'minutes', ['1 minute', '2 minutes', '5 minutes', '12 minutes', '22 minutes']],
    ['en', 'days', ['1 day', '2 days', '5 days', '12 days', '22 days']],
  ])('gives "%s" %s after "within" for 1, 2, 5, 12 and 22', (locale, unit, expected) => {
    expect([1, 2, 5, 12, 22].map((number) => expiry(locale, unit, number))).toEqual(expected);
  });

  it.each([
    ['pl', ['Pozostały czas: 1 dzień', 'Pozostały czas: 2 dni', 'Pozostały czas: 22 dni']],
    ['en', ['Time left: 1 day', 'Time left: 2 days', 'Time left: 22 days']],
  ])('counts the days left of a workflow notice (%s)', (locale, expected) => {
    const message = toJavaMessageFormat(
      readCatalogues()[locale].keycloak.email.accountNotificationTimeRemaining,
    );
    expect([1, 2, 22].map((number) => formatChoices(message, number))).toEqual(expected);
  });
});

describe('toJavaMessageFormat of an HTML e-mail body', () => {
  const html = (message) => toJavaMessageFormat(message, { html: true });

  it('turns the rich-text tags into HTML', () => {
    expect(
      html(
        '<p>Open <link>{0}</link> within <strong>{1}</strong>.</p><br></br><ol><li>{2}</li></ol>',
      ),
    ).toBe(
      '<p>Open <a href="{0}">{0}</a> within <strong>{1}</strong>.</p><br></br><ol><li>{2}</li></ol>',
    );
  });

  it('escapes literal text for HTML and for MessageFormat', () => {
    expect(html(`Tom & Jerry's "show" > {0}`)).toBe("Tom &amp; Jerry''s &quot;show&quot; &gt; {0}");
  });

  it('writes a self-closing tag, which the parser reads as text, as text', () => {
    expect(html('a <br/> b <img/>')).toBe('a &lt;br/&gt; b &lt;img/&gt;');
  });

  it('keeps a plural inside a tag', () => {
    expect(html('<p>{0, plural, one {# minute} other {# minutes}}</p>')).toBe(
      '<p>{0,choice,0#{0} minutes|1#{0} minute|1<{0} minutes}</p>',
    );
  });

  it.each([
    '<b>bold</b>',
    '<a>{0}</a>',
    '<link>text</link>',
    '<link>{0} and {1}</link>',
    '<link>{url}</link>',
    '<br>x</br>',
  ])('rejects %s', (message) => {
    expect(() => html(message)).toThrow(/Only <p>, <strong>, <ol>, <li>/);
  });

  it('rejects rich text outside an HTML body', () => {
    expect(() => toJavaMessageFormat('<p>x</p>')).toThrow(
      /their plural, date and time are allowed: /,
    );
  });
});

describe('toJavaMessageFormat of dates, times and named links', () => {
  const html = (message) => toJavaMessageFormat(message, { html: true });

  it('keeps the style of a date and a time, which Java formats in the language of the e-mail', () => {
    expect(toJavaMessageFormat('On {0, date, long}, {0, time, long}.')).toBe(
      'On {0,date,long}, {0,time,long}.',
    );
    expect(toJavaMessageFormat('{1, date, short} {1, time, medium}')).toBe(
      '{1,date,short} {1,time,medium}',
    );
  });

  it.each(['{0, date, ::yyyyMMdd}', '{when, date, long}', '{0, time, ::HHmm}'])(
    'rejects %s, a skeleton or a named argument Java cannot read',
    (message) => {
      expect(() => toJavaMessageFormat(message)).toThrow(/date and time are allowed/);
    },
  );

  it('names a link by its text', () => {
    expect(html('<p><link0>Set a new password</link0> or <link3>see {2}</link3></p>')).toBe(
      '<p><a href="{0}">Set a new password</a> or <a href="{3}">see {2}</a></p>',
    );
  });

  it.each(['<link0></link0>', '<link0><strong>x</strong></link0>', '<linkx>x</linkx>'])(
    'rejects %s',
    (message) => {
      expect(() => html(message)).toThrow(/<linkN>text<\/linkN> are allowed/);
    },
  );

  it('escapes the text of a plural case in an HTML body', () => {
    expect(html('<p>{0, plural, one {Tom & "x" > y} other {z}}</p>')).toBe(
      '<p>{0,choice,0#z|1#Tom &amp; &quot;x&quot; &gt; y|1<z}</p>',
    );
  });
});

describe('titlePattern', () => {
  it('puts the heading where app.titlePart has {part}, and app.title as {rest}', () => {
    expect(titlePattern({ app: APP }, 'en')).toEqual({ before: '', after: ' – Trybun' });
    expect(titlePattern({ app: { title: 'Trybun', titlePart: '{rest}: {part}' } }, 'xx')).toEqual({
      before: 'Trybun: ',
      after: '',
    });
  });

  it('takes app.title as the application formats it, quotes resolved', () => {
    expect(
      titlePattern({ app: { title: "Trybun's", titlePart: '{part} – {rest}' } }, 'en'),
    ).toEqual({ before: '', after: " – Trybun's" });
    expect(
      titlePattern({ app: { title: "Try''bun", titlePart: '{part} – {rest}' } }, 'en'),
    ).toEqual({ before: '', after: " – Try'bun" });
  });

  it('writes the patterns of every catalogue as window.trybunTitles', () => {
    const data = renderTheme({
      pl: { app: APP, keycloak: {} },
      en: { app: { title: 'T', titlePart: '{rest}: {part}' }, keycloak: {} },
    }).get('login/resources/js/trybun-title-data.js');
    const window = {};
    new Function('window', data)(window);
    expect(window.trybunTitles).toEqual({
      en: { before: 'T: ', after: '' },
      pl: { before: '', after: ' – Trybun' },
    });
    expect(Object.isFrozen(window.trybunTitles)).toBe(true);
  });

  it.each([
    [{}],
    [{ app: { title: '{name}', titlePart: '{part} – {rest}' } }],
    [{ app: { title: 'Trybun' } }],
    [{ app: { title: 'Trybun', titlePart: '{rest}' } }],
    [{ app: { title: 'Trybun', titlePart: '{part} {part}' } }],
    [{ app: { title: 'Trybun', titlePart: '{part} – {other}' } }],
  ])('rejects %j', (catalogue) => {
    expect(() => titlePattern(catalogue, 'en')).toThrow(/app\.title/);
  });
});

describe('renderTheme', () => {
  it('writes the login theme and one ASCII message file per locale', () => {
    const files = renderTheme({
      pl: { app: APP, keycloak: { login: { loginAccountTitle: 'Zaloguj się', b: ' x\\y\nz' } } },
      en: { app: APP, keycloak: { login: { loginAccountTitle: 'Sign in' } } },
    });

    // No `keycloak.email` messages: no e-mail theme.
    expect([...files.keys()]).toEqual([
      'login/theme.properties',
      'login/resources/js/trybun-title-data.js',
      'login/messages/messages_en.properties',
      'login/messages/messages_pl.properties',
    ]);
    expect(files.get('login/theme.properties')).toMatch(
      /\nparent=keycloak\.v2\nlocales=en,pl\ndarkMode=false\nstyles=css\/styles\.css css\/trybun-tokens\.css css\/trybun\.css\nscripts=js\/trybun-accessibility\.js js\/trybun-title-data\.js js\/trybun-title\.js\nfavicons=img\/favicon\.ico\ncontentHashPattern=.*\n$/,
    );
    expect(files.get('login/messages/messages_pl.properties')).toMatch(
      /\nb=\\ x\\\\y\\nz\nloginAccountTitle=Zaloguj si\\u0119\n$/,
    );
  });

  it('writes the e-mail theme from keycloak.email, a key per bundle', () => {
    const files = renderTheme({
      pl: {
        app: APP,
        keycloak: {
          login: { 'requiredAction.CONFIGURE_TOTP': 'Skonfiguruj aplikację' },
          email: {
            'requiredAction.CONFIGURE_TOTP': 'Konfiguracja aplikacji',
            'a-b_c': 'x',
            bodyHtml: '<p>a & b</p>',
            body: 'a & b',
          },
        },
      },
      en: { app: APP, keycloak: { email: { 'requiredAction.CONFIGURE_TOTP': 'Set up the app' } } },
    });

    expect([...files.keys()]).toEqual([
      'login/theme.properties',
      'login/resources/js/trybun-title-data.js',
      'login/messages/messages_en.properties',
      'login/messages/messages_pl.properties',
      'email/theme.properties',
      'email/messages/messages_en.properties',
      'email/messages/messages_pl.properties',
    ]);
    expect(files.get('email/theme.properties')).toMatch(/\nparent=keycloak\nlocales=en,pl\n$/);
    expect(files.get('login/messages/messages_pl.properties')).toMatch(
      /\nrequiredAction\.CONFIGURE_TOTP=Skonfiguruj aplikacj\\u0119\n$/,
    );
    expect(files.get('email/messages/messages_pl.properties')).toMatch(
      // Only a key ending in Html takes rich text and HTML escaping.
      /\na-b_c=x\nbody=a & b\nbodyHtml=<p>a &amp; b<\/p>\nrequiredAction\.CONFIGURE_TOTP=Konfiguracja aplikacji\n$/,
    );
    expect(files.get('login/messages/messages_en.properties')).not.toMatch(/requiredAction/);
  });

  it.each([
    [{ en: { app: APP, keycloak: { login: { nested: { key: 'x' } } } } }],
    [{ en: { app: APP, keycloak: { loginAccountTitle: 'outside a theme' } } }],
    [
      {
        en: { app: APP, keycloak: { account: { title: 'a theme the generator does not write' } } },
      },
    ],
    [{ en: { app: APP, keycloak: { login: { 'not a key': 'x' } } } }],
    [{ en: { app: APP, keycloak: { email: { _leading: 'x' } } } }],
    [{ en: { app: APP, keycloak: { email: { 'a/b': 'x' } } } }],
  ])('rejects a message Keycloak cannot read: %j', (catalogues) => {
    expect(() => renderTheme(catalogues)).toThrow(
      /must be a message with a Keycloak key|belong to a theme/,
    );
  });
});

describe('findStaleFiles', () => {
  it('lists changed, missing and extra files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-theme-'));
    mkdirSync(join(dir, 'login/messages'), { recursive: true });
    writeFileSync(join(dir, 'theme.properties'), 'same');
    writeFileSync(join(dir, 'login/messages/messages_en.properties'), 'old');
    writeFileSync(join(dir, 'login/messages/messages_de.properties'), 'removed language');
    const files = new Map([
      ['theme.properties', 'same'],
      ['login/messages/messages_en.properties', 'new'],
      ['login/messages/messages_pl.properties', 'added language'],
    ]);

    expect(findStaleFiles(files, dir)).toEqual([
      'login/messages/messages_de.properties',
      'login/messages/messages_en.properties',
      'login/messages/messages_pl.properties',
    ]);
  });

  it('compares binary files byte for byte and finds stale font files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-theme-'));
    mkdirSync(join(dir, 'login/resources/fonts'), { recursive: true });
    writeFileSync(join(dir, 'login/resources/fonts/same.woff2'), Buffer.from([1, 2, 3]));
    writeFileSync(join(dir, 'login/resources/fonts/changed.woff2'), Buffer.from([1, 2, 3]));
    writeFileSync(join(dir, 'login/resources/fonts/removed.woff2'), Buffer.from([9]));
    const files = new Map([
      ['login/resources/fonts/same.woff2', Buffer.from([1, 2, 3])],
      ['login/resources/fonts/changed.woff2', Buffer.from([1, 2, 4])],
    ]);

    expect(findStaleFiles(files, dir)).toEqual([
      'login/resources/fonts/changed.woff2',
      'login/resources/fonts/removed.woff2',
    ]);
  });

  it('finds the committed theme up to date with its sources', () => {
    const files = renderAllFiles(readCatalogues(), readResourceSources());
    expect(findStaleFiles(files, THEME_DIR)).toEqual([]);
  });
});

describe('findUnknownFiles', () => {
  /** A theme folder with the given files, all empty. */
  const themeWith = (paths) => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-theme-'));
    for (const path of paths) {
      mkdirSync(join(dir, path, '..'), { recursive: true });
      writeFileSync(join(dir, path), '');
    }
    return dir;
  };

  it('lists a file anywhere in the theme that is neither generated nor hand-written', () => {
    const dir = themeWith([
      'login/theme.properties',
      ...HAND_WRITTEN_FILES,
      'login/resources/css/trybun-tokens.css',
      'login/resources/css/old.css',
      'login/resources/js/old.js',
      'login/resources/other/old.txt',
      'login/login.ftl',
      'login/messages/messages_de.properties',
    ]);
    const files = new Map([
      ['login/theme.properties', ''],
      ['login/resources/css/trybun-tokens.css', ''],
    ]);

    // A stale file of a generated folder (`css/`, `js/`) is findStaleFiles' (the generator removes it).
    expect(findUnknownFiles(files, dir)).toEqual({
      unknown: ['login/login.ftl', 'login/resources/other/old.txt'],
      missing: [],
    });
  });

  it('lists the hand-written files that are missing apart from the unknown ones', () => {
    expect(findUnknownFiles(new Map(), themeWith([]))).toEqual({
      unknown: [],
      missing: [...HAND_WRITTEN_FILES].sort(),
    });
  });

  it('leaves out a file that git ignores, such as an editor swap file', () => {
    // The theme is a folder of a repository, as in Trybun.
    const repository = mkdtempSync(join(tmpdir(), 'keycloak-repository-'));
    execFileSync('git', ['init', '--quiet'], { cwd: repository });
    writeFileSync(join(repository, '.gitignore'), '*.swp\n');
    const dir = join(repository, 'theme');
    for (const path of [
      ...HAND_WRITTEN_FILES,
      'login/resources/css/.trybun.css.swp',
      // git quotes a path with non-ASCII letters unless it is asked for NUL-separated output.
      'login/resources/css/.zażółć.css.swp',
      'stray.txt',
    ]) {
      mkdirSync(join(dir, path, '..'), { recursive: true });
      writeFileSync(join(dir, path), '');
    }

    expect(findUnknownFiles(new Map(), dir).unknown).toEqual(['stray.txt']);
  });

  it('finds nothing unknown or missing in the committed theme', () => {
    const files = renderAllFiles(readCatalogues(), readResourceSources());
    expect(findUnknownFiles(files, THEME_DIR)).toEqual({ unknown: [], missing: [] });
  });
});

describe('renderResources', () => {
  it('writes the tokens, the Latin font files, the font licence and the hand-written files', () => {
    const files = renderResources(readResourceSources());
    expect([...files.keys()].sort()).toEqual([
      'login/resources/css/trybun-tokens.css',
      'login/resources/css/trybun.css',
      'login/resources/fonts/LICENSE',
      'login/resources/fonts/manrope-latin-ext-wght-normal.woff2',
      'login/resources/fonts/manrope-latin-wght-normal.woff2',
      'login/resources/img/favicon.ico',
      'login/resources/img/trybun-logo.svg',
      'login/resources/js/trybun-accessibility.js',
      'login/resources/js/trybun-title.js',
    ]);
    expect(files.get('login/resources/css/trybun-tokens.css')).toContain('--trybun-primary: #');
    expect(String(files.get('login/resources/fonts/LICENSE'))).toContain('SIL Open Font License');
  });
});

describe('the mark of the e-mails', () => {
  it('is copied only into a theme with an e-mail theme', () => {
    const sources = readResourceSources();
    const png = 'email/resources/img/trybun-logo-light.png';
    expect(
      renderAllFiles({ en: { app: APP, keycloak: { login: { a: 'x' } } } }, sources).has(png),
    ).toBe(false);
    expect(
      renderAllFiles(
        { en: { app: APP, keycloak: { email: { emailTestSubject: 'x' } } } },
        sources,
      ).get(png),
    ).toEqual(readFileSync(join(import.meta.dirname, '../docs/brand/trybun-logo-light-email.png')));
  });

  it('is a 2× RGBA PNG of the 176 × 54 px plate around the 160 px mark', () => {
    const png = readFileSync(
      join(import.meta.dirname, '../docs/brand/trybun-logo-light-email.png'),
    );
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    // IHDR: width and height (big-endian), bit depth 8, colour type 6 (RGBA).
    expect([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]]).toEqual([
      352, 108, 8, 6,
    ]);
  });
});

describe('the layout of the e-mails', () => {
  const tokens = new Map([
    ['--sunken', '#f7fafa'],
    ['--card', '#ffffff'],
    ['--primary', '#035f5c'],
    ['--link', '#035f5d'],
    ['--foreground', '#152120'],
    ['--muted-foreground', '#566060'],
    ['--radius-dialog', '0.75rem'],
  ]);
  const layout = renderEmailLayout(tokens, ['header']);

  it('writes the values of the tokens, which e-mail clients cannot read as variables', () => {
    expect(layout).not.toMatch(/var\(--/);
    expect(layout).toContain('background-color: #f7fafa;');
    expect(layout).toContain('bgcolor="#ffffff"');
    expect(layout).toContain('border-top: 4px solid #035f5c;');
    expect(layout).toContain(
      'a { color: #035f5d; text-decoration: underline; word-break: break-all; }',
    );
    expect(layout).toContain('word-break: break-word; overflow-wrap: anywhere;');
    expect(layout).toContain('color: #152120;');
    expect(layout).toContain('color: #566060;');
    expect(layout).toContain('border-radius: 12px 12px 0 0;');
  });

  it('is one macro around the body, in the language and direction of the e-mail', () => {
    expect(layout).toMatch(/^<#--\n {2}header\n-->\n<#macro emailLayout>\n<!DOCTYPE html>\n/);
    expect(layout.match(/<#nested>/g)).toHaveLength(1);
    expect(layout).toContain(`<html lang="\${locale.language}" dir="\${(ltr)?then('ltr','rtl')}"`);
    expect(layout).toMatch(
      /<div role="article" aria-roledescription="\$\{msg\('emailRoleDescription'\)\}" aria-label="\$\{subject!realmName\}" lang="\$\{locale\.language\}" dir=/,
    );
    expect(layout).toContain('<meta name="color-scheme" content="light only">');
    expect(layout).toContain('<title>${subject!realmName}</title>');
  });

  it('shows the product name as text when Keycloak gives no URL for the mark', () => {
    expect(layout).toMatch(
      /<#if url\?\?>\n<img src="\$\{url\.resourcesUrl\}\/img\/trybun-logo-light\.png" width="176" height="54" alt="Trybun"[^>]*>\n<#else>\n<p [^>]*>Trybun<\/p>\n<\/#if>/,
    );
  });

  it('marks every layout table as presentation', () => {
    const tables = layout.match(/<table[^>]*>/g) ?? [];
    expect(tables).toHaveLength(2);
    for (const table of tables) expect(table).toContain('role="presentation"');
  });

  it('fails without a token it needs', () => {
    const without = new Map(tokens);
    without.delete('--sunken');
    expect(() => renderEmailLayout(without, [])).toThrow(/globals\.css has no --sunken/);
  });

  it('uses only messages every catalogue has in keycloak.email', () => {
    const keys = [...layout.matchAll(/msg\('([^']+)'/g)].map(([, key]) => key);
    expect(keys.sort()).toEqual(['emailFooterReason', 'emailRoleDescription']);
    for (const [locale, catalogue] of Object.entries(readCatalogues())) {
      for (const key of keys) {
        expect(catalogue.keycloak.email?.[key], `${locale}: keycloak.email.${key}`).toBeTypeOf(
          'string',
        );
      }
    }
  });

  it('is written with the e-mail theme', () => {
    const files = renderAllFiles(readCatalogues(), readResourceSources());
    expect(files.get('email/html/template.ftl')).toContain('<#macro emailLayout>');
    expect(
      renderAllFiles(
        { en: { app: APP, keycloak: { login: { a: 'x' } } } },
        readResourceSources(),
      ).has('email/html/template.ftl'),
    ).toBe(false);
  });
});

describe('renderResources with a mark that still has text', () => {
  it('fails, because an SVG shown as an image has no web fonts', () => {
    const sources = readResourceSources();
    expect(() =>
      renderResources({
        ...sources,
        readBrand: (file) =>
          file.endsWith('.svg')
            ? Buffer.from('<svg><text>trybun</text></svg>')
            : sources.readBrand(file),
      }),
    ).toThrow(/without <text>/);
  });
});

/**
 * The system colours of CSS Color 4 (§6.2) and its deprecated ones (Appendix A), in lower case;
 * Chromium and WebKit accept each as a colour (`CSS.supports`, checked 2026-12-06).
 */
const SYSTEM_COLOURS = new Set(
  [
    'AccentColor',
    'AccentColorText',
    'ActiveText',
    'ButtonBorder',
    'ButtonFace',
    'ButtonText',
    'Canvas',
    'CanvasText',
    'Field',
    'FieldText',
    'GrayText',
    'Highlight',
    'HighlightText',
    'LinkText',
    'Mark',
    'MarkText',
    'SelectedItem',
    'SelectedItemText',
    'VisitedText',
    'ActiveBorder',
    'ActiveCaption',
    'AppWorkspace',
    'Background',
    'ButtonHighlight',
    'ButtonShadow',
    'CaptionText',
    'InactiveBorder',
    'InactiveCaption',
    'InactiveCaptionText',
    'InfoBackground',
    'InfoText',
    'Menu',
    'MenuText',
    'Scrollbar',
    'ThreeDDarkShadow',
    'ThreeDFace',
    'ThreeDHighlight',
    'ThreeDLightShadow',
    'ThreeDShadow',
    'Window',
    'WindowFrame',
    'WindowText',
  ].map((name) => name.toLowerCase()),
);

describe('the mapping layer resources/css/trybun.css', () => {
  const tree = postcss.parse(
    readResourceSources().readHandWritten('login/resources/css/trybun.css'),
  );
  /**
   * The custom properties of the theme's own the file declares (`--theme-*`, `--keycloak-logo-url`).
   * Not PatternFly's: PatternFly declares them again inside its components, so a reference to one
   * need not resolve to the token the file gives it.
   */
  const declared = new Set();
  tree.walkDecls((decl) => {
    if (decl.prop.startsWith('--') && !decl.prop.startsWith('--pf-')) declared.add(decl.prop);
  });
  // The value of each declaration without what the rule allows: `--trybun-*` tokens, the file's own
  // variables and URLs (the theme's files, the check icon). Selectors and media queries are not read.
  const values = [];
  /** The declarations outside the forced-colours rule. */
  const ordinaryValues = [];
  tree.walkDecls((decl) => {
    const value = decl.value
      .replaceAll(/var\((--[a-z0-9-]+)\)/gi, (call, name) =>
        name.startsWith('--trybun-') || declared.has(name) ? '' : call,
      )
      .replaceAll(/url\('[^']*'\)/g, '')
      // Strings (`content: '…'`) are text, not colours.
      .replaceAll(/'[^']*'|"[^"]*"/g, "''");
    values.push(`${decl.prop}: ${value}`);
    const forced = decl.parent?.parent;
    if (!(forced?.type === 'atrule' && forced.params === '(forced-colors: active)')) {
      ordinaryValues.push(`${decl.prop}: ${value}`);
    }
  });
  const css = values.join(';\n');

  it.each([
    ['a hex colour', /#[0-9a-f]{3,8}\b/i],
    ['a colour function', /\b(?:rgb|rgba|hsl|hsla|hwb|oklch|oklab|lab|lch|color)\(/i],
    ['a length with a unit', /\b\d*\.?\d+(?:px|rem|em|ch|ex|vh|vw|vmin|vmax|pt|cm|mm|in|pc|q)\b/i],
    ['a variable of PatternFly or Keycloak', /var\(/i],
    ['a colour of WebKit', /-webkit-[a-z-]*(?:color|link)\b/i],
  ])('takes no %s, only --trybun-* tokens', (_, pattern) => {
    expect(css).not.toMatch(pattern);
  });

  /**
   * The words of the value of each declaration that are in `names`, as `property: word`. A font
   * declaration is left out: its system fonts (`menu`) share names with colours.
   */
  const wordsIn = (declarations, names) =>
    declarations
      .filter((declaration) => !declaration.startsWith('font'))
      .flatMap((declaration) => {
        const [property, ...value] = declaration.split(':');
        return (value.join(':').match(/[a-z]+/gi) ?? [])
          .filter((word) => names.has(word.toLowerCase()))
          .map((word) => `${property}: ${word}`);
      });

  it('takes the colours of the system only under forced colours', () => {
    expect(wordsIn(ordinaryValues, SYSTEM_COLOURS)).toEqual([]);
  });

  it('takes no named colour of CSS, only --trybun-* tokens', () => {
    expect(wordsIn(values, new Set(Object.keys(colourNames)))).toEqual([]);
  });

  it('is read by the theme after the generated tokens', () => {
    const properties = readFileSync(join(THEME_DIR, 'login/theme.properties'), 'utf8');
    expect(properties).toMatch(
      /^styles=css\/styles\.css css\/trybun-tokens\.[0-9a-f]{10}\.css css\/trybun\.[0-9a-f]{10}\.css$/m,
    );
    expect(properties).toContain('darkMode=false');
  });
});

describe('fingerprint', () => {
  const sources = readResourceSources();
  const files = renderAllFiles(readCatalogues(), sources);
  const resources = [...files.keys()].filter((path) => path.startsWith('login/resources/'));
  /**
   * The value of a key of `login/theme.properties`, read as java.util.Properties reads it: a
   * backslash escapes the next character (`\\.` is `\.`, `\.` only `.`).
   */
  const property = (all, key) =>
    new RegExp(`^${key}=(.*)$`, 'm')
      .exec(all.get('login/theme.properties'))?.[1]
      .replaceAll(/\\(.)/g, '$1');

  it('names every stylesheet, script, font and image of the login theme by its content hash', () => {
    const named = resources.filter((path) => !path.endsWith('/LICENSE'));
    expect(named.length).toBe(9);
    for (const path of named) {
      const hash = /\.([0-9a-f]{10})\.[a-z0-9]+$/.exec(path)?.[1];
      expect(hash, path).toBeDefined();
      expect(hashedName(path.replace(`.${hash}`, ''), files.get(path))).toBe(path);
    }
    // The e-mail mark keeps its name: sent e-mails refer to it.
    expect(files.has('email/resources/img/trybun-logo-light.png')).toBe(true);
  });

  it('declares a contentHashPattern that matches every hashed name and no plain one', () => {
    const pattern = new RegExp(`^${property(files, 'contentHashPattern')}$`);
    for (const path of resources.filter((path) => !path.endsWith('/LICENSE'))) {
      expect(path.slice('login/resources/'.length), path).toMatch(pattern);
    }
    expect(property(files, 'contentHashPattern')).toBe(CONTENT_HASH_PATTERN);
    for (const plain of ['css/trybun.css', 'img/favicon.ico', 'js/a.b.js', 'fonts/LICENSE']) {
      expect(plain).not.toMatch(pattern);
    }
  });

  it('names in theme.properties and in the stylesheets only files of the theme or its parent', () => {
    const named = ['styles', 'scripts', 'favicons'].flatMap((key) =>
      property(files, key).split(' '),
    );
    expect(named.filter((entry) => !files.has(`login/resources/${entry}`))).toEqual([
      'css/styles.css',
    ]);
    expect(named.filter((entry) => /favicon/.test(entry))).toHaveLength(1);
    const references = resources
      .filter((path) => path.endsWith('.css'))
      .flatMap((path) =>
        [...String(files.get(path)).matchAll(/url\('(\.\.\/[^']+)'\)/g)].map(([, url]) =>
          join('login/resources/css', url).split('\\').join('/'),
        ),
      );
    expect(references.length).toBe(3);
    expect(references.filter((path) => !files.has(path))).toEqual([]);
  });

  it.each([
    ['a font', 'readFont', (file) => file.endsWith('latin-wght-normal.woff2'), 'trybun-tokens'],
    ['the mark', 'readBrand', (file) => file.endsWith('.svg'), 'trybun.'],
  ])('renames a stylesheet when %s it refers to changes', (_, reader, isChanged, stylesheet) => {
    const changed = renderAllFiles(readCatalogues(), {
      ...sources,
      [reader]: (file) =>
        isChanged(file)
          ? Buffer.concat([sources[reader](file), Buffer.from('<!-- changed -->')])
          : sources[reader](file),
    });
    const styles = (all) =>
      property(all, 'styles')
        .split(' ')
        .filter((entry) => entry.includes(stylesheet));
    expect(styles(changed)).toHaveLength(1);
    expect(styles(changed)).not.toEqual(styles(files));
    // The other stylesheet and the scripts keep their names.
    expect(property(changed, 'scripts')).toBe(property(files, 'scripts'));
  });

  it('renames a hand-written script when it changes, and nothing else', () => {
    const changed = renderAllFiles(readCatalogues(), {
      ...sources,
      readHandWritten: (path) =>
        `${sources.readHandWritten(path)}${path.endsWith('trybun-title.js') ? '\n' : ''}`,
    });
    const differ = [...changed.keys()].filter((path) => !files.has(path));
    expect(differ).toEqual([
      expect.stringMatching(/^login\/resources\/js\/trybun-title\.[0-9a-f]{10}\.js$/),
    ]);
  });

  /** `fingerprint` of one stylesheet `css/a.css` beside a mark `img/m.svg` and `img/it's.svg`. */
  const stylesheet = (css) =>
    String(
      [
        ...fingerprint(
          new Map([
            ['login/theme.properties', 'styles=css/a.css\n'],
            ['login/resources/css/a.css', css],
            ['login/resources/img/m.svg', '<svg/>'],
            ["login/resources/img/it's.svg", '<svg></svg>'],
            ['login/resources/img/q"x.svg', '<svg> </svg>'],
          ]),
        ),
      ].find(([path]) => path.startsWith('login/resources/css/'))?.[1],
    );
  const mark = hashedName('login/resources/img/m.svg', '<svg/>').slice('login/resources/'.length);
  const quoted = hashedName("login/resources/img/it's.svg", '<svg></svg>').slice(
    'login/resources/'.length,
  );
  const doubleQuoted = hashedName('login/resources/img/q"x.svg', '<svg> </svg>').slice(
    'login/resources/'.length,
  );

  it.each([
    ['unquoted', 'a { b: url(../img/m.svg) }', `a { b: url(../${mark}) }`],
    ['in capitals', 'a { b: URL( "../img/m.svg" ) }', `a { b: url("../${mark}") }`],
    ['with the other quote inside', `a { b: url("../img/it's.svg") }`, `url("../${quoted}")`],
    ['with a double quote inside', `a { b: url('../img/q"x.svg') }`, `url('../${doubleQuoted}')`],
  ])('rewrites a url() %s', (_, css, expected) => {
    expect(stylesheet(css)).toContain(expected);
  });

  it('keeps data, other origins and fragments, and ignores comments', () => {
    const css =
      "/* url(../img/old.svg) @import 'x.css'; */ a { b: url(data:image/svg+xml,x) url('https://e.example/x.png') url(#f) }";
    expect(stylesheet(css)).toBe(css);
  });

  it.each([
    [
      'a url() that names no file of the theme',
      "a { b: url('../img/missing.svg') }",
      'missing.svg',
    ],
    ['a root-relative url()', "a { b: url('/auth/x.svg') }", '/auth/x.svg'],
    ['@import', "@IMPORT 'b.css';", '@import'],
    ['a bare string of image-set()', 'a { b: image-set("../img/m.svg" 1x) }', 'outside url()'],
  ])('refuses %s rather than ship a 404', (_, css, message) => {
    expect(() => stylesheet(css)).toThrow(message);
  });

  it('refuses a hand-written stylesheet that starts with @charset, which the header would break', () => {
    expect(() => withSourceHeader('login/resources/css/x.css', '@charset "UTF-8";\na {}')).toThrow(
      '@charset',
    );
  });

  it('marks each hashed copy of a hand-written file as a copy of its source', () => {
    for (const path of HAND_WRITTEN_RESOURCES) {
      const [, content] = [...files].find(([name]) =>
        name.startsWith(path.replace(/\.[a-z]+$/, '.')),
      ) ?? [, ''];
      expect(String(content).split('\n')[0], path).toContain(
        `Copied from docker/keycloak/theme-sources/trybun/${path}`,
      );
    }
  });

  it('leaves an earlier hashed file stale, so the generator removes it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-theme-'));
    mkdirSync(join(dir, 'login/resources/css'), { recursive: true });
    writeFileSync(join(dir, 'login/resources/css/trybun.0000000000.css'), '');
    expect(findStaleFiles(files, dir)).toContain('login/resources/css/trybun.0000000000.css');
  });

  it('reports a missing source and a source it would never copy', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-sources-'));
    for (const path of [HAND_WRITTEN_RESOURCES[0], 'login/resources/js/new.js']) {
      mkdirSync(join(dir, path, '..'), { recursive: true });
      writeFileSync(join(dir, path), '');
    }
    expect(findSourceProblems(dir)).toEqual({
      unknown: ['login/resources/js/new.js'],
      missing: HAND_WRITTEN_RESOURCES.slice(1).sort(),
    });
    expect(findSourceProblems(join(dir, 'none')).missing).toEqual(
      [...HAND_WRITTEN_RESOURCES].sort(),
    );
    expect(findSourceProblems()).toEqual({ unknown: [], missing: [] });
  });

  it('copies the hand-written files from docker/keycloak/theme-sources', () => {
    expect(HAND_WRITTEN_RESOURCES).toHaveLength(3);
    for (const path of HAND_WRITTEN_RESOURCES) {
      expect(sources.readHandWritten(path).length, path).toBeGreaterThan(0);
    }
  });
});

import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findStaleFiles,
  readCatalogues,
  readResourceSources,
  renderResources,
  renderTheme,
  THEME_DIR,
  toJavaMessageFormat,
} from './generate-keycloak-theme.js';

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
      expect(() => toJavaMessageFormat(message)).toThrow(/Only text and positional arguments/);
    },
  );
});

describe('renderTheme', () => {
  it('writes the theme and one ASCII message file per locale', () => {
    const files = renderTheme({
      pl: { keycloak: { loginAccountTitle: 'Zaloguj się', b: ' x\\y\nz' } },
      en: { keycloak: { loginAccountTitle: 'Sign in' } },
    });

    expect([...files.keys()]).toEqual([
      'theme.properties',
      'messages/messages_en.properties',
      'messages/messages_pl.properties',
    ]);
    expect(files.get('theme.properties')).toMatch(/\nparent=keycloak\.v2\nlocales=en,pl\n$/);
    expect(files.get('messages/messages_pl.properties')).toMatch(
      /\nb=\\ x\\\\y\\nz\nloginAccountTitle=Zaloguj si\\u0119\n$/,
    );
  });

  it.each([
    [{ en: { keycloak: { nested: { key: 'x' } } } }],
    [{ en: { keycloak: { 'not a key': 'x' } } }],
  ])('rejects a message Keycloak cannot read: %j', (catalogues) => {
    expect(() => renderTheme(catalogues)).toThrow(/must be a message with a Keycloak key/);
  });
});

describe('findStaleFiles', () => {
  it('lists changed, missing and extra files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-theme-'));
    mkdirSync(join(dir, 'messages'));
    writeFileSync(join(dir, 'theme.properties'), 'same');
    writeFileSync(join(dir, 'messages/messages_en.properties'), 'old');
    writeFileSync(join(dir, 'messages/messages_de.properties'), 'removed language');
    const files = new Map([
      ['theme.properties', 'same'],
      ['messages/messages_en.properties', 'new'],
      ['messages/messages_pl.properties', 'added language'],
    ]);

    expect(findStaleFiles(files, dir)).toEqual([
      'messages/messages_de.properties',
      'messages/messages_en.properties',
      'messages/messages_pl.properties',
    ]);
  });

  it('compares binary files byte for byte and finds stale font files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keycloak-theme-'));
    mkdirSync(join(dir, 'resources/fonts'), { recursive: true });
    writeFileSync(join(dir, 'resources/fonts/same.woff2'), Buffer.from([1, 2, 3]));
    writeFileSync(join(dir, 'resources/fonts/changed.woff2'), Buffer.from([1, 2, 3]));
    writeFileSync(join(dir, 'resources/fonts/removed.woff2'), Buffer.from([9]));
    const files = new Map([
      ['resources/fonts/same.woff2', Buffer.from([1, 2, 3])],
      ['resources/fonts/changed.woff2', Buffer.from([1, 2, 4])],
    ]);

    expect(findStaleFiles(files, dir)).toEqual([
      'resources/fonts/changed.woff2',
      'resources/fonts/removed.woff2',
    ]);
  });

  it('finds the committed theme up to date with its sources', () => {
    const files = new Map([
      ...renderTheme(readCatalogues()),
      ...renderResources(readResourceSources()),
    ]);
    expect(findStaleFiles(files, THEME_DIR)).toEqual([]);
  });
});

describe('renderResources', () => {
  it('writes the tokens, the Latin font files and the font licence', () => {
    const files = renderResources(readResourceSources());
    expect([...files.keys()].sort()).toEqual([
      'resources/css/trybun-tokens.css',
      'resources/fonts/LICENSE',
      'resources/fonts/manrope-latin-ext-wght-normal.woff2',
      'resources/fonts/manrope-latin-wght-normal.woff2',
    ]);
    expect(files.get('resources/css/trybun-tokens.css')).toContain('--trybun-primary: #');
    expect(String(files.get('resources/fonts/LICENSE'))).toContain('SIL Open Font License');
  });
});

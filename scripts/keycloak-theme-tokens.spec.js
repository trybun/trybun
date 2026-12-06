import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COMPACT_MEDIA,
  FONT_FILES,
  readFontFaces,
  readTokens,
  renderTokens,
  resolveValue,
} from './keycloak-theme-tokens.js';

const GLOBALS = readFileSync(
  join(import.meta.dirname, '../packages/ui/src/styles/globals.css'),
  'utf8',
);

describe('resolveValue', () => {
  const variables = new Map([
    ['--a', '#035f5c'],
    ['--b', 'var(--a)'],
    ['--shadow', '0 1px 2px var(--b)'],
  ]);

  it.each([
    ['plain', '2px', '2px'],
    ['one variable', 'var(--a)', '#035f5c'],
    ['a chain', 'var(--b)', '#035f5c'],
    ['inside a value', '0 0 0 1px var(--b), var(--shadow)', '0 0 0 1px #035f5c, 0 1px 2px #035f5c'],
    ['a fallback', 'var(--missing, 4px)', '4px'],
    ['a fallback with parentheses', 'var(--missing, rgb(0 0 0 / 50%))', 'rgb(0 0 0 / 50%)'],
    ['a fallback that is a variable', 'var(--missing, var(--a))', '#035f5c'],
    ['the run-time font of next/font', 'var(--font-manrope, system-ui)', "'Manrope'"],
  ])('%s', (_, value, expected) => {
    expect(resolveValue(value, variables)).toBe(expected);
  });

  it('fails on an unknown variable without a fallback', () => {
    expect(() => resolveValue('var(--missing)', variables)).toThrow(/Unknown variable --missing/);
  });

  it('fails on a cycle', () => {
    const cyclic = new Map([
      ['--x', 'var(--y)'],
      ['--y', 'var(--x)'],
    ]);
    expect(() => resolveValue('var(--x)', cyclic)).toThrow(/Cyclic variable/);
  });
});

describe('readTokens', () => {
  const css = `
    @import 'tailwindcss';
    @custom-variant dark (&:is(.dark *));
    :root { --brand-9: #035f5c; --primary: var(--brand-9); --control-height: 2.75rem; --target-min: 2.75rem; }
    @media ${COMPACT_MEDIA} { :root { --control-height: 2rem; --target-min: 0px; } }
    .dark { --primary: #ffffff; }
    @theme inline {
      --color-primary: var(--primary);
      --radius-*: initial;
      --radius-control: 0.375rem;
      --font-sans: var(--font-manrope, system-ui), system-ui, sans-serif;
    }
  `;

  it('takes :root, the radii and the sans font of @theme inline, resolved, without .dark', () => {
    const { root } = readTokens(css);
    expect(Object.fromEntries(root)).toEqual({
      '--brand-9': '#035f5c',
      '--primary': '#035f5c',
      '--control-height': '2.75rem',
      '--target-min': '2.75rem',
      '--radius-control': '0.375rem',
      '--font-sans': "'Manrope', system-ui, sans-serif",
    });
  });

  it('takes the compact sizes of the media rule', () => {
    expect(Object.fromEntries(readTokens(css).compact)).toEqual({
      '--control-height': '2rem',
      '--target-min': '0px',
    });
  });

  it('re-resolves in the compact media rule a :root token derived from a compact size', () => {
    const { compact } = readTokens(
      css.replace('--target-min: 2.75rem; }', '--target-min: 2.75rem; --hit: var(--target-min); }'),
    );
    expect(compact.get('--hit')).toBe('0px');
  });

  it('puts in the compact media rule only the tokens whose value changes there', () => {
    const { compact } = readTokens(css);
    expect([...compact.keys()].sort()).toEqual(['--control-height', '--target-min']);
  });

  it('fails without the compact media rule', () => {
    expect(() => readTokens(':root { --a: 1px; }')).toThrow(/no @media/);
  });

  it('reads globals.css with every value resolved', () => {
    const { root, compact } = readTokens(GLOBALS);
    for (const value of [...root.values(), ...compact.values()]) {
      expect(value).not.toContain('var(');
    }
    expect(root.get('--primary')).toBe(root.get('--brand-9'));
    expect(root.get('--ring')).toMatch(/^#[0-9a-f]{6}$/);
    expect(root.get('--control-height')).toBe('2.75rem');
    expect(compact.get('--control-height')).toBe('2rem');
    expect(root.get('--radius-dialog')).toBeDefined();
    expect(root.get('--font-sans')).toMatch(/^'Manrope'/);
  });
});

describe('readFontFaces', () => {
  const fontsource = FONT_FILES.map(
    (file) => `@font-face {
  font-family: 'Manrope Variable';
  font-weight: 200 800;
  src: url(./files/${file}) format('woff2-variations');
  unicode-range: U+0000-00FF;
}`,
  )
    .concat(
      `@font-face {
  font-family: 'Manrope Variable';
  src: url(./files/manrope-greek-wght-normal.woff2) format('woff2-variations');
}`,
    )
    .join('\n');

  it('keeps the Latin files only, with the family of the theme and relative URLs', () => {
    const faces = readFontFaces(fontsource);
    expect(faces).toHaveLength(FONT_FILES.length);
    for (const [index, face] of faces.entries()) {
      expect(face).toContain("font-family: 'Manrope'");
      expect(face).toContain(`url('../fonts/${FONT_FILES[index]}')`);
      expect(face).toContain('unicode-range: U+0000-00FF');
    }
  });

  it('fails when a file has no @font-face', () => {
    expect(() => readFontFaces('')).toThrow(/No @font-face/);
  });
});

describe('renderTokens', () => {
  it('prefixes every token and puts the compact sizes in their media rule', () => {
    const css = renderTokens(
      {
        root: new Map([['--primary', '#035f5c']]),
        compact: new Map([['--control-height', '2rem']]),
      },
      ['@font-face {}'],
      ['Generated.'],
    );
    expect(css).toBe(
      [
        '/*',
        ' * Generated.',
        ' */',
        '@font-face {}',
        '',
        ':root {',
        '  --trybun-primary: #035f5c;',
        '}',
        '',
        `@media ${COMPACT_MEDIA} {`,
        '  :root {',
        '    --trybun-control-height: 2rem;',
        '  }',
        '}',
        '',
      ].join('\n'),
    );
  });
});

// The design tokens and the font of the Keycloak login theme (§13.4, change specification
// 2026-12-05-keycloak-sign-in-theme.md, point 4): the light tokens of `globals.css` with a
// `--trybun-` prefix and every `var()` resolved, and the `@font-face` rules of the Manrope files
// copied from `@fontsource-variable/manrope`. Used by `generate-keycloak-theme.js`.
import postcss from 'postcss';

/** The compact sizes of `globals.css`: Tailwind's `xl:pointer-fine:` condition. */
export const COMPACT_MEDIA = '(width >= 80rem) and (pointer: fine)';
/** The font family the theme declares with `@font-face` for the copied Manrope files. */
export const FONT_FAMILY = 'Manrope';
/** The Manrope files of the theme: Latin and Latin Extended (Polish), the variable weight axis. */
export const FONT_FILES = [
  'manrope-latin-wght-normal.woff2',
  'manrope-latin-ext-wght-normal.woff2',
];

/**
 * Variables that `globals.css` reads but the application sets at run time: next/font sets
 * `--font-manrope` to its own family name, which the theme replaces with its `@font-face` family.
 */
const RUNTIME_VARIABLES = new Map([['--font-manrope', `'${FONT_FAMILY}'`]]);

/**
 * The `var()` calls of a value with their spans, including a fallback that holds parentheses.
 * @param {string} value
 * @returns {{ start: number, end: number, name: string, fallback: string | undefined }[]}
 */
function findVarCalls(value) {
  const calls = [];
  let index = value.indexOf('var(');
  while (index !== -1) {
    let depth = 0;
    let end = index + 'var'.length;
    for (; end < value.length; end += 1) {
      if (value[end] === '(') depth += 1;
      if (value[end] === ')') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    if (depth !== 0) throw new Error(`Unbalanced var() in: ${value}`);
    const inner = value.slice(index + 'var('.length, end);
    const comma = inner.indexOf(',');
    calls.push({
      start: index,
      end: end + 1,
      name: (comma === -1 ? inner : inner.slice(0, comma)).trim(),
      fallback: comma === -1 ? undefined : inner.slice(comma + 1).trim(),
    });
    index = value.indexOf('var(', end + 1);
  }
  return calls;
}

/**
 * A value with every `var()` replaced by the final value of its variable.
 * @param {string} value
 * @param {Map<string, string>} variables the custom properties in scope
 * @param {string[]} [seen] the chain of variables being resolved, against cycles
 * @returns {string}
 */
export function resolveValue(value, variables, seen = []) {
  let result = '';
  let last = 0;
  for (const call of findVarCalls(value)) {
    result += value.slice(last, call.start);
    if (seen.includes(call.name)) {
      throw new Error(`Cyclic variable: ${[...seen, call.name].join(' → ')}`);
    }
    const own = variables.get(call.name) ?? RUNTIME_VARIABLES.get(call.name);
    if (own !== undefined) {
      result += resolveValue(own, variables, [...seen, call.name]);
    } else if (call.fallback !== undefined) {
      result += resolveValue(call.fallback, variables, seen);
    } else {
      throw new Error(`Unknown variable ${call.name} in: ${value}`);
    }
    last = call.end;
  }
  return result + value.slice(last);
}

/** The custom properties declared directly in a rule, in order. */
function customProperties(rule) {
  const properties = new Map();
  rule.each((node) => {
    if (node.type === 'decl' && node.prop.startsWith('--')) properties.set(node.prop, node.value);
  });
  return properties;
}

/**
 * The light tokens of `globals.css`: the custom properties of `:root`, the radii and the sans font
 * of `@theme inline`, and the `:root` of the compact media rule. `.dark` is not read.
 * @param {string} css the content of `globals.css`
 * @returns {{ root: Map<string, string>, compact: Map<string, string> }} resolved values by name;
 *   `compact` holds every token whose value differs with the compact sizes, derived ones included
 */
export function readTokens(css) {
  const tree = postcss.parse(css);
  const root = new Map();
  const compactDeclared = new Map();
  const theme = new Map();
  tree.each((node) => {
    if (node.type === 'rule' && node.selector === ':root') {
      for (const [name, value] of customProperties(node)) root.set(name, value);
    } else if (node.type === 'atrule' && node.name === 'media' && node.params === COMPACT_MEDIA) {
      node.each((child) => {
        if (child.type === 'rule' && child.selector === ':root') {
          for (const [name, value] of customProperties(child)) compactDeclared.set(name, value);
        }
      });
    } else if (node.type === 'atrule' && node.name === 'theme' && node.params === 'inline') {
      for (const [name, value] of customProperties(node)) {
        if ((name.startsWith('--radius-') && value !== 'initial') || name === '--font-sans') {
          theme.set(name, value);
        }
      }
    }
  });
  if (root.size === 0) throw new Error('globals.css has no :root custom properties');
  if (compactDeclared.size === 0) throw new Error(`globals.css has no @media ${COMPACT_MEDIA}`);

  const resolved = new Map();
  for (const [name, value] of [...root, ...theme]) {
    resolved.set(name, resolveValue(value, root));
  }
  // Every token is resolved again with the compact sizes, so one derived from them (in :root or
  // @theme) changes with them; the media rule holds the tokens whose value changes.
  const compact = new Map();
  const compactScope = new Map([...root, ...compactDeclared]);
  for (const [name, value] of [...compactScope, ...theme]) {
    const compactValue = resolveValue(value, compactScope);
    if (compactValue !== resolved.get(name)) compact.set(name, compactValue);
  }
  return { root: resolved, compact };
}

/**
 * The `@font-face` rules of `FONT_FILES` from the CSS of `@fontsource-variable/manrope`, with the
 * family of the theme and URLs relative to the theme's `css` folder.
 * @param {string} fontsourceCss the content of the package's `index.css`
 * @returns {string[]}
 */
export function readFontFaces(fontsourceCss) {
  const faces = [];
  postcss.parse(fontsourceCss).walkAtRules('font-face', (rule) => {
    const src = rule.nodes.find((node) => node.type === 'decl' && node.prop === 'src');
    const file = FONT_FILES.find((name) => src?.value.includes(`/${name})`));
    if (file === undefined) return;
    const face = rule.clone();
    face.walkDecls('font-family', (decl) => {
      decl.value = `'${FONT_FAMILY}'`;
    });
    face.walkDecls('src', (decl) => {
      decl.value = decl.value.replace(/url\([^)]*\)/, `url('../fonts/${file}')`);
    });
    faces.push({ file, css: face.toString() });
  });
  const missing = FONT_FILES.filter((file) => !faces.some((face) => face.file === file));
  if (missing.length > 0) throw new Error(`No @font-face for ${missing.join(', ')}`);
  return FONT_FILES.map((file) => faces.find((face) => face.file === file).css);
}

/**
 * The content of `css/trybun-tokens.css`.
 * @param {{ root: Map<string, string>, compact: Map<string, string> }} tokens
 * @param {string[]} fontFaces
 * @param {string[]} header comment lines
 */
export function renderTokens(tokens, fontFaces, header) {
  const declarations = (map, indent) =>
    [...map].map(([name, value]) => `${indent}--trybun-${name.slice(2)}: ${value};`);
  return [
    '/*',
    ...header.map((line) => ` * ${line}`),
    ' */',
    ...fontFaces.flatMap((face) => [face, '']),
    ':root {',
    ...declarations(tokens.root, '  '),
    '}',
    '',
    `@media ${COMPACT_MEDIA} {`,
    '  :root {',
    ...declarations(tokens.compact, '    '),
    '  }',
    '}',
    '',
  ].join('\n');
}

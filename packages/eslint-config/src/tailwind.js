// Lint rules of Tailwind CSS classes (§2.6): only the tokens of the theme are used.
import betterTailwindcss from 'eslint-plugin-better-tailwindcss';

/**
 * Utilities of the token categories – colours, spacing, sizing, typography, radii and shadows –
 * as the start of a class (after its variants and the important or negative prefix).
 */
const TOKEN_UTILITIES = [
  'bg',
  'text',
  'font',
  'leading',
  'tracking',
  'indent',
  'decoration',
  'underline-offset',
  'border(?:-[xytrblse])?',
  'divide(?:-[xy])?',
  'outline(?:-offset)?',
  'ring(?:-offset)?',
  'inset-ring',
  'shadow',
  'inset-shadow',
  'drop-shadow',
  'text-shadow',
  'fill',
  'stroke',
  'from',
  'via',
  'to',
  'accent',
  'caret',
  'placeholder',
  'p[xytrblse]?',
  'm[xytrblse]?',
  'scroll-[mp][xytrblse]?',
  'gap(?:-[xy])?',
  'space-[xy]',
  'w',
  'h',
  'size',
  'min-[wh]',
  'max-[wh]',
  'basis',
  'inset(?:-[xy])?',
  'top',
  'right',
  'bottom',
  'left',
  'start',
  'end',
  'rounded(?:-[a-z]{1,2})?',
];

/**
 * Arbitrary values in the token categories (`bg-[#E0482C]`, `p-[13px]`). CSS variables
 * (`h-(--drawer-height)`) and CSS-wide keywords (`rounded-[inherit]`) are allowed.
 */
export const ARBITRARY_TOKEN_VALUE = `(?:^|:)!?-?(?:${TOKEN_UTILITIES.join('|')})-\\[(?!(?:inherit|initial|unset|revert)\\])`;

/** A literal colour anywhere in an arbitrary value, property or variable. */
export const LITERAL_COLOUR =
  '\\[[^\\]]*(?:#[0-9a-fA-F]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\\()';

/**
 * Where a class string stands besides the defaults of the plugin (`class`/`className`, the calls
 * of `cn`, `cva` and the like): a prop whose name ends in `ClassName`, and a constant or variable
 * named as one that holds classes – its strings, the values of its objects and what its function
 * returns. The names are whole-name, case-sensitive patterns. A class string outside `className`
 * is written through `cn` (§18.6), which Prettier sorts too; these names catch one that is not.
 *
 * - A prop is listed twice, as the plugin lists `className`: the bare entry reads a string or a
 *   template literal, the entry with `strings` an expression (a ternary, `&&`).
 * - The names apply to every file of a package that uses the configuration, so a variable of
 *   another meaning must not end like these (`ticketClasses` would be read as Tailwind classes).
 * - The plugin drops an entry it cannot read without an error; the tests of this package prove
 *   every ending.
 */
export const CLASS_SELECTORS = [
  { kind: 'attribute', name: '^.+ClassName$' },
  { kind: 'attribute', name: '^.+ClassName$', match: [{ type: 'strings' }] },
  {
    kind: 'variable',
    name: '^.+(?:ClassNames?|Classes|_CLASS(?:_NAMES?|ES)?|_STYLES)$',
    match: [
      { type: 'strings' },
      { type: 'objectValues' },
      { type: 'anonymousFunctionReturn', match: [{ type: 'strings' }, { type: 'objectValues' }] },
    ],
  },
];

const TOKENS_ONLY = 'Use a token of the theme instead of an arbitrary value (§2.6).';

/**
 * Any class that names the brand accent (Gold), except the fill or stroke of a shape: utilities,
 * `!` before or after, any opacity, and variable references such as `text-(--color-brand-accent)`.
 * A fill or stroke with an opacity (`fill-brand-accent/50`) passes this rule so that `COLOUR_MIX`
 * reports it with the message of a colour mix.
 * Gold is close to the warning colour and has 2.17:1 on white, so it is never text, a button or a
 * status (2026-11-27-brand-teal-palette).
 */
export const BRAND_ACCENT_OUTSIDE_SHAPES =
  '^(?!(?:[^:]*:)*!?(?:fill|stroke)-brand-accent(?:/[^!]+)?!?$).*brand-accent';

const BRAND_ACCENT_SHAPES_ONLY =
  'The brand accent (Gold) is only for the fill or stroke of the mark and illustrations, never text, buttons or statuses.';

/**
 * A time written in a class instead of a motion token (design-system foundations, Motion): a
 * numbered duration or delay (`duration-150`, which Tailwind resolves to 150 ms without any
 * token, `delay-75`, `animation-duration-300`), or a time in an arbitrary value, property or
 * variable, negative or in capitals too (`[transition:opacity_500ms]`,
 * `duration-[calc(var(--x)*400ms)]`, `[animation-delay:-1s]`, `[--fade:1S]`). A zero stops a
 * motion and stays allowed (`duration-0`, `[transition-duration:0s]`).
 */
export const LITERAL_TIME =
  '(?:(?:^|:)!?(?:duration|delay|animation-duration)-(?!0!?$)\\d|\\[[^\\]]*(?<![A-Za-z0-9.-])-?(?!0+[mM]?[sS](?![A-Za-z0-9-]))\\d*\\.?\\d+[mM]?[sS](?![A-Za-z0-9-]))';

/** An easing curve written in an arbitrary value, property or variable (`ease-[cubic-bezier(…)]`). */
export const LITERAL_CURVE = '\\[[^\\]]*(?<![A-Za-z0-9-])(?:cubic-bezier|steps|linear)\\(';

const MOTION_TOKENS_ONLY =
  'Use a motion token of the theme (`duration-fast`, `ease-sheet`, `var(--transition-duration-stack)`) instead of a time or a curve; `duration-0` and the keywords `ease-linear`, `-in`, `-out` and `-in-out` stay allowed.';

/**
 * Colour utilities whose modifier mixes the colour with transparency, besides `text-` (which also
 * covers `text-shadow-`) and `bg-` (below), including `scrollbar-*` of Tailwind 4.3 and
 * `shimmer-color` of `shadcn/tailwind.css`. A name covers its sides and parts (`border-x-`,
 * `border-bs-`, `ring-offset-`), as the value that follows may contain dashes.
 */
const COLOUR_UTILITIES = [
  'border',
  'divide',
  'outline',
  'ring',
  'inset-ring',
  'shadow',
  'inset-shadow',
  'drop-shadow',
  'fill',
  'stroke',
  'from',
  'via',
  'to',
  'accent',
  'caret',
  'placeholder',
  'decoration',
  'scrollbar-thumb',
  'scrollbar-track',
  'shimmer-color',
];

/**
 * `text-`, except a text size with its line height (`text-sm/6`; the sizes of Tailwind's default
 * `--text-*` scale, as the theme defines none – a size added to the theme goes here too), a type
 * hint that makes the value a font size in Tailwind 4.3 (`size:`, `length:`, `percentage:`,
 * `absolute-size:`, `relative-size:`; `text-(length:--size)/6`) and an arbitrary value, which is
 * rejected as one (a CSS-wide keyword such as `text-[inherit]/50` stays: a browser drops
 * `color-mix` with a keyword).
 */
const TEXT_COLOUR =
  'text-(?!(?:xs|sm|base|lg|xl|[2-9]xl)/|\\[|\\((?:size|length|percentage|absolute-size|relative-size):)';

/** `bg-`, except a gradient, whose modifier is its interpolation (`bg-linear-to-r/[in_oklab]`). */
const BG_COLOUR = 'bg-(?!(?:linear|radial|conic)(?![A-Za-z0-9]))';

/** The value of a utility up to its modifier: a name, a `(…)` or a `[…]` (`(color:--x)`). */
const COLOUR_VALUE = '(?:\\([^)]*\\)|\\[[^\\]]*\\]|[^/:([])+';

/**
 * A colour mixed with transparency by a modifier (`bg-primary/50`, `text-foreground/[0.7]`,
 * `border-input/(--alpha)`, `bg-(color:--x)/50`, `scrollbar-thumb-muted/50`, an arbitrary property
 * `[color:var(--primary)]/50`): the status quartets, `--overlay` and the other tokens are the
 * colours of every surface, so a mix escapes the contrast tests of the tokens (design-system
 * foundations, Token structure and lint). Fractions of sizes (`top-1/2`), the line height of a text
 * size and the interpolation of a gradient are not colours and stay. The alpha of a mask
 * (`mask-linear-from-black/50`) stays too: a mask paints no colour, so the contrast tests do not
 * apply (#704). `/100`, which mixes nothing, is reported as well: it has no use.
 */
export const COLOUR_MIX = `(?:(?:^|:)!?-?(?:${TEXT_COLOUR}|${BG_COLOUR}|(?:${COLOUR_UTILITIES.join('|')})-)${COLOUR_VALUE}|(?:^|:)!?\\[[^\\]]+\\])/[\\d[(]`;

const COLOUR_MIX_MESSAGE =
  'Use a colour token of the theme (a subtle status fill, `--overlay`, `--accent`) instead of mixing a colour with transparency; the tokens are what the contrast tests check.';

/** A character of an arbitrary variant, or one nested bracket (`[.dark_&[data-open]]`). */
const VARIANT_PART = '(?:[^[\\]]|\\[[^\\]]*\\])';

/**
 * The inside of an arbitrary variant that selects the dark theme: a lookahead finds `.dark` or
 * `prefers-color-scheme`, then the rest of the variant is taken in one step, as an atomic group
 * (`(?=(…))\1`), so a long class costs quadratic time at most, not cubic.
 */
const DARK_VARIANT_BODY = `(?=${VARIANT_PART}*?(?:\\.dark(?![A-Za-z0-9-])|prefers-color-scheme))(?=(${VARIANT_PART}*))\\1`;

/**
 * A `dark:` variant, alone or composed (`not-dark:`, `group-dark/item:`, `peer-dark:`, `in-dark:`,
 * `has-dark:`), an arbitrary variant that selects the dark theme (`[.dark_&]:`, `in-[.dark]:`,
 * `not-[.dark_&]:`, `[.dark_&[data-open]]:`) or the colour scheme of the system
 * (`[@media(prefers-color-scheme:dark)]:`, also `light`): dark mode works through the tokens alone,
 * with no exceptions (§2.6), so the light and the dark theme cannot drift apart class by class, and
 * the theme is switched only by `.dark`. A group named `dark` (`group-hover/dark:`), `scheme-dark`
 * and `[color-scheme:dark]` do not select the theme and stay. The pattern does not catch an
 * attribute selector on `class` (`[[class~=dark]_&]:`), which can match `dark` in ways a pattern
 * cannot list (`[class*=ar]`), nor `@apply` in a CSS file, which the lint does not read.
 */
export const DARK_VARIANT = `(?:^|:)(?:(?:not|group|peer|in|has)-)*(?:dark|\\[${DARK_VARIANT_BODY}\\])(?:/[^:]*)?:`;

const DARK_VARIANT_MESSAGE =
  'Dark mode works through the tokens alone (§2.6): give the token its dark value in `globals.css` instead of a `dark:` class.';

/**
 * Tailwind's square sizes of 12 to 24 px, which the icon sizes by role replace (design-system
 * foundations, Icons): `size-icon-badge` 12, `-compact` 14, `size-icon` 16, `-nav` 20 and `-bar`
 * 24 px, with any variant (`[&_svg:not([class*='size-'])]:size-4`) and the important prefix or
 * suffix. Other square sizes – an avatar's `size-8`, a target's `size-11` – stay.
 */
export const ICON_SIZE_NUMBERED = '(?:^|:)!?size-(?:3|3\\.5|4|5|6)!?$';

const ICON_SIZE_TOKENS_ONLY =
  'Use an icon size of the theme (`size-icon-badge` 12, `size-icon-compact` 14, `size-icon` 16, `size-icon-nav` 20, `size-icon-bar` 24 px) instead of `size-3` … `size-6`.';

/**
 * An outline removed in every mode, with any variant: `outline-none`, `outline-0` or an arbitrary
 * `outline` property. Beside a focus ring – a box shadow, which forced colours (Windows contrast
 * themes) remove – it leaves no focus indicator at all (§13.4, #610).
 */
export const OUTLINE_REMOVED =
  '(?:^|:)!?(?:outline-(?:none|0)|\\[outline(?:-style|-width|-color)?:.*\\])!?$';

const OUTLINE_REMOVED_MESSAGE =
  'Forced colours remove the focus ring: use `focus-visible:outline-hidden` beside the ring, or `focus-unmarked` on an element that takes the focus by script and shows none.';

/**
 * `outline-hidden` without the state that shows the ring or the highlight (`focus-visible:`,
 * `focus:`, `data-highlighted:`, alone or among other variants): in forced colours it draws an
 * outline at rest, which looks like the focus indicator on every such element.
 */
export const OUTLINE_AT_REST =
  '^(?!(?:.*:)?(?:focus-visible|focus|data-highlighted):(?:.*:)?!?outline-hidden!?$)(?:.*:)?!?outline-hidden!?$';

const OUTLINE_AT_REST_MESSAGE =
  'In forced colours `outline-hidden` draws an outline at rest: set it with the state that shows the ring or the highlight (`focus-visible:`, `focus:`, `data-highlighted:`), or use `focus-unmarked`.';

/**
 * The correctness rules of eslint-plugin-better-tailwindcss and the ban on arbitrary values.
 * Class order is left to the Prettier plugin of Tailwind CSS.
 * @param {{ entryPoint: string }} options `entryPoint` is the CSS file with the theme
 */
export function tailwind({ entryPoint }) {
  return [
    {
      name: 'trybun/tailwind',
      files: ['**/*.{ts,tsx}'],
      plugins: { 'better-tailwindcss': betterTailwindcss },
      settings: {
        'better-tailwindcss': { entryPoint, selectors: { extends: CLASS_SELECTORS } },
      },
      rules: {
        ...betterTailwindcss.configs['correctness-error'].rules,
        'better-tailwindcss/no-restricted-classes': [
          'error',
          {
            restrict: [
              { pattern: ARBITRARY_TOKEN_VALUE, message: TOKENS_ONLY },
              { pattern: LITERAL_COLOUR, message: TOKENS_ONLY },
              { pattern: BRAND_ACCENT_OUTSIDE_SHAPES, message: BRAND_ACCENT_SHAPES_ONLY },
              { pattern: LITERAL_TIME, message: MOTION_TOKENS_ONLY },
              { pattern: LITERAL_CURVE, message: MOTION_TOKENS_ONLY },
              { pattern: ICON_SIZE_NUMBERED, message: ICON_SIZE_TOKENS_ONLY },
              { pattern: COLOUR_MIX, message: COLOUR_MIX_MESSAGE },
              { pattern: DARK_VARIANT, message: DARK_VARIANT_MESSAGE },
              { pattern: OUTLINE_REMOVED, message: OUTLINE_REMOVED_MESSAGE },
              { pattern: OUTLINE_AT_REST, message: OUTLINE_AT_REST_MESSAGE },
            ],
          },
        ],
      },
    },
  ];
}

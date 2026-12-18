# Trybun brand assets

## The mark

The Trybun mark is a letter **T** whose stem splits like branches in git: the Deep Teal branch stands for the development team, the Gold branch for the customers. Both meet in one stem – customer requests and developer work on one path.

## Files

| File | Use |
|---|---|
| `trybun-icon.svg` | Primary icon, on light backgrounds |
| `trybun-icon-on-dark.svg` | Icon on dark backgrounds (White and Gold) |
| `trybun-icon-mono.svg` | One-colour icon (Deep Teal), e.g. badges, print |
| `trybun-icon-mono-white.svg` | One-colour icon (white) on dark backgrounds |
| `trybun-logo-light.svg` | Icon + wordmark, light background; the editable source of the outlined logo |
| `trybun-logo-light-outlined.svg` | The same with the wordmark as outlines: for places without web fonts (an SVG shown as an image, e.g. the Keycloak sign-in pages), print and design tools |
| `trybun-logo-dark.svg` | Icon + wordmark on a Deep Teal background |
| `trybun-icon-512.png` | Icon, transparent background, 512 px |
| `trybun-avatar-512.png` | Square avatar with white background (GitHub organization, social profiles) |
| `favicon.ico` | Favicon, 16/32/48 px |
| `trybun-social-preview.png` | Social preview of the GitHub repository, 1280 × 640 px, on Deep Teal |
| `trybun-logo-light-email.png` | The outlined logo for e-mails: 160 px wide on a rounded White plate, 2× (352 × 108 px) |

The wordmark in `trybun-logo-light.svg` and `trybun-logo-dark.svg` is text in the **Manrope ExtraBold** font. It shows in Manrope only where the page loads that font; elsewhere use `trybun-logo-light-outlined.svg` (see *Outlined logo* below).

The Keycloak theme keeps copies, written by `pnpm build`: `docker/keycloak/themes/trybun/login/resources/img/trybun-logo.<hash>.svg` (the outlined logo) and `favicon.<hash>.ico`, named by their content hash so a changed file reaches browsers (#690), and `docker/keycloak/themes/trybun/email/resources/img/trybun-logo-light.png` (the e-mail logo, under a fixed name because sent e-mails refer to it).

The web application keeps copies: `apps/web/src/app/favicon.ico` and `apple-icon.png` (the avatar), `apps/web/public/icons/` (the primary icon as SVG and as PNG of 192 and 512 px), and `apps/web/src/app/icon.svg`, the primary icon with a `prefers-color-scheme: dark` rule that switches it to the dark-background version on a dark browser tab. The favicon follows the browser theme, not the theme of the page; Safari 26 ignores the rule and shows the light version. The header of the application loads `public/icons/trybun-icon.svg`, which has no such rule: in some browsers (Safari) an SVG image follows the theme of the system rather than the page, and the header is light.

The SVG files are plain SVG written from the geometry of the mark, without embedded metadata. The PNG files are screenshots in Chromium (Playwright) with Manrope from `@fontsource-variable/manrope`, with grayscale antialiasing (`--disable-lcd-text`):

- `trybun-icon-512.png` and the 192 px copy: `trybun-icon.svg` at the full size of the image, transparent background;
- `trybun-avatar-512.png`: `trybun-icon.svg` in a 352 px square at (80, 80), on White;
- `favicon.ico`: `trybun-icon.svg` rendered at 16, 32 and 48 px, stored as PNG images;
- `trybun-logo-light-email.png` (352 × 108, device scale factor 2): `trybun-logo-light-outlined.svg` at 160 × 38 px, centred in a 176 × 54 px plate of White (`--card`) with an 8 px radius (`--radius-container`) and 8 px padding (the clear space of the crossbar), the corners transparent. The plate keeps the dark logo readable where an e-mail client inverts the colours of the message in dark mode (Gmail for iOS, Outlook for Windows), which it does not do to images (#685);
- `trybun-social-preview.png` (1280 × 640, Deep Teal background):
  - the mark of `trybun-logo-dark.svg` (White and Gold) with the transform `translate(285,134.6) scale(2.1875) translate(10,10) scale(0.8)`;
  - the wordmark `trybun` at x 519.3, baseline 301.5, Manrope 800, 148.2 px, letter spacing −5.97 px, White;
  - the tagline "Customer requests and developer work on one path", centred at x 640, baseline 406, Manrope 500, 36 px, White at 85 % opacity;
  - "OPEN SOURCE · SELF-HOSTED · MIT", centred at x 640, baseline 478, Manrope 500, 22 px, letter spacing 1.8 px, White at 65 % opacity.

To change a colour, change it in every SVG file and render the PNG and ICO files again as described above.

### Outlined logo

`trybun-logo-light-outlined.svg` is made from `trybun-logo-light.svg` by [`outline-wordmark.py`](outline-wordmark.py). It replaces the single `<text>` with one path:
- **Font:** the variable Manrope of `@fontsource-variable/manrope` (`manrope-latin-wght-normal.woff2`), instanced at the weight of the text (800) with fontTools.
- **Shaping:** HarfBuzz, with the font's kerning on and its optional ligatures off, as CSS Text 3 (7.2) asks when `letter-spacing` is not zero. Then the letter spacing of the text.
- **Positions:** they follow the font's metrics. Chromium on Linux rounds glyph advances when it rasterizes, so a screenshot of the text version can differ by up to about 1 px at the last letter.
- **Kept as is:** the mark, `role="img"`, `aria-label` and `<title>`.

Run it again whenever the wordmark of `trybun-logo-light.svg` changes. The Python packages are installed only into a temporary folder; they are not a dependency of the project:

```sh
pip install --target /tmp/outline fonttools==4.69.1 brotli==1.2.1 uharfbuzz==0.57.0
PYTHONPATH=/tmp/outline python3 docs/brand/outline-wordmark.py \
  packages/ui/node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2 \
  docs/brand/trybun-logo-light.svg docs/brand/trybun-logo-light-outlined.svg
```

Check the result against the text version rendered in Chromium with Manrope loaded. The outlines may differ only by the rounding of the glyph positions described above.

Manrope is Copyright 2019 The Manrope Project Authors (https://github.com/sharanda/manrope), licensed under the SIL Open Font License 1.1. The OFL allows logos made from the font's outlines, and the outlined artwork is not subject to the OFL ([OFL FAQ](https://openfontlicense.org/ofl-faq/), 1.1 and 1.13).

## Colours

| Name | Hex | Use |
|---|---|---|
| Teal | `#035F5C` | The action and interaction colour of the UI: primary button, selection, focus, links (not in the mark) |
| Deep Teal | `#071F20` | Team branch, crossbar and wordmark of the mark; brand surfaces (sign-in panel, e-mail header, social preview) |
| Gold | `#DCA81C` | Customer branch of the mark; a brand accent only, never text, buttons or statuses |
| White | `#FFFFFF` | Backgrounds; team branch and crossbar of the mark on dark backgrounds |

These colours were chosen on 2026-11-27 ([change specification](../../.ai/specs/implemented/2026-11-27-brand-teal-palette.md)).

## Typography

- Wordmark: **Manrope ExtraBold (800)**, always lowercase: `trybun`.
- In running text the name is written **Trybun**.

## UI design tokens

**Status: proposed – requires human approval.** The tokens below are defined in [`packages/ui/src/styles/globals.css`](../../packages/ui/src/styles/globals.css) (Rule 6, [§2.6](../spec/02-agent-rules.md)); a human approves the final values in the S0-07 pull request.

The brand colours above are not a complete UI palette. The UI uses the token set of shadcn/ui, derived from the brand as follows; Tailwind's default colour palette is not available:

- **Teal** is the one colour of **action and interaction**, used rarely, as in Plane: the primary button (`--primary`, hover `--primary-hover`), selected states (checked switch, radio and checkbox, active tab, selected row `--selected`), the focus ring (`--ring`) and links in running text (`--link`). It comes as a 12-step scale in OKLCH (`--brand-1` … `--brand-12`, hue about 190) with the roles of Radix Colors: 1–2 backgrounds, 3–5 component backgrounds, 6–8 borders, 9 the solid fill, 10 hover, 11 text, 12 strong text. In the dark theme the fill is light Teal with dark step 1 text (`#0D1010`).
- **Neutrals** come from a 12-step scale at hue 196, between Teal and Deep Teal, with very low chroma (`--neutral-1` … `--neutral-12`, [design-system foundations](../../.ai/specs/implemented/2026-11-28-design-system-foundations.md)): step 12 is the text, step 11 secondary text, the low steps surfaces, states and decorative lines (steps 2–6 in light, 1–7 in dark), step 9 the boundary of fields. Ink `#141A2E` was the neutral of the earlier palette and is no longer used in the UI.
- **Gold** is a **brand accent only** (`--brand-accent`): the fill or stroke of the mark and of illustrations, never text, buttons or statuses. It is 4° of hue from the dark-theme warning and has 2.17:1 on White. The lint rules of `@trybun/eslint-config` allow it only as `fill-brand-accent` and `stroke-brand-accent`.
- **Semantic colours** (success, warning, danger) use the 700 shades of the Tailwind palette in the light theme and the 400 shades in the dark theme; info keeps its own blue. They are used as solid backgrounds with White text (light) or step 1 text (dark) – buttons and badges –, or as subtle fills with their own text and border tokens – a message in the page (`Alert`, whose text stays the text of the page and whose icon takes the status text colour) and internal notes –, and always combined with an icon or text ([§13.4](../spec/13-non-functional.md)). A message in the page is never a solid fill: the error of a control inside it would lose its contrast (1.28:1 on the solid warning, QA of #786); an action in it is the bordered `outline` button, as on the page, since a `secondary` fill vanishes on the tint.

| Token | Light | Dark | Contrast |
|---|---|---|---|
| `--background` | White `#FFFFFF` | `#131616` (step 2) | |
| `--foreground` | `#152120` (step 12) | `#E8EEEE` (step 12) | 16.53:1 / 15.51:1 |
| `--card`, `--popover` | White, with `--border` | `#1B1F1F` (step 3), with `--border` | |
| `--sidebar`, `--sunken` | `#F7FAFA` (step 2) | `#0D1010` (step 1) | side navigation; Kanban columns, table headers, code blocks |
| `--primary` / `--primary-foreground` | Teal `#035F5C` (brand step 9) / White | `#6EBFB9` (brand step 9) / `#0D1010` | 7.51:1 / 8.93:1 |
| `--primary-hover` | `#01504D` (brand step 10) | `#82CEC8` (brand step 10) | with the foreground 9.31:1 / 10.57:1 |
| `--selected` | `#DEF4F2` (brand step 3) | `#0D2725` (brand step 3) | text 14.43:1 / 13.41:1; 1.15:1 / 1.16:1 against `--background`, so a selected row also shows a check |
| `--secondary`, `--muted` | `#EFF3F3` (step 3) | `#212626` (step 4) | text 14.79:1 / 13.06:1 |
| `--accent` / `--accent-active` | `#E7ECEC` / `#E0E6E6` (steps 4, 5) | `#262C2C` / `#2D3434` (steps 5, 6) | hovered / pressed rows and menu items |
| `--muted-foreground` | `#566060` (step 11) | `#AFB8B8` (step 11) | on `--background` 6.49:1 / 8.99:1, at least 5.14:1 / 6.28:1 on every surface |
| `--destructive` / `-foreground` | red-700 `#C10007` / White | red-400 `#FF6467` / `#0D1010` | 6.42:1 / 6.62:1 |
| `--success` / `-foreground` | green-700 `#008236` / White | green-400 `#05DF72` / `#0D1010` | 4.95:1 / 10.74:1 |
| `--warning` / `-foreground` | amber-700 `#BB4D00` / White | amber-400 `#FFB900` / `#0D1010` | 5.03:1 / 11.10:1 |
| `--info` / `-foreground` | `#2563EB` / White | `#60A5FA` / `#0D1010` | 5.17:1 / 7.52:1 |
| `--{status}-hover` | darker fill, e.g. `#A20306` for destructive | lighter fill, e.g. `#FF8B88` | label 6.42–8.23:1 / 8.46–13.57:1 |
| `--{status}-subtle`, `-text`, `-border` | e.g. success `#E6FAE9`, `#03642B`, `#94CF9F` | e.g. success `#17321E`, `#8FE1A1`, `#346C42` | text on its subtle fill 6.71–7.50:1 / 8.51–8.90:1; borders decorative (values in [`globals.css`](../../packages/ui/src/styles/globals.css)) |
| `--border` / `--border-hover` | `#D8DFDF` / `#BBC4C3` (steps 6, 8) | `#383F3F` / `#495252` (steps 7, 8) | decorative, never the only cue |
| `--input` / `--input-hover` | `#778181` / `#717B7B` (steps 9, 10) | `#788382` / `#848F8E` (steps 9, 10) | boundary of form fields (WCAG 1.4.11): 4.01:1 / 4.65:1 on the page, at least 3.17:1 / 3.25:1 on every surface |
| `--ring` | Teal `#035F5C` (brand step 9) | `#6EBFB9` (brand step 9) | focus indicator, 2 px ([§13.4](../spec/13-non-functional.md)); on `--background` 7.51:1 / 8.51:1, on `--muted` 6.72:1 / 7.17:1 |
| `--link` | `#035F5C` (brand step 11) | `#8CD4CE` (brand step 11) | links in running text, underlined; on `--background` 7.51:1 / 10.77:1 |
| `--overlay` | step 12 at 40 % | Black 60 % | backdrop of dialogs and sheets |
| `--shadow-raised`, `-overlay`, `-modal` | two layers in step 12 at low alpha | two layers of black | only what floats or moves (menus, popovers, dialogs, toasts, a dragged card) |
| `--brand-accent` | Gold `#DCA81C` | Gold `#DCA81C` | fill and stroke of shapes only |
| `--spacing-control`, `-control-sm`, `-menu-item`, `-nav-item`, `-row`, `-target` | touch: 44 / 44 / 44 / 44 / 44 / 44 px; desktop with a precise pointer: 32 / 28 / 32 / 32 / 40 / 0 px | same | sizes of what a person touches or clicks ([§2.9](../spec/02-agent-rules.md)): buttons, fields, select triggers and tabs; small buttons; items of menus and options of lists; items of the side navigation; the minimum height of a table row; the minimum of links and labels that are as high as their text; utilities `h-control`, `size-control-sm`, `min-h-menu-item`, `min-h-nav-item`, `h-row`, `min-h-target` |
| `--radius-inner`, `-control`, `-container`, `-dialog` | 4 / 6 / 8 / 12 px | same | by role, never by size: items in menus and checkboxes, buttons and fields, cards, menus and toasts, dialogs and bottom sheets; avatars and status pills are `rounded-full` |
| `--spacing-icon-badge`, `-icon-compact`, `-icon`, `-icon-nav`, `-icon-bar` | 12 / 14 / 16 / 20 / 24 px | same | icon sizes by role: a glyph inside a badge; the check mark of a checkbox and the glyphs of small controls; the default (inline, controls, menus, fields); the side navigation, icons beside reading-size text and the glyph of a 44 px tile (an attachment's type); app bars (header actions, bottom navigation); utilities `size-icon` and the like, `size-3` … `size-6` are rejected by the lint |
| `--transition-duration-fast`, `-default`, `-base`, `-toast`, `-slow`, `-swipe`, `-drawer`, `-stack` | 100 / 150 / 200 / 250 / 300 / 400 / 450 / 500 ms | same | today's timing by role: popups, menus and dialogs; hover and state changes of controls and tooltips (also Tailwind's default for `transition-*`); the drawer's swipe handle; a toast's content; the drawer's content; the drawer's close after a swipe (times its strength); the drawer's panel and overlay; the toast stack; utilities `duration-fast` and the like |
| `--ease-default`, `-emphasized`, `-sheet`, `-spring` | `cubic-bezier(0.4, 0, 0.2, 1)` / `(0.22, 1, 0.36, 1)` / `(0.32, 0.72, 0, 1)` / `(0.45, 1.005, 0, 1.005)` | same | Tailwind's default curve; toasts and the drawer's panel; the drawer's overlay; the drawer's content; utilities `ease-sheet` and the like, beside Tailwind's `ease-linear`, `-in`, `-out`, `-in-out` |

Text uses nine styles by role, `type-*` utilities applied through `Heading` and `Text` of `@trybun/ui`: `title-page` 24/32 700, `title-section` 18/28 600, `title-group` 16/24 600, `body-reading` 16/24, `body-reading-strong` 16/24 500, `body` 14/20, `body-prose` 14/21, `body-strong` 14/20 500 and `caption` 12/16 500 (size/line height, weight). Spacing and breakpoints are those of Tailwind CSS until the next steps of the design-system foundations; sizes of controls, targets and icons, radii, shadows, durations and easings are the tokens above, and the lint rejects a time or a curve written in a class (`duration-0` stays allowed); the breakpoints `md` (768 px) and `xl` (1280 px) are the tablet and desktop widths of [§2.9](../spec/02-agent-rules.md).

**UI typeface:** Manrope (variable font, self-hosted with `next/font` in the web application, Fontsource in Storybook) through the CSS variable `--font-manrope`, fallback `system-ui, sans-serif`. Code uses the monospace stack `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` (`--font-mono`), as the e-mails do; ticket identifiers and project keys use Manrope with tabular figures (`Identifier`).

## Rules

- Keep clear space around the mark of at least the height of its crossbar.
- Minimum size: 16 px for the icon, 80 px width for the logo with wordmark.
- Do not recolour the branches, rotate, stretch, outline or add effects to the mark.
- Versions: on light backgrounds Deep Teal and Gold; on dark backgrounds (Ink, Deep Teal) White and Gold; one colour Deep Teal, or White on dark backgrounds.
- Gold is never used for text, buttons or statuses; the customer side in the UI is never shown by colour alone.
- After a change of the mark, check the favicon at 16 px on a light and a dark browser tab.
- On photos or busy backgrounds, use the one-colour version.

## Project README header

Use the icon (pure shapes, no font dependency) with a regular Markdown heading. The `<picture>` element switches to the dark-background icon in GitHub's dark theme:

```html
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/trybun-icon-on-dark.svg">
    <img src="docs/brand/trybun-icon.svg" alt="" width="96">
  </picture>
</p>
<h1 align="center">Trybun</h1>
<p align="center">Customer requests and developer work on one path</p>
```

## GitHub social preview

`trybun-social-preview.png` (1280 × 640) is uploaded in the repository settings: **Settings → General → Social preview**.

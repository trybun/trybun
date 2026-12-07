# Design-system foundations in the Plane direction

| | |
|---|---|
| Status | `implemented` |
| Created | 2026-11-28 |
| Plan task | – |
| System specification sections | §2.6, §2.9, §13.4, §18.6; [`docs/brand/README.md`](../../../docs/brand/README.md) (UI design tokens) |
| Related issues / PRs | #581, #580 (research), [`2026-11-27-brand-teal-palette.md`](2026-11-27-brand-teal-palette.md) (its non-goal), #530, #531, #532, #533 |

## Context

On 2026-11-27 the maintainer chose Plane as the direction of Trybun's UI: clear, intuitive and full of conventions users know from other tools. The teal palette ([`2026-11-27-brand-teal-palette.md`](2026-11-27-brand-teal-palette.md)) changed the brand and action colours. Its non-goals left "neutrals and surface layers, type, radii, density, motion and statuses" to this specification.

The research note [`research/2026-11-28-design-system-foundations.md`](../research/2026-11-28-design-system-foundations.md) compares Plane's code with ten other design systems and with the accessibility evidence, and takes stock of `@trybun/ui` at `da23a6bb`. What it found in Trybun today:

- **No neutral scale.** Nine single values, each an sRGB mix of Ink `#141A2E` and White. Ink has chroma 0.040 at hue 270. That is 3–10 times the darkest neutrals of the other systems, and about 80° from Teal's hue 191.
- **No surface layers.** In light, `--background`, `--card` and `--popover` are the same white, and `--secondary`, `--muted` and `--accent` the same grey. Header, side navigation and page sit on one background, and there is no sidebar token.
- **No named text styles.** The page heading is copied 23 times and h3 has five styles (#533). Ticket identifiers use the system monospace stack, whose wide letter spacing showed as "CP - 3" on phones in the stage 1 screenshots of 2026-11-27 (not kept in the repository). Numbers are not tabular.
- **One radius for everything.** Controls and cards share 10 px, so a container and the controls inside it look the same.
- **Tailwind defaults** for shadows (black), the type scale, motion and spacing. There are 47 `/NN` opacity mixes and 22 `dark:` classes that the token tests do not see.

Two open decisions bear on this specification:

- **#531.** The maintainer decided on 2026-11-26 to remove the dark theme, which the application never shows. On 2026-11-28 they reversed it: a dark theme is a convention of the category (Plane, Linear, GitHub, Jira offer one) and stays, as an option beside the default light theme (question 15). #531 is closed. This specification defines the dark values; showing the theme in the application (the system setting and a choice in the account settings) gets its own specification.
- **#532.** It plans to write in `docs/brand/` that the default radius, type scale, shadows and spacing are kept on purpose. That plan predates the Plane direction of 2026-11-27. The answers replace those defaults (questions 4, 7, 13), so #532 drops that paragraph and keeps only its `SDLC.md` part.

Plane's design system (`@makeplane/propel`) is AGPL-3.0-only and Trybun is MIT. The values here are derived for Trybun; none is copied from Propel.

## Goals

- **One neutral scale** whose steps follow the 12-step roles of Radix. Every text role meets 4.5:1 and every identifying border 3:1 on every surface where it is used (WCAG 1.4.3, 1.4.11).
- **Surface layers** that separate the side navigation, the page, raised items and overlays, as in Plane and Atlassian.
- **Named text styles** for every role, used through `Heading` and `Text` components in Trybun's own code.
- **Radius, border, shadow, size and motion tokens by role**, so that equal things look equal everywhere (Rule 2, Rule 6).
- **Tokens only.** Every value lives in [`globals.css`](../../../packages/ui/src/styles/globals.css), and the lint and the story tests guard it.

## Non-goals

- **Layout and UX patterns:** app shell, view header, list, board, detail view, command palette, empty states, and the shared components of section 11 of the research note (including one status badge for the team and the portal). They get their own specification after this one.
- **Showing the dark theme in the application:** following the system setting, a System / Light / Dark choice in the account settings, `theme-color` and the mark in the header. It gets its own specification after this one; until then the dark theme is visible in Storybook only.
- **A user setting for density, and high-contrast themes.** Nothing needs them yet; they can come when a user group asks.
- **Keycloak sign-in theming.** It needs its own research and specification.
- **The brand colours and the mark** ([`2026-11-27-brand-teal-palette.md`](2026-11-27-brand-teal-palette.md)).
- **What stops moving under reduced motion.** That is #530. This specification moves durations and easings into tokens; whether their values change is question 13.

## Proposed change

The values below follow the maintainer's answers to the open questions.

### Neutral scale

Twelve steps in OKLCH at Trybun's own hue 196, between Teal (191) and Deep Teal (199), with chroma rising from 0.002 at step 1 to 0.016 at step 12. Tailwind's `mist` (hue 197–229) is the closest published grey; Radix pairs teal with `sage` (hue 165–175). The values are Trybun's own. Hex values are rounded from OKLCH.

| Step | Role (Radix convention) | Light | Dark | Semantic token (light / dark) |
|---|---|---|---|---|
| 1 | app background, subtle | `#FBFDFD` | `#0D1010` | – (the page is White) / `--sidebar`, `--sunken` |
| 2 | subtle background | `#F7FAFA` | `#131616` | `--sidebar`, `--sunken` / `--background` |
| 3 | UI element background | `#EFF3F3` | `#1B1F1F` | `--muted`, `--secondary` / `--card`, `--popover` |
| 4 | hovered element | `#E7ECEC` | `#212626` | `--accent` / `--muted`, `--secondary` |
| 5 | active or selected element | `#E0E6E6` | `#262C2C` | `--accent-active` (new) / `--accent` |
| 6 | subtle border | `#D8DFDF` | `#2D3434` | `--border` / `--accent-active` |
| 7 | border of interactive elements | `#CDD5D4` | `#383F3F` | – / `--border` |
| 8 | stronger border, hovered border | `#BBC4C3` | `#495252` | `--border-hover` (new) |
| 9 | identifying border | `#778181` | `#788382` | `--input` |
| 10 | hovered identifying border | `#717B7B` | `#848F8E` | `--input-hover` (new) |
| 11 | secondary text, icons, placeholder | `#566060` | `#AFB8B8` | `--muted-foreground` |
| 12 | primary text | `#152120` | `#E8EEEE` | `--foreground` |

The OKLCH values are L 0.993, 0.982, 0.960, 0.940, 0.920, 0.898, 0.866, 0.812, 0.595, 0.575, 0.480, 0.235 with C 0.002, 0.003, 0.004, 0.005, 0.006, 0.007, 0.008, 0.010, 0.012, 0.012, 0.013, 0.016. Dark: L 0.170, 0.198, 0.236, 0.262, 0.288, 0.318, 0.362, 0.432, 0.600, 0.640, 0.775, 0.945 with C 0.004, 0.005, 0.006, 0.007, 0.008, 0.009, 0.010, 0.012, 0.012, 0.012, 0.010, 0.006. Steps without a token stay primitives for components that need them. In dark, the sidebar, page and card rise one step each, and hover and pressed are steps 5 and 6, above every surface and control background, so no state shares the step of the surface it sits on. A popover opened from a card or a dialog has the same step 3; its border and shadow separate it.

Contrast (WCAG 2):

| Pair | On White (page, card) | On step 2 (sidebar) | On step 3 (control) | On step 4 (hover) | On step 5 (pressed) |
|---|---|---|---|---|---|
| Step 12 text | 16.53 | 15.75 | 14.79 | 13.86 | – |
| Step 11 text | 6.49 | 6.18 | 5.80 | 5.44 | 5.14 |
| Step 9 border | 4.01 | 3.82 | 3.58 | 3.36 | 3.17 |
| Teal `#035F5C` (action, links) | 7.51 | 7.16 | 6.72 | – | – |

Dark:

| Pair | On step 1 (sidebar) | On step 2 (page) | On step 3 (card, popover) | On step 4 (control) | On step 5 (hover) | On step 6 (pressed) |
|---|---|---|---|---|---|---|
| Step 12 text | 16.29 | 15.51 | 14.18 | 13.06 | 12.10 | 10.83 |
| Step 11 text | 9.44 | 8.99 | 8.22 | 7.57 | 7.01 | 6.28 |
| Step 9 border | 4.89 | 4.65 | 4.25 | 3.92 | 3.63 | 3.25 |
| Teal `#6EBFB9` (ring) / `#8CD4CE` (links) | 8.93 / 11.31 | 8.51 / 10.77 | 7.78 / 9.84 | 7.17 / 9.07 | 6.64 / 8.40 | 5.94 / 7.52 |

**Ink leaves the UI tokens.** Text becomes step 12. The backdrop of dialogs, `--overlay`, becomes step 12 at 40 % in light instead of Ink at 40 %, and stays black at 60 % in dark. In dark, the label on the light Teal button (`--primary-foreground`) and on the four status fills becomes dark step 1 `#0D1010` instead of Ink: 8.93:1 on `#6EBFB9`, 10.57:1 on the hover `#82CEC8`. Ink stays in the brand README only as history of the earlier palette.

### Surfaces

| Token | Light | Dark | Used by |
|---|---|---|---|
| `--background` | White | step 2 | the page |
| `--sidebar` (new) | step 2 | step 1 | the side navigation; one step away from the page, never brand-coloured |
| `--sunken` (new) | step 2 | step 1 | Kanban columns, table header, code blocks |
| `--card` | White + `--border` | step 3 + `--border` | cards and panels |
| `--popover` | White + `--border` + `--shadow-overlay` | step 3 + `--border` + `--shadow-overlay` | menus, popovers, selects, dialogs |
| `--muted`, `--secondary` | step 3 | step 4 | control backgrounds, neutral badges |
| `--accent` / `--accent-active` | step 4 / step 5 | step 5 / step 6 | hovered / pressed rows and menu items |

### Borders and shadows

- **Borders are 1 px.** There are no 0.5 px hairlines; anti-aliasing makes them fainter than their colour (WCAG 1.4.11).
- **Two kinds of border:**
  - an identifying border (fields, unchecked controls) uses `--input` and meets 3:1;
  - a decorative border (dividers, card and popover edges, badge edges) uses `--border` and is never the only cue (question 9).
- **Shadows are only for things that float or move:** popovers, menus, dialogs, toasts and a dragged Kanban card. Cards on the page get a border, not a shadow (NN/g, Atlassian).
- **Three shadow tokens** in place of Tailwind's black shadows: in light in the colour of step 12; in dark black at higher alpha, where depth comes mostly from the surface steps and the border:

| Token | Light | Dark |
|---|---|---|
| `--shadow-raised` | `0 1px 2px rgb(21 33 32 / 0.08), 0 4px 12px -2px rgb(21 33 32 / 0.12)` | `0 1px 2px rgb(0 0 0 / 0.3), 0 4px 12px -2px rgb(0 0 0 / 0.4)` |
| `--shadow-overlay` | `0 1px 2px rgb(21 33 32 / 0.06), 0 8px 24px -4px rgb(21 33 32 / 0.14)` | `0 1px 2px rgb(0 0 0 / 0.3), 0 8px 24px -4px rgb(0 0 0 / 0.5)` |
| `--shadow-modal` | `0 2px 4px rgb(21 33 32 / 0.06), 0 16px 40px -8px rgb(21 33 32 / 0.20)` | `0 2px 4px rgb(0 0 0 / 0.3), 0 16px 40px -8px rgb(0 0 0 / 0.6)` |

### Typography

- **Typeface:** Manrope stays for the UI (question 2).
  - Ticket identifiers and project keys use the UI font with tabular figures.
  - Monospace is kept for code. It uses the stack `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`, as the e-mails do today.
- **Sizes:**
  - 14 px for UI text in the team view;
  - 16 px for reading text: ticket descriptions, help pages and the content of the customer portal, comments there included;
  - comments in the team view are UI text at 14 px, as in GitHub, Atlassian and Plane (maintainer, 2026-11-29);
  - 12 px as the floor, for short metadata only.
- **Form fields stay outside the named styles.** They keep the rule of §2.9 and §18.6: 16 px on touch, 14 px when compact.
- **Named styles**, as `type-*` utilities in `globals.css` (question 8 explains the prefix):

| Utility | Size / line height | Weight | Use |
|---|---|---|---|
| `type-title-page` | 24 / 32 | 700, letter spacing −0.01em | the page heading (h1) |
| `type-title-section` | 18 / 28 | 600 | section headings (h2) |
| `type-title-group` | 16 / 24 | 600 | sub-sections and dialog titles (h3) |
| `type-body-reading` | 16 / 24 | 400 | descriptions, help, portal content (its comments too) |
| `type-body-reading-strong` | 16 / 24 | 500 | the title of a row of reading text (a portal list, a help topic) |
| `type-body` | 14 / 20 | 400 | UI text |
| `type-body-prose` | 14 / 21 | 400 | UI text as prose of several lines: comments in the team view |
| `type-body-strong` | 14 / 20 | 500 | labels, emphasised UI text, table headers |
| `type-caption` | 12 / 16 | 500 | short metadata |

- **`Heading` and `Text`** in `@trybun/ui` apply these utilities (`Heading` takes the level and the style separately).
  - Every heading and text element in `apps/web` and in Trybun's own components uses them.
  - The registry components of shadcn keep their Tailwind sizes; `text-sm` and `text-xs` already equal `type-body` and the size of `type-caption`.
  - This takes over the scope of #533, whose heading styles become `type-title-*`. Unifying the five h3 styles changes some sizes, which #533 had left out.
- **Reading text** is at most 65 characters wide (`max-w-prose`), with a line height of 1.5 and no justified text. The 768 px width of §2.9 stays for forms and the detail of a record.
- **Rendered Markdown** (`Markdown` of `@trybun/ui`) takes the size of the place where it is read: `reading` (16 / 24) for a description, a help page and the portal, `compact` (14 / 21) for a comment in the team view.
  - Prose keeps the line height of 1.5 at both sizes, as in GitHub and Plane: the compact size is `type-body-prose`; 14 / 20 of `type-body` is for UI text of one or two lines.
  - Headings scale with the text: `h1` and `h2` are 18 / 28 in reading text and 16 / 24 in compact text; `h3`–`h6` are 16 / 24 and 14 / 21; all at weight 600.
  - Code and tables are 0.875 em of the text around them (14 px and 12.25 px), through the utilities `prose-small` and `prose-same`. The steps do not multiply: code in a table or in a code block has the size of what holds it. A footnote reference is 12 px. Nothing is below the 12 px floor.
  - A heading that opens the text, a quote or a list item has no space above it.
  - The preview of the editor has the size of the text in the view the writer is in (`previewSize`): a comment written in the team view previews as UI text, although the portal shows it as reading text.
- **Weights:** regular 400 (question 3).

### Radii

| Token (utility) | Value | Used by |
|---|---|---|
| `--radius-inner` (`rounded-inner`) | 4 px | checkboxes, tags, items inside menus and selects |
| `--radius-control` (`rounded-control`) | 6 px | buttons, inputs, selects, side-navigation items |
| `--radius-container` (`rounded-container`) | 8 px | cards, menus, popovers, tables, toasts, Kanban cards |
| `--radius-dialog` (`rounded-dialog`) | 12 px | dialogs, drawers, Kanban columns |
| `rounded-full` | – | avatars, status pills |

- **The rules:**
  - a container is never less rounded than what it holds;
  - an item that sits inside a container at a small padding takes the container's radius minus the padding (menu 8 − padding 4 = item 4).
- **The `--radius` multiplier and the derived `--radius-sm` … `--radius-4xl` are removed.** The components that use them move to the role tokens: Toast to `rounded-container`, Badge to `rounded-full`.

### Density and sizing

The binary model of §2.9 and §18.6 stays: compact only on `xl` with a fine pointer, 44 px otherwise – below `xl`, with a coarse pointer, and with no pointer the browser reports. The compact sizes become tokens in Tailwind's `--spacing-*` namespace, so that `h-control`, `min-h-control` and `size-control` exist (question 10). Each token references a variable of `:root` that one media rule switches – `@theme inline { --spacing-control: var(--control-height) }`, as for the colours – because a literal value under `@theme inline` cannot switch. The namespace also creates every padding, margin, gap and inset utility of a token (`p-control`, `gap-row` …): `pr-control` and `w-control` (one control wide) are used, and the lint rules of step 7 cover the others. The narrower namespaces `--height-*` and `--size-*` exist in Tailwind's source but not in its documentation.

| Token | Touch | Compact | Today (compact) |
|---|---|---|---|
| `--spacing-control` (button, input, select, icon button) | 44 | 32 | 32 |
| `--spacing-control-sm` | 44 | 28 | 28 (Button `sm` and `icon-sm`, Select `sm`) |
| `--spacing-menu-item` | 44 | 32 | 28 (mention options 44) |
| `--spacing-nav-item` (side navigation) | 44 | 32 | 36 |
| `--spacing-row` (table row) | 44 | 40 | 40 since step 5d-2 (`h-row` on the rows of `TableBody`, a minimum); before it 37–39 for one line (accounts, ticket list), and since step 5d-1 the rows of the ticket list are one line from 1440 px on with the demo data (before: about 57, the labels wrapped at every space, #295) |
| `--spacing-target` (minimum of a link or label as high as its text) | 44 | none (0) | none |

- **Spacing** stays on Tailwind's 4 px grid.
- **The side navigation** stays 240 px wide expanded and 64 px collapsed.

### Icons

- **Lucide stays, with its default stroke** (question 11). The stroke of 2 on a 24 px grid draws about 1.33 px at 16 px, between Plane's 1.25 and Atlassian's 1.5.
- **Five size tokens by role** in the `--spacing-*` namespace, the same on every device: `--spacing-icon-badge` 12 px (a glyph inside a badge), `--spacing-icon-compact` 14 px (the check mark of a checkbox, the glyphs of small controls such as Button `sm`), `--spacing-icon` 16 px (the default: inline, in controls, menus and fields), `--spacing-icon-nav` 20 px (the side navigation, icons beside reading-size text, and the glyph of a 44 px tile such as an attachment's type) and `--spacing-icon-bar` 24 px (app bars: the header actions, balanced with the 32 px avatar, and the mobile bottom navigation). The lint rejects `size-3` … `size-6`.
- The spec first had only `icon` and `icon-nav`. The inventory at implementation (2026-12-07, #581) found 12, 14 and 24 px icons too, each matching practice: 12 px glyphs in badges (shadcn, Atlassian, Fluent, GitLab), 14 px in the small controls of shadcn's nova style, the base of `@trybun/ui`, and 24 px in a mobile navigation bar (Material 3). The maintainer chose tokens for all five, named by role.

### Brand colour use

No change from what the teal specification approved:

- **Teal marks:** checked controls, the active tab underline, the combobox check, checked field labels and the selected table row, which also shows its checked checkbox (its question 6); and the focus ring and links (its question 4).
- **The current side-navigation item stays neutral,** as in today's code and in Plane: the `--accent` background, `type-body-strong` and step 12 text.

### Status colours

Each status gets four tokens: fill, subtle fill, text and border. They replace the ad-hoc `/NN` mixes. The fill keeps today's value.

| Status | Fill (White text) | Subtle | Text | Border (decorative) |
|---|---|---|---|---|
| success | `#008236` (4.95) | `#E6FAE9` | `#03642B` (6.71 on subtle) | `#94CF9F` |
| warning | `#BB4D00` (5.03) | `#FEF0E9` | `#833B01` (7.28) | `#EEAD89` |
| danger | `#C10007` (6.42) | `#FEF0EE` | `#8C2D28` (7.50) | `#F2A89E` |
| info | `#2563EB` (5.17) | `#EEF4FF` | `#284E99` (7.20) | `#9EBEF8` |

Dark (the fill keeps today's dark value; its label is dark step 1):

| Status | Fill (step 1 text) | Subtle | Text | Border (decorative) |
|---|---|---|---|---|
| success | `#05DF72` (10.74) | `#17321E` | `#8FE1A1` (8.90 on subtle, 11.66 on the page) | `#346C42` |
| warning | `#FFB900` (11.10) | `#3A270B` | `#F8BF6C` (8.58, 10.97) | `#7B5518` |
| danger | `#FF6467` (6.62) | `#412120` | `#FEB5B1` (8.51, 10.80) | `#894746` |
| info | `#60A5FA` (7.52) | `#1A2C44` | `#A8CEFF` (8.70, 11.21) | `#395F8F` |

The dark status borders are decorative too (2.09–2.23:1 on their subtle fill, 2.65–2.92:1 on the page).

Hover of a status fill (`--{status}-hover`, added in step 1b): light `#A20306`, `#036E2D`, `#A04102`, `#124FD6` (6.42–8.23:1 with White); dark `#FF8B88`, `#3AF385`, `#FFD386`, `#82B9FE` (8.46–13.57:1 with step 1).

The borders are decorative (1.6–1.9:1 in light): a status always has text or an icon (§13.4). How the nine internal and five public statuses map to these colours, and the shared badge, belong to the layout specification.

### Motion

Today's values, from `packages/ui/src/components/*`: popups, menus and dialogs 100 ms (7 uses), the drawer's swipe handle 200, a toast's content 250, the drawer's content 300, the drawer 450 ms (2), the drawer's swipe `calc(var(--drawer-swipe-strength) * 400ms)` (2), and three arbitrary cubic-béziers: `0.22,1,0.36,1` (toast twice, drawer once), `0.32,0.72,0,1` (drawer), `0.45,1.005,0,1.005` (drawer content). Hover and state changes of controls (`transition-*` without a duration: button, badge, input, textarea, select, combobox, checkbox, switch, table) take Tailwind's default 150 ms and curve `cubic-bezier(0.4, 0, 0.2, 1)`, and the tooltip's animation tw-animate-css's fallback of 150 ms. The toast stack writes `transform 500ms` with the first curve, `opacity 500ms` and `height 150ms` in an arbitrary property (the values of Base UI's demo). They become tokens in Tailwind's namespaces (`--transition-duration-*`, `--ease-*`), named by what they are, so that Tailwind's own `ease-out` and `ease-in` keep their meaning:

| Token | Value with today's timing (question 13 a) | Value unified (question 13 b) |
|---|---|---|
| `--transition-duration-fast` | 100 ms (popups, menus, dialogs) | 100 ms (hover, toggles) |
| `--transition-duration-default` | 150 ms (hover and state changes, tooltips; Tailwind's `--default-transition-duration` points at it) | – |
| `--transition-duration-base` | 200 ms | 200 ms (popups, menus) |
| `--transition-duration-toast` | 250 ms | 300 ms (as slow) |
| `--transition-duration-slow` | 300 ms | 300 ms (dialogs, drawers, toasts) |
| `--transition-duration-drawer` | 450 ms | – (300 ms) |
| `--transition-duration-swipe` | 400 ms (base of the drawer's swipe `calc`) | 300 ms |
| `--transition-duration-stack` | 500 ms (the toast stack) | – |
| `--ease-default`, `--ease-emphasized`, `--ease-sheet`, `--ease-spring` | Tailwind's default curve (`--default-transition-timing-function` points at it) and today's three curves (`0.22,1,0.36,1`, `0.32,0.72,0,1`, `0.45,1.005,0,1.005`) | `--ease-enter` `cubic-bezier(0.2, 0, 0, 1)` and `--ease-exit` `cubic-bezier(0.4, 0, 1, 1)` |

Option (b) changes popups from 100 to 200 ms, the drawer from 450 to 300 ms and the toast from 250 to 300 ms. Changed timing touches the animation flakiness of the story tests (#555). #530 can land before or after either option, and neither changes what reduced motion stops. The rows `default` and `stack` were added at implementation (2026-12-07), when the inventory above was found incomplete; the maintainer chose to name both, as every design system checked names its hover duration (#581).

### Token structure and lint

- **Primitives:** `--neutral-1` … `--neutral-12` and the existing `--brand-1` … `--brand-12`.
- **Semantic roles:** the shadcn names plus the new ones above (`--sidebar`, `--sunken`, `--accent-active`, `--border-hover`, `--input-hover`, the status quartets, shadows, radii, sizes, durations and `type-*` styles). The status quartets keep the existing names: `--destructive` with `--destructive-subtle`, `--destructive-text` and `--destructive-border`, and the same for success, warning and info; "danger" in the table means `--destructive`.
- **No component tier, and CSS only** (question 14).
- **New lint rules** in `@trybun/eslint-config` reject, in Trybun's own code (`apps/web` and Trybun's own components):
  - Tailwind size, radius, shadow and duration classes where a token exists;
  - `/NN` colour mixes;
  - `dark:` classes, with no exceptions: dark mode works through the tokens alone (§2.6).

## Changes to the system specification

| Section | Change |
|---|---|
| [§2.6](../../../docs/spec/02-agent-rules.md) | the token families above and the lint rules |
| [§2.9](../../../docs/spec/02-agent-rules.md) | reading text at 16 px and at most 65 characters; the compact sizes as tokens |
| [§13.4](../../../docs/spec/13-non-functional.md) | every text role ≥ 4.5:1 and every identifying border ≥ 3:1 on every surface, checked by the story tests |
| [§18.6](../../../docs/spec/18-code-patterns.md) | compact sizes through the size tokens; text through `Heading` and `Text`; registry components keep their Tailwind sizes; role radii in the adapted components |
| [`docs/brand/README.md`](../../../docs/brand/README.md) – UI design tokens and Rules | the neutral scale, surfaces, text styles, radii, shadows, sizes and durations replace "Tailwind defaults"; Ink leaves the UI table |
| [`.ai/memory/shadcn.md`](../../memory/shadcn.md) | "The theme keeps Tailwind's type scale" becomes the `type-*` mechanism of question 8 |

New or changed glossary terms: none.

## Open questions

Every question has an answer. Questions 1–14 name the options and the recommendation, with its reason; question 15 records the maintainer's own decision.

1. **Neutral scale.**
   - **Options:**
     - (a) tinted toward Teal's hue (above);
     - (b) near-achromatic cool grey, like Plane;
     - (c) pure grey, like Fluent, Carbon and Polaris;
     - (d) keep the Ink mixes.
   - **Recommendation: (a).** It continues the brand without a colour cast. Ink's chroma is 3–10 times that of other systems, and its hue is 80° from Teal. Atlassian and Linear removed a blue tint from their neutrals.
   - **Answer:** (a), the neutral scale tinted toward Teal's hue (maintainer, 2026-11-28, on the recommendation).
2. **Typeface.**
   - **Options:**
     - (a) keep Manrope: one family with the wordmark, no change to the font load measured by #509, a geometric character less common than Inter, no alternates for I, l and 1;
     - (b) move to Inter, as in Plane: optical sizes and those alternates, but a second family next to the wordmark and a font change measured against #509.
   - **Recommendation: (a)**, with identifiers in tabular figures. The x-heights are almost equal (0.540 and 0.546). The alternates matter mostly for identifiers, which tabular figures in context cover. The preview shows both; the answer records what the maintainer saw.
   - **Answer:** (a), Manrope, with identifiers in tabular figures (maintainer, 2026-11-28, on the recommendation).
3. **Regular weight.**
   - **Options:** 400, or 450 as Plane uses for Inter, because Inter "reads slightly light at 400".
   - **Recommendation: 400**, to confirm on the preview. Plane's reason concerns Inter; whether Manrope needs it is a visual judgement (own reasoning).
   - **Answer:** 400 (maintainer, 2026-11-28, on the recommendation).
4. **UI text size.**
   - **Options:**
     - (a) 14 px, with 12 px for metadata;
     - (b) 13 px for dense rows, as in Plane's code, Polaris desktop and macOS.
   - **Recommendation: (a).** 14 px is the base of Primer, Atlassian, Material, Fluent and Carbon's productive set, and no study shows 13 px helps. The visual-angle calculation of the research note does not separate them: on desktop both 13 and 14 px sit below the 12′ critical print size of Legge and Bigelow.
   - **Answer:** (a), 14 px with 12 px for metadata and 16 px for reading text (maintainer, 2026-11-28, on the recommendation).
5. **Surfaces.**
   - **Options:**
     - (a) a white page with a step-2 side navigation and sunken areas (Linear, shadcn, Atlassian);
     - (b) Plane's grey canvas with white surfaces on it.
   - **Recommendation: (a).** It changes the page least and keeps a white reading surface for descriptions and comments.
   - **Answer:** (a), a white page with a step-2 side navigation and sunken areas (maintainer, 2026-11-28, on the recommendation).
6. **Selection.**
   - **Options:**
     - (a) as approved in the teal specification, with the side navigation neutral as today;
     - (b) tabs and rows neutral too, as in Plane's code.
   - **Recommendation: (a).** It is the maintainer's answer of 2026-11-27, and rows already have a second cue.
   - **Answer:** (a), as approved in the teal specification, with the side navigation neutral (maintainer, 2026-11-28, on the recommendation).
7. **Radius values.**
   - **Options:**
     - (a) by role, 4 / 6 / 8 / 12;
     - (b) keep 10 px for controls and containers (the shadcn default kept on purpose, as #532 planned).
   - **Recommendation: (a).** Plane and Atlassian put controls at 6 and containers at 8–12; Primer's default is 6, with 12 for large containers. A container then reads as holding its controls.
   - **Answer:** (a), by role, 4 / 6 / 8 / 12 (maintainer, 2026-11-28, on the recommendation).
8. **How text styles and radii reach the components.**
   - **Options:**
     - (a) new role names: `type-*` utilities and `rounded-inner`/`-control`/`-container`/`-dialog`, with a `cn` configured through `cn/config` that knows them as size and radius groups, used only by Trybun's own components. `cn` alone keeps unknown names but no longer merges them: `cn('rounded-control', 'rounded-none')` keeps both, so a caller's `className` would stop winning (§18.6). The registry components keep Tailwind's classes and the plain `cn`, so they need no edits; `shadcn diff` grows only where an adapted registry component moves to a role name, listed in `.ai/memory/shadcn.md`;
     - (b) retune the values of Tailwind's existing names (`text-sm`, `rounded-lg` …), with no component edits but no role names, so the roles stay approximate;
     - (c) custom `text-*` names with a `createCn` instance, which means changing the `cn` import in every registry component.
   - **Recommendation: (a).** It gives role names that lint can enforce, keeps merging correct in Trybun's components, and leaves the registry imports untouched.
   - **Answer:** (a), role names with a `cn` configured through `cn/config` in Trybun's own components (maintainer, 2026-11-28, on the recommendation).
   - **Clarification (step 2, maintainer, 2026-11-28):** removing Tailwind's radius scale leaves no registry component on its old classes, because every one of them used `rounded-sm` … `rounded-4xl`. So every component of `@trybun/ui` and of the web application moves to the role radii and imports the configured `cn` from `@trybun/ui/lib/utils`, where `components.json` points the CLI; a lint rule rejects `import { cn } from 'cn'`. "The registry imports untouched" above no longer holds.
9. **Border strength.**
   - **Options:**
     - (a) two kinds, an identifying border at ≥ 3:1 (`--input`) and a decorative border (`--border`, 1.35:1) that is never the only cue;
     - (b) every border at ≥ 3:1, heavier but self-sufficient;
     - (c) decorative borders everywhere, as in Plane (1.19–1.30:1), criticised in makeplane/plane#9095.
   - **Recommendation: (a).** It is today's model, it meets WCAG 1.4.11, and it keeps cards and dividers calm. High-contrast themes stay out of scope.
   - **Answer:** (a), an identifying border at ≥ 3:1 and a decorative border that is never the only cue (maintainer, 2026-11-28, on the recommendation).
10. **Compact sizes.**
    - **Options:** the anchor for controls at 32 px (above; today, Primer, Atlassian, shadcn) or 28 px (Plane); menu items 32 (from 28); side-navigation items 32 (from 36); rows 40 (from about 36), 36 or 44 (Plane).
    - **Recommendation:** as in the table. 32 px matches most systems and today. Menu and navigation items at 32 match each other and Plane. Rows at 40 are the default of Carbon's guidance (its React code still defaults to 48), of Spectrum and Zendesk Garden and of the standard grid of Windows, and the closest to Plane that still keeps more rows on screen than 44.
    - **Answer:** as in the table: controls 32 (small 28), menu and side-navigation items 32, rows 40 (maintainer, 2026-11-28, on the recommendation).
11. **Icon stroke.**
    - **Options:**
      - (a) Lucide's default (about 1.33 px at 16 px);
      - (b) a set stroke of 1.5;
      - (c) another icon set.
    - **Recommendation: (a).** It sits between Plane and Atlassian and needs no override on every icon.
    - **Answer:** (a), Lucide's default stroke (maintainer, 2026-11-28, on the recommendation).
12. **Status colours.**
    - **Options:**
      - (a) the four tokens per status above;
      - (b) solid fills only, as today.
    - **Recommendation: (a).** It removes the `/NN` mixes, and the subtle variants are what lists and notes need.
    - **Answer:** (a), four tokens per status (maintainer, 2026-11-28, on the recommendation).
13. **Motion tokens.**
    - **Options:**
      - (a) tokens with today's timing (the table above);
      - (b) tokens with unified timing: 100 / 200 / 300 ms and two curves;
      - (c) no tokens, durations written per component.
    - **Recommendation: (a).** It removes the arbitrary values without changing how anything moves, so the story tests keep their timing (#555). The drawer's 450 ms is above NN/g's 400 ms for large moves; changing it can follow as a measured change. #530 left tokens out of its own scope; it did not reject them.
    - **Answer:** (a), tokens with today's timing (maintainer, 2026-11-28, on the recommendation).
14. **Token tiers and format.**
    - **Options:**
      - (a) primitives and semantic roles in CSS, with no component tier and no DTCG JSON;
      - (b) add a component tier (Primer, Material);
      - (c) keep a DTCG JSON source and generate the CSS.
    - **Recommendation: (a).** shadcn and Atlassian have no component tier, and no tool needs JSON yet.
    - **Answer:** (a), primitives and semantic roles in CSS, no component tier, no DTCG JSON (maintainer, 2026-11-28, on the recommendation).
15. **Dark theme.**
    - **Options:**
      - (a) remove it, as decided on 2026-11-26 (#531);
      - (b) keep it as an option beside the default light theme.
    - **Answer:** (b), keep it (maintainer, 2026-11-28: "a must-have of the industry today"). An earlier reply of the same day accepted (a) by oversight and was corrected. NN/g finds light text easier to read for most people, so light stays the default and dark is an option. #531 is closed; showing the theme in the application gets its own specification.

## Acceptance criteria

- [x] `globals.css` defines the neutral scale, surfaces, status quartets, shadows, role radii, sizes, durations and `type-*` styles of the answers, in light and dark. The `--radius` multiplier and the Ink-based UI values are gone.
- [x] The story test `Foundations/Colour tokens` checks, in both themes:
  - every text role on every surface where it is used (≥ 4.5:1);
  - `--input` on every surface where it is used (≥ 3:1);
  - every status text on its subtle fill, and the status label on every status fill (White in light, step 1 in dark) (≥ 4.5:1);
  - the Teal pairs of the teal specification.
- [x] In Trybun's own code the lint rejects `/NN` colour mixes, `dark:` classes, and Tailwind size, radius, shadow and duration classes where a token exists.
- [x] Every heading and text element in `apps/web` and in Trybun's own components uses `Heading` or `Text`; the registry components keep their Tailwind sizes. #533 is closed by this work.
- [x] Ticket identifiers and project keys use the UI font with tabular figures.
- [x] `docs/brand/README.md` lists the new tokens and no longer says that type, radii and shadows are Tailwind defaults; `.ai/memory/shadcn.md` describes the `type-*` and role-radius mechanism and the classes it adds to `shadcn diff`.
- [x] Works on phone, tablet and desktop (Rule 9): light theme in manual QA, dark theme in Storybook until the application shows it.
- [x] User documentation and product tour updated where they show the changed screens (Rules 3, 4).

The evidence for each criterion is on #581: the verification of 2026-12-07 (https://github.com/trybun/trybun/issues/581#issuecomment-7496512280, gaps of criteria 4 and 6 fixed by #707) and the maintainer's manual QA of the light theme on phone, tablet and desktop, 11/11 passed on `c4d4806e` (https://github.com/trybun/trybun/issues/581#issuecomment-7498103967).

## Changelog

- 2026-11-28 – Created from the research note of #580, with recommendations for the maintainer's answers.
- 2026-11-28 – Revised after review:
  - the Ink inventory is complete;
  - the dark theme was removed (question 15), later reversed;
  - the borders, compact sizes, icons and token tiers became questions;
  - the mechanism for text styles and radii against `cn` and `shadcn diff` is a question;
  - status, shadow and easing values are added;
  - the shared status badge moved to the layout specification;
  - #532 and #533 are related;
  - the arguments of questions 4 and 7 are corrected.
- 2026-11-28 – Second review: the `cn` merge gap in question 8, today's motion timing as option (a) of question 13, the `--spacing-*` and `--transition-duration-*` namespaces, step 9 darkened to 3.17:1 on the pressed surface, #532 conditional, status names on `--destructive`.
- 2026-11-28 – The maintainer keeps the dark theme (question 15 answered (b), correcting an earlier oversight); dark values, contrasts, statuses and shadows added; #531 closed.
- 2026-11-28 – Questions 1–14 answered by the maintainer on the recommendations; approved.
- 2026-11-28 – Third review: the status-label criterion per theme, the dark surface sentence, the easing names and the swipe duration, #532 stated as decided, question 15 described, dark status border contrasts.
- 2026-11-28 – Implementation, step 1 of 7: neutral scale, surfaces, status quartets and shadows in `globals.css`, with the contrast story test in both themes.
- 2026-11-28 – Implementation, step 1b: every `/NN` colour mix and `dark:` class replaced by tokens; the maintainer added `--{status}-hover` (darker in light, lighter in dark) for hovered status fills, as `--primary-hover` does for Teal.
- 2026-11-28 – Step 1b review: a checked choice card has a Teal border at rest, so its focus uses the 2 px ring after a 2 px gap; §13.4 says so (maintainer, 2026-11-28).
- 2026-11-28 – Implementation, step 2: role radii replace the `--radius` multiplier and Tailwind's radius scale; `cn` of `@trybun/ui/lib/utils` is configured with the role radii and shadows, and every component imports it (clarification of question 8).
- 2026-11-28 – Implementation, step 3: `type-*` utilities, `Heading`, `Text` and `Identifier` in `@trybun/ui`, `--font-mono`, and `cn` merging `type-*`; ticket identifiers and project keys move from monospace to `Identifier` (tabular figures, `translate="no"`). `Text` takes `render` for another element, as Base UI components do.
- 2026-11-29 – Implementation, step 4 (headings, #533): every `h1`–`h4` of `apps/web` is `Heading`; the titles of Dialog, Drawer and TourTip use `type-title-group`, those of Alert and Popover `type-body-strong`; the Danger zone action and the identifier line of a ticket are shared components. Text other than headings follows in step 4c, after the shared page header and notice of step 4b.
- 2026-11-29 – Implementation, step 4b: `PageHeader` and `Notice` in `features/app-shell` replace the copied page headers (heading, badge, description, actions) and notices (heading, explanation, action), found by the review of step 4 (Rule 6); a help page keeps its description as reading text.
- 2026-11-29 – Implementation, step 4c: `Section`, `EmptyText`, `BackLink`, `TextLink` and `Timestamp` in `features/app-shell`, and `FieldError` for the error of a form, replace the copied regions with a description, empty-list texts, back links, text links, dates and form errors (Rule 6); a link inside a sentence is always underlined (WCAG 1.4.1). The research for this step found comments in the team view at 14 px or smaller in GitHub, Atlassian and Plane, so they are UI text there (maintainer, 2026-11-29). How form errors are announced is #591. List rows follow in step 4d, the rest of the text in step 4e.
- 2026-11-29 – Implementation, step 4d: `RowList` and `ListRow` in `features/app-shell` replace the copied record cards of ten lists (Rule 6); the title of a row is UI text at 14 px in the team view and reading text at 16 px in the portal (maintainer, 2026-11-29).
- 2026-11-29 – Implementation, step 4e-1 (text by role): the remaining text of `apps/web` uses `Text` or a `type-*` class, and text without a size class gets its role – the events of the team's timeline and the title of a ticket card on phones become UI text at 14 px. `StatusText`, `TimelineEvent` and `EditedMark` replace copied status lines, timeline events and "edited" marks (Rule 6). Domains of an organization leave monospace, which is for code only. Muted text stays a colour class beside the text style, as in shadcn and Plane; the layout of a timeline event (muted text, strong actor, time on the same line, as in GitHub and Plane) is left to the layout specification (maintainer, 2026-11-29). `Markdown` follows in step 4e-2; description lists and tables in step 4e-3.
- 2026-11-29 – Implementation, step 4e-2 (Markdown): `Markdown` has the sizes `reading` (16/24, was 16/26) and `compact` (14/21) for comments in the team view; headings scale with the text and `h1`, `h5` and `h6` get a style; code and tables are 0.875 em; the preview of `MarkdownEditor` takes `previewSize` (it was 14 px everywhere, inherited from the tabs). A heading that opens the text has no space above it. The eighth text style `type-body-reading-strong` (16/24, 500) replaces `type-body-reading` with `font-medium` in the title of a reading row (maintainer, 2026-11-29).
- 2026-11-29 – Step 4e-2 review: the sizes inside Markdown are the named utilities `prose-small` and `prose-same` instead of arbitrary values (§2.6), and they no longer multiply, so code in a table and a footnote reference stay at or above 12 px; compact prose is the ninth text style `type-body-prose` (14/21); `h3`–`h6` share one space above; the empty preview of the editor has the size of the preview.
- 2026-11-29 – Implementation, step 4e-3 (description lists and tables): `DescriptionList` in `@trybun/ui` replaces the three copied `dl` (Rule 6) – the term is muted and the value has the colour of text at one size, as in Plane and Radix; the values of the About page and of an invitation lose their medium weight. The table of accounts uses `Table` of `@trybun/ui` with the new `TableRowHeader`, so both tables of the application look the same. Table headers stay as `Table` has them, 14 px at weight 500 on the sunken surface (the family of Carbon and of shadcn's current `TableHead`), so the typography table names `type-body-strong` for them instead of `type-caption`; headers at 12 px in the muted colour, as in Plane, are a question for the layout specification, with the widths of the ticket table (maintainer: by the recommendation, 2026-11-29). Every text of `apps/web` now has its role; the lint rules follow in step 7.
- 2026-11-29 – Step 4e-3 review: `DescriptionList` lays out by its own width (a container query: the terms in one column from 20 rem, above their values in a narrower list) instead of by the width of the window, so the About page, an invitation and the field panel of a ticket behave alike; the ticket table has a name and the identifier as the header of its row, `TableHead` sets `scope="col"` itself and `TableCaption` can be visually hidden; a long name or address in the table of accounts wraps instead of being cut, so the table does not scroll sideways at the tablet width.
- 2026-11-29 – After step 4e: `Section`, `PageHeader`, `Notice`, `EmptyText` and `StatusText` move from `features/app-shell` to `@trybun/ui` with stories in the component catalogue (Rule 6; maintainer: by the recommendation, 2026-11-29), and §18.6 says where a shared part lives; the remaining generic parts of `apps/web` follow with #614.
- 2026-11-29 – #614, first part: `Timestamp`, `ConfirmDialog` and `DangerAction` move to `@trybun/ui` with stories; `Notice` takes `render` instead of `as`, as the other parts of the library, and `Section` and `Notice` both call the id of their heading `headingId` and set `aria-labelledby` themselves. The link parts (`ListRow`, `TextLink`, `BackLink`) follow with a `render` prop and a wrapper of the application that binds the link of Next.js (maintainer, 2026-11-29).
- 2026-11-29 – #614, second part: `TextLink`, `BackLink` and `RowList`/`ListRow` move to `@trybun/ui` with stories and take the link of a router through `render`; wrappers of the same names in `features/app-shell` bind `next/link`, so no call site changes, and a lint rule keeps the application from importing the library parts directly. The size of a row reaches its parts through `data-size` instead of a context, so a row works in a Server Component. The markup of a row that is a link (an anchor around the card, or a link on the title stretched over the row) is left for its own decision after a screen-reader test.
- 2026-11-30 – #607 (the end of a paged list): `LoadMore` in `@trybun/ui` and `QueryLoadMore` in `features/app-shell` replace fifteen hand-written **Show more** buttons with their alerts (Rule 6). The button is `aria-disabled` while its page is read; then the focus goes to the first new record, which the list marks itself (`loadMoreItem`), and nothing is announced – a status speaks only where the focus does not land on a new record. This replaces "status and focus together" of the first proposal after the fresh-context review of #619: no source establishes either, and the two at once are the worst documented (maintainer, 2026-11-30; to be confirmed with a screen reader, also against "focus, then status"). The button is called **Show more** everywhere, says "Loading…" everywhere and is as wide as the list on phones also in the ticket list. After the second review of #619: the status also says "Loading…" during the read; a read that showed nothing new while a page is still to come says so ("Nothing new was loaded. Try again.") instead of "0 more items loaded"; a list whose query changes gives the button a `key`; a list of several queries passes `hasFailed`; a text keeps `tabindex="-1"` only while it has the focus; the edit history keeps room for the focus indicator. After the third review: a cancelled read is decided when the read that cancelled it has ended; the button stays while it has the focus, also when a read in the background ends the list; it is dimmed to 65 %, so its text keeps 4.5:1 (maintainer, 2026-11-30). After the fourth review: a press whose read has not started no longer keeps the button when the list ends; the list of two queries takes the error of the query it read last for the failure. After the fifth review this became one rule of `LoadMore` and no place decides it: a page that brought records is treated as any other, and beside an error that is shown the status says nothing about a read that brought nothing new. After the sixth review: a read that waits for the network stays the read of the press (the button reads on, the status says that loading resumes with the connection); the list of two queries shows the error of each query in a place of its own. After the seventh review: that list is back to one alert, which stays during a page of the other query; the alert of an earlier failure stays away while a retry waits for the network; a page that has come is never held back by a wait. After the eighth and last full review: that list shows the error of the query the button reads first, as an alert of its own.
- 2026-11-30 – #610, first part (forced colours): every focus indicator that is a ring leaves an outline for forced colours, set only on focus (`focus-visible:outline-hidden`); the highlighted item of a menu, a select, a combobox and the mention suggestions shows the same outline instead of one at rest on every item; the outline has the colour of the system for the selection. New utility `focus-unmarked` for an element without an outline of its own; lint rejects `outline-none` and a bare `outline-hidden`. The story tests run a third time in forced colours and check every story: no outline at rest, an outline that is not cut off on the highlighted item and on every stop of the Tab key (§13.4, §18.6). `Badge` as a link and the skip link no longer show the outline of the browser beside their ring. Left for the second part: the marks of a checked radio button, of a switch and of the current tab.
- 2026-12-01 – #610, second part (marks of states in forced colours): the dot of a checked radio button is drawn by a border; the thumb of a switch has a transparent border and the track of a switch that is on is filled with `Highlight` there; in forced colours only the current tab has the line, 4 px thick – the transparent border that keeps the place of the line on the other tabs has no width there, and padding keeps the place. Outside forced colours the tabs do not change; the dot of a radio button and the thumb of a switch differ from before only in the smoothing of their edges. The stories of the states assert the computed styles in every run (§13.4, §18.6).
- 2026-12-02 – Implementation, step 5a (size tokens, no visible change): `--spacing-control`, `--spacing-control-sm` and `--spacing-target` in `globals.css`, switched by one `@media (width >= 80rem) and (pointer: fine)` rule; buttons, fields, select triggers, tabs and the sort button of a table take `h-control` / `h-control-sm` / `size-control`, the text-like targets `min-h-target`; the Button sizes `xs`, `icon-xs` and `icon-lg`, used nowhere, are removed. `--spacing-target` is an addition: eight links and labels are 44 px on touch and as high as their text on desktop. The condition `xl:pointer-fine:` stays on padding and text size. A story-test project with a touch screen (`hasTouch`) checks 44 px at the desktop width, which emulating `pointer` over the DevTools protocol cannot (§2.9, §18.6).
- 2026-12-02 – Implementation, step 5b (menu items, visible): `--spacing-menu-item` (44 / 32 px) in `globals.css` like the tokens of 5a; the items of `DropdownMenu` (item, link item, submenu trigger, checkbox and radio item), `Select` and `Combobox` (option and checkbox option) take `min-h-menu-item py-1.5`, 32 px compact from 28; the mention options of `MarkdownEditor` too, 32 px compact from 44 (they had no compact size). Group labels and separators keep their size. The padding `py-1.5` (as Fluent and Primer) and the mention options were decided by the maintainer on the recommendation ([#581](https://github.com/trybun/trybun/issues/581#issuecomment-7346812931)); the desktop stories assert the computed minimum and the height with a precise pointer and with a touch screen.
- 2026-12-02 – Implementation, step 5c (side navigation, visible): `--spacing-nav-item` (44 / 32 px) in `globals.css` like the tokens of 5a and 5b, known to `cn` as a size; the items of the side navigation take `min-h-nav-item py-1.5` instead of `min-h-11 xl:pointer-fine:min-h-9`, 32 px compact from 36 (47 × 32 when collapsed), 44 px on touch as before. Labels keep wrapping, with no truncation. The padding and the wrapping were decided by the maintainer on the recommendation ([#581](https://github.com/trybun/trybun/issues/581#issuecomment-7361111390)); the side navigation has no story, so an E2E test of the `desktop` project asserts the computed minimum and the height at 1280 px (32) and 1024 px (44) – the `tablet` project shows the bottom navigation.
- 2026-12-03 – Implementation, step 5d-1 (ticket list, visible): measured on `main`, the rows of the ticket list were two lines at every desktop width, as the narrow columns got only their min-content width beside the full-width title, so a row-height token alone would have changed 1 row of 26. The labels of the narrow columns now take the width of their text up to their share of the table's width at every width (`table-label-share-4` below `lg`, `-5` from `xl`, `-7` from `2xl` – `-6` without organizations; the reserve of the checkbox, the identifier and the narrowest title is measured by the `Table`, so a project key of ten characters or the text spacing of WCAG 1.4.12 cannot widen it. The `Table`'s container is the size container `table`, and each share is `100cqi` less the reserved width over the number of visible narrow columns; fixed breakpoint steps wrapped short labels at the top of each step and overflowed with a classic scroll bar. A large tablet has no limit and keeps wrapping at spaces, which left the title more room there), and from 1280 to 1535 px the table hides the project and organization columns (§8.1); the type stays a column. Decided by the maintainer on the recommendation after a review of practice and a test of four variants on the real list ([#581](https://github.com/trybun/trybun/issues/581#issuecomment-7374036361)): with the demo data 15 instead of 10 tickets fit at 1440 × 900 px and 20 instead of 14 at 1920 × 1080. Hiding the type too (it then shows below the title, so rows stay two lines) and one-line truncation (no mechanism shows the full text) were rejected. The row token `--spacing-row` follows in step 5d-2.
- 2026-12-03 – Implementation, step 5d-2 (rows, small visible change): the token `--spacing-row` (44 px, 40 px compact) and `h-row` on every row of a table body (`TableBody`), a minimum as every height of a table row, so a row whose labels wrap grows and nothing is clipped (WCAG 1.4.12, F104). Measured on `main` with the demo data: the one-line rows of the ticket list grow from 39 to 40 px on a desktop with a mouse (44 px with touch already, from the checkbox cell), one row of the accounts table from 37 to 40 px; every taller row is unchanged. The value was decided in question 10. The rows of `RowList` (`RowLink`, `ListRow`) – the lists of projects, organizations, members, invitations and my tickets at every width, and the cards of the ticket and account lists on phones – are not table rows and stay off the token: their height comes from their padding and is at least 46 px, and their `min-h-11` is only a floor; putting them on the token would be a separate decision.
- 2026-12-04 – #670 (rows of labelled controls, visible on touch): a horizontal `Field` that directly holds a checkbox, a radio button or a switch is at least `min-h-target` high (44 px on touch, unchanged with a precise pointer), so the 44 px hit area of each control stays in its own row; in the redaction dialog the next row had taken 16–17 px of it. A row inside a choice card is left alone; the two lists of choice cards without `min-h-target` (candidates of *Add member*, options of the field sheet, 42 px) got it, and `FieldLabel` now gives every choice card `min-h-target` and `justify-center` instead of five call sites (Rule 6; two lists had neither, and the internal-note choice was not centred). With `FieldContent` the control sits at the top of its row and its area reaches about 10 px above it (measured in the project settings, PR #676), so a list of such rows needs `gap-4`; no such list exists.
- 2026-12-07 – Implementation, step 6 (motion tokens, no visible change): the durations `fast` 100, `default` 150, `base` 200, `toast` 250, `slow` 300, `swipe` 400, `drawer` 450 and `stack` 500 ms and the easings `default`, `emphasized`, `sheet` and `spring` in a plain `@theme` of `globals.css`, so the variables stay in `:root` for the drawer's swipe `calc` and the toast stack's `transition`; Tailwind's `--default-transition-duration` and `--default-transition-timing-function` point at `default`, as in Porsche Design System's Tailwind theme. The inventory gained the 150 ms of Tailwind's default (hover and state changes, tooltips) and the toast stack's 500 / 150 ms; the maintainer chose tokens for both (#581). The tooltip takes `animation-duration-(--transition-duration-default)` rather than the `duration-default` decided on #581: it has no `transition-*`, so `duration-*` would also time a transition of every property of its popup (`transition-property: all`), such as its colours on a theme switch; its position is set on Base UI's positioner and is not affected either way. `cn` knows the names. The lint rejects a numbered `duration-*`, `delay-*` or `animation-duration-*` other than `0`, a time in an arbitrary value, property or variable (negative or in capitals too), and a curve function there (`cubic-bezier`, `steps`, `linear`), as Carbon's and Polaris's style lints do; `duration-0` and the keywords `ease-linear`, `-in`, `-out`, `-in-out` stay. The compiled CSS before and after differs only in the variables, the class names and four unused classes (`duration-0`, `duration-default`, `ease-default`, `ease-out`) that Tailwind generates from the strings of `utils.ts` and `utils.spec.ts`.
- 2026-12-07 – Implementation, step 7 (icon sizes, no visible change): `--spacing-icon-badge` 12, `--spacing-icon-compact` 14, `--spacing-icon` 16, `--spacing-icon-nav` 20 and `--spacing-icon-bar` 24 px in `@theme inline`, fixed like the radii; every `size-3` … `size-6` of an icon and every `[&_svg:not([class*='size-'])]:size-*` takes them, which an icon's own `size-icon-*` still overrides. The box of a combobox's checkbox item takes `size-(--choice-size)` like the checkbox; the switch's thumb, not an icon, takes `size-(--switch-thumb-size)` set to `--spacing(5)`. `cn` knows the names. The lint rejects `size-3`, `size-3.5`, `size-4`, `size-5` and `size-6` with any variant; no design system checked lints icon sizes (they hold them by the component API), but the token lint of this spec covers every size with a token. The compiled CSS keeps every width and height; besides the class names, only the order of some rules changed, which no element relies on (`cn` keeps one size per element, and no small button sits inside a menu, select, toast or tab). The hit-area example of §18 now names `after:size-(--hit-area)`, as the code has done since #658.
- 2026-12-07 – Implementation, step 8 (lint, no visible change): the lint rejects a colour mixed with transparency by a modifier (`bg-primary/50`, `/[0.7]`, `/(--alpha)`) on every colour utility (with `scrollbar-*` and shadcn's `shimmer-color`), a colour type hint (`bg-(color:--overlay)/50`, `scrollbar-thumb-[color:var(--x)]/50`) and an arbitrary property (`[color:var(--primary)]/50`), and the `dark:` variant alone or composed (`md:dark:`, `not-dark:`, `group-dark/item:`, `peer-dark:`, `in-dark:`, `has-dark:`), every arbitrary variant of the dark theme, also with nested brackets (`[.dark_&]:`, `in-[.dark]:`, `[.dark_&[data-open]]:`), and the colour scheme of the system (`[@media(prefers-color-scheme:dark)]:`, decided on #704: the theme is switched only by `.dark`), as the acceptance criteria require; fractions of sizes (`top-1/2`), the line height of a text size (`text-sm/6`), the interpolation of a gradient (`bg-linear-to-r/[in_oklab]`) and the alpha of a mask, which paints no colour (`mask-radial-to-primary/50`, decided on #704), stay. Every utility of the theme that takes a modifier was compiled with Tailwind 4.3.5 and compared with the patterns: no colour mix passes, and nothing else is reported but `/100`, which mixes nothing and has no use. The lint does not catch an attribute selector on `class` (`[[class~=dark]_&]:`), which can match `dark` in ways a pattern cannot list, nor `@apply` in CSS, which it does not read. The code had none of either since step 1b. §2.6 lists the token rules of the lint.
- 2026-12-07 – Implementation, step 9 (verification of the acceptance criteria, #581): Trybun's own components of `@trybun/ui` still had Tailwind sizes. The tour tip's step counter, an attachment's size and state, and the kind of a person in the mention suggestions now take `type-caption`, so they are drawn at weight 500 instead of 400, as the table of styles says for short metadata. The rest keeps its look: the text of an attachment item, the mention list and the tour tip's description take `type-body`, an attachment's name (a link or not), the label of `TableSortButton` and `TableRowHeader` – Trybun's own parts of `table.tsx` – take `type-body-strong`, the row header of the ticket table `type-body`, and the empty mention list is `EmptyText`. A footnote reference in `Markdown` stays `text-xs`, as a mark inside prose keeps the weight of its text. The fixed 44 px targets (`min-h-11`, `size-11`) and Button `lg` (`h-11`, compact `h-9`) stay: no token has their value, since `--target-min` is 0 when compact. Stories assert the size and weight of the metadata that changed, of an attachment's name and of the table's sort buttons and row headers, and the size of the unchanged texts next to them.
- 2026-12-07 – Implemented: every acceptance criterion is met, with the evidence on #581 (verification, the fixes of #707 and the maintainer's manual QA of the light theme, 11/11 on `c4d4806e`); the status is `implemented` and the specification moved to `implemented/`.

# Design-system layout and UX patterns in the Plane direction

| | |
|---|---|
| Status | `draft` |
| Created | 2026-12-09 |
| Plan task | – |
| System specification sections | §2.9, §4.2, §8.1, §8.2, §8.4, §8.6, §13.4, §18.2, §18.5, §18.6; [`docs/brand/README.md`](../../docs/brand/README.md) |
| Related issues / PRs | #719; research [`research/2026-12-09-design-system-patterns.md`](research/2026-12-09-design-system-patterns.md) and [`research/2026-11-28-design-system-foundations.md`](research/2026-11-28-design-system-foundations.md); foundations [`implemented/2026-11-28-design-system-foundations.md`](implemented/2026-11-28-design-system-foundations.md); #635, #634, #633, #629, #628, #630, #616, #626, #608, #620, #667, #530, #411, #614, #576, #534, #532, #671, #412, #425, #423, #484, #388, #389, #483, #499, #509, #555, #490, #632, #727 |

## Context

The foundations specification (#581, implemented 2026-12-07) gave Trybun the tokens of the Plane direction: neutrals, surfaces, type, radii, density, icons, status colours and motion. Its first non-goal left the layout and UX patterns to this specification: app shell, view header, list, board, detail view, command palette, empty states, and the shared components of section 11 of the research note, including one status badge for the team and the portal.

The research update [`research/2026-12-09-design-system-patterns.md`](research/2026-12-09-design-system-patterns.md) takes stock of Trybun at `affef34d` and reviews practice for each pattern. In short:

- **The structure is unchanged since the foundations.** The header's `search` and `notifications` slots are empty, the team sees all nine ticket statuses as one grey badge without an icon while the portal shows colour and icon, and empty lists give no way on (#412).
- **Twelve shared parts are still missing.** Their duplication remains: page widths written by hand in five sizes, eight standalone `<main>` shapes, 37 `w-full md:w-fit`, 30 person-name fallbacks in six wordings, five hand-written Undo toasts, two row-action menus.
- **Board, palette and shortcuts are not built** (S1-14, S2-05). The system specification already fixes much of them (§8.2, §8.4, §2.9); what it lacks is the keyboard and pointer alternative to dragging, the character-key switch WCAG 2.1.4 requires, and the visual pattern.
- **Six places of the system specification are stale or conflict** (research section 2).

## Goals

- One pattern per layout and UX question, consistent with §2.9 (phones first, 44 px, no hover-only interactions) and §13.4 (never colour alone, focus recipe), and close to the conventions users know from Plane, Linear, GitHub and Jira.
- One shared status badge for the team and the portal, with colour and icon.
- The missing shared parts in `@trybun/ui` or the feature that owns them (Rule 6, §18.2), each replacing every copy it covers.
- Every linked issue implemented, or decided in this specification.
- The stale text of the system specification corrected.

## Non-goals

- **Building the board (S1-14), the command palette (S2-05), notifications (§6.6) and portal search (S2-03).** Those features have their own plan tasks and specifications. This specification fixes the patterns they must follow (questions 6, 7 and 8), so that they do not decide them again.
- **Showing the dark theme in the application.** It keeps its own specification (foundations non-goal).
- **A user density setting and high-contrast themes** (foundations non-goal).
- **Personal saved views.** §8.1 specifies them; their placement is question 3, their building stays with the plan.

## Proposed change

The patterns below follow the maintainer's answers to the open questions.

### App shell

- **Header:** Trybun mark, a search button that opens the palette and shows its key (`Ctrl K` / `⌘K`), New ticket, notifications (when §6.6 is built), help and the user menu. The search button and notifications fill the existing slots.
- **Side navigation:** the main destinations first. Favourites come with personal saved views, their consumer (question 2).
- **Breadcrumbs:** only on pages two or more levels deep (project › ticket, settings › section), in a `nav` labelled "Breadcrumb" before `<main>`; on phones only the link to the parent (question 2).
- **Phones:** the bottom bar stays (visible navigation, NN/g); at most five items.
- **Landmarks:** the skip link and landmarks stay; the navigation label drops the role word ("Main" / „Główna").
- **#633:** the current page gets a mark that is not colour alone (an indicator bar or weight) in both navigations, also in forced colours.

### View header

- Predefined views stay link tabs (`TabNav`, `aria-current`).
- Applied filters stay chips, each removable, plus "Clear filters"; a filter chip's accessible name includes field and values.
- The result count is shown next to the view title and announced politely after a change (WCAG 4.1.3).
- A Display menu (group by, order, properties) and a List/Board switch come with their consumers: grouping and the board (S1-14).
- Personal saved views (§8.1) live in a "Views" menu or page, with starring into the side navigation; the predefined views stay tabs (question 3).
- Operators other than "is" come when a user needs them.

### List

- The table with headers stays from 768 px, cards on phones (question 4). No `role="grid"`; no inline editing in cells.
- Checkboxes stay visible; the bulk bar becomes sticky with "n selected" and "Clear selection".
- List keys (question 4): J/K move between row title links, X toggles the row checkbox, Enter opens – active only while focus is inside the list, so they meet WCAG 2.1.4 by scope, and they obey the shortcut switch (question 8).
- #629: the focus ring of `TableSortButton` is not clipped.
- #576: a test keeps `bg-selected` on the selected card.

### Board (pattern for S1-14)

- Each card has one title link and a separate "…" menu button; the menu's "Move to…" lists the permitted statuses (§8.2: `rejected` and `duplicate` open their reason or link dialog). This is the single-pointer alternative WCAG 2.5.7 asks for.
- After a move: a polite announcement ("ERP-12 moved to In progress") and focus back on the card's menu button in its new column.
- Each column is a section with a heading that holds the name, the count and the soft limit as text ("5 / 4 – over the limit"), with an icon; never colour alone.
- Phones: one column with a visible column picker; swipe only as an extra.
- No arrow-key move mode and no collapsible columns (question 6).

### Detail view

- The full page stays the canonical view (§8.6).
- Property rows: a label and a value; the value is a button opening a searchable picker; its accessible name holds field and value ("Status: In progress"). This replaces the form-style `FieldPicker` from 768 px; bottom sheets stay on phones.
- A peek from the list comes only with keyboard row navigation of the list: on desktop (≥ 1280 px, fine pointer), as a non-modal labelled dialog with its own URL (Next.js intercepting route), focus on its title, Escape back to the row, and the same field panel as the page (question 5).

### Status badge

- One `StatusBadge` for the team and the portal with two data maps (internal and public), each status with a text label, an icon and a tone of the foundations' status quartets (question 9): neutral for `new`, `triage`, `rejected`, `duplicate` and `received`, `closed`; info for `todo`, `in_progress`, `in_verification` and `in_progress`; warning for `waiting_for_requester` and `awaiting_reply`; success for `done` and `resolved`. Each internal status has its own icon, told apart in greyscale; the progress circles are own icons on Lucide's grid. Danger stays free for SLA breaches and errors. It uses the subtle fill with the text token, so the icon needs no separate contrast check.
- It replaces the grey team badge (`ticket-list-columns.tsx`), the status text of the timeline, and `PublicStatusBadge`.
- A `PriorityBadge` follows the same pattern: label and icon, `critical` in the danger tone (question 9).
- A `UserStateBadge` gives the user states one rendering in both account lists.

### Feedback

- **`Empty`** with three variants: first use (the create action only when permitted), no results from filters or search ("Clear filters", never "Create"), error (the existing `QueryErrorAlert`). It replaces the whole list including its headers. Closes #412.
- **`InfiniteListState`:** the first-page loading, error with retry and "Show more" of a paged list in one part. Closes #620; covers #608 (feedback while retrying) and #626 (the alert of another list at the focus move).
- **Loading:** nothing under about 1 s. Route loads show skeletons of the page's content through `loading.tsx` (§18.5); inside lists the text status with `aria-busy` on the region stays (question 10).
- **Undo toasts:** one `undoToast` helper with a 10 s timeout, pausing on hover, focus and window blur (Base UI); §8.6 records the WCAG 2.2.1 reasoning (the same change can be undone by choosing the previous value); no success toast where the change is visible in place (question 11).
- **Button pending state:** `Button` gets a `pending` state (label kept, spinner, `aria-disabled`), replacing the 15 hand-written ternaries. Covers #425.

### Shared parts

| Part | Package | Replaces |
|---|---|---|
| `PageContainer` (widths: form, reading, list) and `StandalonePage` | `@trybun/ui`; `StandalonePage` in `features/app-shell` | hand-written page widths, 8 standalone `<main>` (#423) |
| `FormActions` | `@trybun/ui` | 4 identical footers, 37 `w-full md:w-fit`, `md:mt-6` |
| `PersonName` and the wording of question 12 | `features/users` | 30 fallbacks in six wordings; #727 |
| `UrlStateTabs` | `features/app-shell` | two state-tab files |
| `LanguageSelect`, `TimeZonePicker` | `features/users` | two different time-zone controls |
| `SearchField` | `@trybun/ui` | 4 search fields |
| `ActionsMenu` | `@trybun/ui` | two row menus with different icons and labels |
| `StatusBadge`, `PriorityBadge`, `UserStateBadge` | `features/tickets`, `features/users` | above |
| `Empty`, `InfiniteListState`, `undoToast`, `Button` pending | `@trybun/ui`; `InfiniteListState` in `features/app-shell` | above |

`ConfirmDialog` is built on Base UI `AlertDialog`, with initial focus on Cancel and a short description (question 13). `Skeleton` joins `@trybun/ui` for question 10.

### Controls and motion

- **Person names (question 12):** an anonymized account shows "Deleted user"; an account without a name shows an identifier the viewer may see (e-mail address or GitHub login), and "No name yet" only where none may be shown; no person shows "System". The API exposes the account state (#727).
- **`Switch` (question 15):** a translated "On" / "Off" word for the current state after the control, `aria-hidden`, the label unchanged (#630).
- **Compact density (question 16):** `(pointer: fine) and (not (any-pointer: coarse))` (#667).
- **Reduced motion (question 17):** under `prefers-reduced-motion: reduce`, zoom, slide and the switch-thumb movement stop; fades stay (#530).
- **Pointer cursor (question 18):** `cursor: pointer` on every enabled button-like control (#411).

### Palette and shortcuts (pattern for S2-05)

- The palette is a dialog with a combobox (APG): focus stays in the input, `aria-activedescendant` marks the option, results grouped with labels, text-editing keys untouched. Opened by Ctrl/Cmd+K and the header button; inside the GFM editor, where Ctrl+K inserts a link (§8.4), by Ctrl+Alt+K / Cmd+Option+K, as on GitHub.
- A `?` sheet lists every shortcut; `aria-keyshortcuts` and `<kbd>` hints on actions.
- Character-key shortcuts (single keys, `?`, sequences such as G then T) can be turned off (question 8). Browser keys (Ctrl+F, Ctrl+L …) are never taken over. Letters match by `event.key` and are tested with the Polish layout.

### Portal

- "My tickets" gets a status filter: Open / Closed (`resolved` and `closed` are closed), plus "Awaiting your reply" (question 14).
- The portal uses the same `StatusBadge`, `Empty` and filter chips as the team, at its reading density.

### Linked issues

| Issue | Where | Disposition |
|---|---|---|
| #633 | app shell | implemented here |
| #635, #634 | tabs | implemented here (disabled tab via `data-disabled`; one selected-line width) |
| #629, #576 | list | implemented here |
| #412, #620, #608, #626 | feedback | implemented here |
| #616 | `Timestamp`, `ConfirmDialog` | implemented here: the exact time on focus and touch, not only `title`; relative time updates; a pending confirmation cannot be closed |
| #425, #423 | Button pending, `StandalonePage` | implemented here |
| #614 | shared parts | implemented here, with question 13 |
| #630 | `Switch` | implemented here (question 15) |
| #667 | density | implemented here (question 16) |
| #530 | motion | implemented here (question 17) |
| #411 | `cursor-pointer` | implemented here (question 18) |
| #628, #671 | story tests and their docs | implemented here (forced-colours check of scrolling boxes; §2.14 names the touch and pixel-ratio runs) |
| #532 | `SDLC.md` | implemented here (only its `SDLC.md` part remains) |
| #534 | agent test on the board | stays with S1-14 |
| #509 | Lighthouse budget of the board | stays with S1-14 |
| #388, #389 | `ConfirmDialog` focus and closing | implemented here with question 13 |
| #727 | person names | implemented here with question 12 |
| #484, #483 | rate-limit feedback | implemented here with `Notice` and `StatusText` |
| #499 | review checklist | implemented here (`CODE_REVIEW.md` checks loading, error and refused states) |
| #555, #490, #632 | – | outside this specification; linked for context |

## Changes to the system specification

| Section | Change |
|---|---|
| §2.9 | The pattern table: tables do not scroll sideways from the tablet width on (as §8.1 and §18.2); the board row names the "Move to…" menu and the column picker; the header search opens the palette on every width |
| §4.2 | The tone and icon of each internal and public status |
| §8.1 | Result count with its announcement; list keys; sticky bulk bar; personal saved views in a Views menu or page |
| §8.2 | The "Move to…" menu as the single-pointer alternative, the announcement, the column structure and the limit as text; no arrow-key mode |
| §8.4 | Ctrl+Alt+K / Cmd+Option+K inside the editor; the `?` sheet; the character-key switch, on by default, stored per account |
| §8.6 | Property rows with searchable pickers; internal-note tint by token names (`bg-warning-subtle`, `border-warning-border`) instead of `/NN` mixes; the later peek; the 10 s Undo toast and its WCAG 2.2.1 reasoning |
| §13.4 | The character-key switch (WCAG 2.1.4), the move alternative (2.5.7), reduced motion and the touch-laptop density by name |
| §18.2, §18.6 | The new shared parts in the pattern table; `StatusBadge` as the only status rendering |
| §18.5 | Route loads with skeletons through `loading.tsx`; inside lists the text status with `aria-busy` |
| [`docs/brand/README.md`](../../docs/brand/README.md) | The token table is approved and implemented, not "proposed" |

New glossary terms: none.

## Open questions

Every question has an answer. Each names the options, the recommendation and its reason; the research note holds the sources. The maintainer answered all 18 on 2026-12-09, each on the recommendation.

1. **Header contents.**
   - **Options:** (a) search button, New ticket, notifications, help, user menu in the top bar (GitHub, Jira, Plane); (b) everything in the sidebar, no top bar (Linear).
   - **Recommendation: (a).** It is the convention of the category, and §8.5 and §2.9 already put search in the header.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
2. **Breadcrumbs and favourites.**
   - **Options:** (a) breadcrumbs only on pages two or more levels deep (project › ticket, settings › section), before `<main>`, the parent link only on phones; favourites when personal views exist; (b) breadcrumbs everywhere; (c) none.
   - **Recommendation: (a).** GOV.UK advises against breadcrumbs on flat structures; NN/g finds them most useful when users arrive from a link. Favourites need a consumer.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
3. **Personal saved views.**
   - **Options:** (a) a "Views" menu or page, with starring into the sidebar (Linear, Plane, Jira); (b) more tabs next to the predefined ones (GitHub Projects).
   - **Recommendation: (a).** Personal views are unbounded; tabs run out of room, and GitHub's tabs are shared project views, not personal ones.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
4. **List layout and keys (research question 12).**
   - **Options:** (a) the table with headers stays, list keys J/K/X/Enter scoped to the list, grouping in the Display menu later; (b) a chip list without headers next to the table (Plane, Linear); (c) an ARIA grid with inline editing.
   - **Recommendation: (a).** Triage is mostly reading and choosing, the "table" case of Higley and Roselli; chips without headers need visible labels (§13.4); a grid confused skilled screen-reader users.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
5. **Detail view (research question 10).**
   - **Options:** (a) full page only, a peek added later with list keyboard navigation, desktop only, as a non-modal dialog with its own URL; (b) a peek now; (c) a peek as the default (Plane, Jira).
   - **Recommendation: (a).** A peek without stepping through rows gives little; Jira's default panel drew 237 votes for a way to turn it off.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
6. **Board move alternative (research question 11).**
   - **Options:** (a) the card menu "Move to…" only; (b) the menu plus an arrow-key move mode (GitHub). And: collapsible columns for `done` and `waiting_for_requester` – yes or no.
   - **Recommendation: (a), no collapsible columns yet.** §8.2 has no manual order, so a move only changes the status, which the menu does in one step; Atlassian and Chrome's guidance advise against arrow modes, and GitHub found them clashing with screen readers. Collapse has no requirement yet.
   - **Answer:** (a), no collapsible columns yet (maintainer, 2026-12-09, on the recommendation).
7. **Palette opening key inside the editor.**
   - **Options:** (a) Ctrl+Alt+K / Cmd+Option+K inside the GFM editor, Ctrl/Cmd+K elsewhere (GitHub); (b) the palette only from outside the editor.
   - **Recommendation: (a).** It keeps the link key of the editor and the palette within reach.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
8. **Character-key shortcuts (research question 18).**
   - **Options:** (a) on by default, a switch in the `?` sheet and in account settings, stored per account (GitHub, Jira); (b) off by default (Gmail); (c) no single keys at all.
   - **Recommendation: (a).** The switch meets WCAG 2.1.4; off by default hides the accelerator that §2.2 and §8.3 ask for.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
9. **Status tones and icons (research question 16).**
   - **Options:** (a) the tone of an internal status is the tone of its public status – neutral: `new`, `triage` / `received`; info: `todo`, `in_progress`, `in_verification` / `in_progress`; warning: `waiting_for_requester` / `awaiting_reply`; success: `done` / `resolved`; neutral: `rejected`, `duplicate` / `closed` – with an icon per internal status that tells them apart in greyscale (progress circles for the active ones, a pause for waiting, a check for done, a slashed circle for rejected, a copy for duplicate); (b) Jira-like kinds with `todo` neutral; (c) a colour per status (Plane).
   - **Recommendation: (a).** A ticket has the same tone in the team app and the portal; four tones fit the approved quartets and Carbon's limit of five or six; danger stays free for SLA breaches and errors. Lucide has no progress circles, so they are drawn as own icons on Lucide's grid. Priority: label and icon, `critical` in the danger tone.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
10. **Loading states.**
    - **Options:** (a) the text status with `aria-busy` (what is built), and §18.5 changed to say so; (b) skeletons through `loading.tsx` for route loads, text inside lists.
    - **Recommendation: (b).** NN/g recommends skeletons for full-page loads of 1–10 s, and §18.5 already asks for them; inside lists the text status stays.
    - **Answer:** (b) (maintainer, 2026-12-09, on the recommendation).
11. **Undo toasts.**
    - **Options:** (a) 10 s, pausing on hover, focus and blur, and the 2.2.1 reasoning (the same change can be undone by choosing the previous value) recorded in §8.6; (b) keep 5 s; (c) replace the toasts with an Undo on one's own last timeline event.
    - **Recommendation: (a)**, and no success toast where the change is visible in place (Primer). Base UI's own Undo example uses 10 s; the alternative path is the exemption the 2.2.1 Understanding document names.
    - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
12. **Person-name wording.**
    - **Options:** (a) two wordings: "Deleted user" for an erased account, "No name yet" for an account without a name; (b) one wording for every case; (c) three cases: an erased (anonymized) account shows the one tombstone "Deleted user" (§13.2, glossary); an account without a name shows an identifier the viewer may see (e-mail address or GitHub login), and "No name yet" only where no identifier may be shown; no person at all shows "System" (`timeline.system`). "Unknown" stays only for a filter value whose lookup has not loaded, which is a data state, not a person.
    - **Recommendation: (c).** Every compared product uses one fixed tombstone for erased accounts (GitHub "ghost", GitLab "Ghost User", Jira "Former user", Zendesk "Permanently Deleted User") and an identifier, not a placeholder, for an account without a name (Zendesk, JSM). (a) shows a placeholder where they show an identifier; (b) would call a living person deleted. The API exposes the account state, so that the UI never infers erasure from a missing name (#727).
    - **Answer:** (c) (maintainer, 2026-12-09, on the recommendation).
13. **Confirmation dialog role (#614).**
    - **Options:** (a) `ConfirmDialog` on Base UI `AlertDialog` (`role="alertdialog"`, no dismissal by an outside press), with initial focus set explicitly on Cancel and a short plain description; (b) it stays a `Dialog`.
    - **Recommendation: (a).** APG names "action confirmation prompts" as alert dialogs and advises focus on the least destructive action; Primer's `ConfirmationDialog` and React Aria do the same, and Carbon also focuses Cancel (with `role="dialog"`). A plain `Dialog` closes on an outside press, which no source wants for an irreversible step. Focus on Cancel today comes only from the DOM order. Screen-reader support of `alertdialog` descriptions is uneven (WebKit 262895, Firefox 2017159), so the description stays short and the role is checked with NVDA and VoiceOver.
    - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
14. **Portal status filter.**
    - **Options:** (a) Open / Closed (`resolved` and `closed` are closed), plus "Awaiting your reply" (JSM); (b) the five public statuses as a multi-select (Zendesk).
    - **Recommendation: (a).** It is simpler for requesters, and Trybun's terminal set is explicit, which avoids JSM's known mismatch.
    - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
15. **`Switch` state text (#630).**
    - **Options:** (a) no state text, the unchanged label and `aria-checked` carry the state; (b) a translated "On" / "Off" word for the current state beside the control, `aria-hidden="true"`, the label unchanged.
    - **Recommendation: (b).** The APG switch example itself shows the state as text beside the control, hidden from assistive technology; Windows ("use the default On and Off labels when you can"), Primer's ToggleSwitch, Carbon's Toggle and Apple's On/Off labels agree that a visible state helps people with low vision or cognitive disabilities. NN/g warns that one word can be read as a label, which a word placed after the control and a stable label reduce. shadcn and Base UI show none, which is a default, not a recommendation.
    - **Answer:** (b) (maintainer, 2026-12-09, on the recommendation).
16. **Compact density on touch laptops (#667).**
    - **Options:** (a) keep `(pointer: fine)`; (b) `(pointer: fine) and (not (any-pointer: coarse))`: compact only when no touch screen is present.
    - **Recommendation: (b).** Browsers disagree on the primary pointer of a touch laptop (Firefox often reports `coarse`, Chrome `fine`), so (a) differs per browser on one device; web.dev and Mozilla's developer advise `any-pointer` for target sizes. A finger on a touch laptop then gets 44 px, the intent of §2.9. The cost: a touch laptop used with a mouse loses the compact density; a user density setting stays out of scope until a user asks (foundations non-goal).
    - **Answer:** (b) (maintainer, 2026-12-09, on the recommendation).
17. **Reduced motion (#530).**
    - **Options:** (a) a targeted rule under `prefers-reduced-motion: reduce`: zoom, slide and the switch-thumb movement stop, fades stay; (b) a blanket reset of every animation and transition; (c) every motion off and instant (Atlassian, Primer).
    - **Recommendation: (a).** WCAG 2.3.3 excludes opacity from motion animation; Apple's HIG replaces movement with fades under Reduce Motion, and MDN's example does the same; the WebKit team warns "Don't Reduce Too Much". (b) also breaks code that waits for `animationend` (web.dev); (c) is credible and stricter, but removes the fades that keep orientation.
    - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
18. **Pointer cursor (#411).**
    - **Options:** (a) `cursor: pointer` on every enabled button-like control (the rule of Tailwind 4's upgrade guide); (b) the default arrow on buttons, and then also on links, for consistency (CSS UI 4, Apple HIG, Adam Silver).
    - **Recommendation: (a).** The web design systems in use ship it: Primer, GOV.UK Frontend and Atlassian's `Pressable` set `cursor: pointer`. Today's mix (hand on links, arrow on buttons) is the worst case for both camps (Hidde de Vries); (b) would have to override the browser default of links. The extension to ARIA roles (tab, menu item, option, switch) is checked per component in the story tests.
    - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
## Acceptance criteria

- [ ] Every pattern and shared part of "Proposed change" is implemented as the answers decide, and every copy it covers uses it.
- [ ] The team and the portal show statuses only through `StatusBadge`; every status has a label, an icon and a tone, and is told apart in greyscale.
- [ ] Every linked issue is closed or decided in this specification.
- [ ] The changes to the system specification are made; the six stale places are corrected.
- [ ] Story tests cover the new parts in light, dark and forced colours, with axe.
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tour updated where relevant (Rules 3, 4).

## Changelog

- 2026-12-09 – Created as a draft with 18 open questions (#719).
- 2026-12-09 – Questions 12, 13 and 15–18 researched (research note section 3.11): 12 now has three cases, 15 now recommends the state text; #727 linked.
- 2026-12-09 – The maintainer answered all 18 questions on the recommendations; "Proposed change" follows the answers.

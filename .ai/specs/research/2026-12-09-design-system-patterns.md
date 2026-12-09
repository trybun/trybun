# Design-system layout and UX patterns – practice update and inventory

- **Date:** 2026-12-09
- **Kind:** dated update of [`2026-11-28-design-system-foundations.md`](2026-11-28-design-system-foundations.md) (its section 14 asks for an update, not a new survey): code inventory of Trybun at `affef34d`, and practice for the patterns of its section 10 and the questions 10, 11, 12, 16 and 18 of its section 12, which the foundations specification left open. Desk research by three AI agents in parallel (inventory; shell, view header, list, board, palette and keys; detail view, statuses, feedback, toasts and portal), with the key facts re-checked at their source by a fourth, and the specification's questions 12, 13 and 15–18 by a fifth (section 3.11; Atlassian packages read with `npm pack`, never installed).
- **Method:** primary sources (WCAG 2.2 Understanding documents, WAI-ARIA APG, MDN), design-system documentation (GOV.UK, Primer, Atlassian, Carbon), product documentation, changelogs and issue trackers (GitHub, Jira, Linear, Plane, Zendesk, JSM), practitioner write-ups searched for criticism on purpose (Roselli, O'Hara, Vágó, Higley), NN/g and Baymard. Plane's code read through `gh api` on branch `preview`; Base UI 1.9.0 read in `node_modules`.
- **Reliability:** **(u)** marks what was seen only in a search summary or a community post. No assistive-technology or browser test was run; those are listed as gaps.
- **Purpose:** input for the change specification [`2026-12-09-design-system-patterns.md`](../2026-12-09-design-system-patterns.md) (#719). This note is not a requirement.

## 1. What changed since 2026-11-28

- **Trybun:** the foundations are implemented (#581, closed 2026-12-07). Since `da23a6bb` there are 43 commits on `apps/web` and `packages/ui`, nearly all foundations work: tokens, `Heading`, the shared parts moved into `@trybun/ui` (#615, #618), `LoadMore` (#619), forced-colours fixes. The structure of the shell, list and detail view is unchanged.
- **GitHub** rebuilt its command palette and made it generally available on 2026-12-01; the changelog names "fixes for long-standing accessibility barriers" and a customisable opening shortcut (default Ctrl/Cmd+K) – <https://blog.github.com/changelog/2026-12-01-a-rebuilt-command-palette-is-now-generally-available/> (checked 2026-12-09).
- **Jira Cloud** replaced the detail view of List and Global Search with a right-hand preview panel by default. JRACLOUD-96809 "Provide the ability to disable the global preview panels…", created 2025-11-26, has 237 votes and is "Under Consideration"; Atlassian announced an admin setting on 2026-10-02 (checked 2026-12-09). A panel forced on as the default met strong resistance.
- **Primer** advises to "avoid using a toast for now", and GitHub removed its toasts around November 2025 (Roselli's update of 2025-11-10). Vágó (2025-11-23) criticises that as avoiding the fix.
- **WCAG Understanding** documents were updated: 2.5.7 and 2.2.1 on 2026-08-10, 4.1.3 on 2026-10-04.
- **Plane** 1.5.1 and 1.5.2-rc1 contain mobile fixes only; #8663 (open) criticises its take-over of browser shortcuts such as Ctrl+F.
- **Correction of the earlier note:** its row 10 i says the portal shows "similar tickets while typing". It does not; that is S2-02, still open.

## 2. Inventory at `affef34d`

**Patterns (rows of section 10 of the earlier note):**

| Pattern | Today | Gap |
|---|---|---|
| a. App shell | `app-shell.tsx`, `app-header.tsx` with the slots `newTicket`, `search`, `help`, `notifications`; only `newTicket` and `help` are filled (`account-shell.tsx:105-114`). Skip link, `<header>`, labelled `<nav>`, `<main>`. Side navigation on `bg-sidebar` (#585), bottom navigation on phones. Home is an empty heading | no search, notifications, breadcrumbs or favourites; #633 (current page has no mark in forced colours, bottom navigation marks it by colour only); the navigation label "Main navigation" repeats the role |
| b. View header | predefined views as Base UI `Tabs` driven by the router from 768 px (not link tabs, corrected in review 3 of the specification) and a select on phones; Add filter with "is" chips; sort select; filters, view and sort in the URL | no layout switch, Display menu, grouping, result count, operators or personal saved views |
| c. List | table from 768 px with headers (`ticket-table.tsx`), cards on phones, visible checkboxes, free bulk bar, one accessible "Show more" | no grouping, keyboard row navigation, quick add; #629 (focus ring of the sort button cut off) |
| d. Board | not built (S1-14) | all |
| e. Detail | full page; field panel as `Section` + `DescriptionList` (#602) with form-style `FieldPicker` from 768 px and bottom sheets on phones; Undo toasts | no peek; no searchable compact property rows; no single-key shortcuts |
| f. Comments | internal-note tint on the status tokens (#586); `TimelineEvent`, `EditedMark` | timeline event layout left to this specification by the foundations changelog |
| g. Palette and keys | nothing (S2-05); no `lib/commands` | all |
| h. Feedback | `EmptyText` (16 uses), `Notice` (9), `StatusText` (8), `LoadingStatus` (9), `QueryErrorAlert` (17), `QueryErrorRetry` (7), `FormError` (21); 5 Undo toasts with Base UI's default 5,000 ms timeout | empty states without a way on (#412); no skeleton and no `loading.tsx`, although §18.5 prescribes them; #608, #620, #616 |
| i. Portal | `my-tickets-list.tsx` with `PublicStatusBadge`, filter by project only; resolution confirmation | no open/closed filter or search (S2-03); no organisation view |

**Shared-component candidates (section 11 of the earlier note):** done – `RowList`/`ListRow` (instead of shadcn `Item`), `LoadMore`/`QueryLoadMore`, `Section`, `PageHeader`, `BackLink`, `Heading`, `FormError`, `Timestamp`, `ConfirmDialog` (moved), `TextLink`, `DescriptionList`, the account table; solved by pattern – choice cards (`FieldLabel` around `Field` + `RadioGroupItem`). Missing, with the duplication that remains:

| Candidate | Remaining duplication at `affef34d` |
|---|---|
| `PageContainer` / `StandalonePage` | page widths hand-written (`max-w-3xl` ×11, `max-w-lg` ×5, `max-w-prose` ×5, `max-w-xl` ×2, `max-w-md` ×1); 8 standalone `<main>` in 4 shapes |
| `FormActions` | 37 `w-full md:w-fit`; 4 identical footers `flex flex-col-reverse gap-3 md:flex-row md:justify-end`; `md:mt-6` ×3 |
| `InfiniteListState` | each of 15 paged lists wires loading, error and "Show more" itself; 4 show nothing on their first page (#620) |
| Status, priority and user-state badges | team status: one grey `secondary` badge for all 9 statuses, no icon (`ticket-list-columns.tsx:131`); portal: `PublicStatusBadge` with solid fill and icon; user state `destructive`/`secondary` in one list, `outline` in another |
| `PersonName` | 29 `displayName ??` fallbacks in six wordings ("Deleted user", "Unknown person", "Former user", "No name", "No name yet", "Unknown") |
| `UrlStateTabs` | two state-tab files 24 diff lines apart |
| `LanguageSelect`, `TimeZonePicker` | time zone a `Select` in setup and a `Combobox` in account settings |
| `SearchField` | 4 search fields of the same shape, no icon |
| `ActionsMenu` | two row menus with different icons and labels |
| `undoToast` | 5 hand-written Undo toasts |
| Button pending state | 15 hand-written "Saving…" label ternaries; #425 |
| `AlertDialog` | undecided (#614) |

**Statuses.** Internal (9, §4.1): `new`; `triage`, `todo`, `in_progress`, `in_verification`; `waiting_for_requester`; `done`, `rejected`, `duplicate`. Public (5): `received`, `awaiting_reply`, `in_progress`, `resolved`, `closed`, mapped in §4.2. The four status quartets (fill, subtle, text, border for success, warning, danger, info) are in `globals.css`, used only by the internal-note tint and the destructive menu item.

**Stale or conflicting text found:**

1. §8.6 prescribes `bg-warning/10` and `border-warning/50` for internal notes; the code uses `bg-warning-subtle` and `border-warning-border`, and the lint rejects `/NN` (§2.6).
2. §18.5 says loading states use `loading.tsx` with skeleton components of `@trybun/ui`; neither exists.
3. The §2.9 pattern table allows horizontal scroll inside the table on tablets; §8.1 and §18.2 say the table does not scroll sideways from the tablet width on.
4. `docs/brand/README.md` still marks the token table "proposed – requires human approval", although the foundations are approved and implemented.
5. Section 11 of the earlier note names shadcn `Item`; the project chose `RowList`/`ListRow` (§18.2).
6. The §2.2 and §8.3 rules ask for keyboard shortcuts but nothing specifies the switch that WCAG 2.1.4 requires for character keys.

## 3. Practice per question

### 3.1 App shell

- **Header:** search, create, notifications, help and account in one top bar is the convention (GitHub, Jira, Plane). Atlassian's new navigation (blog 2024-12-17) keeps the top bar "dedicated to universal actions like search and create" and moved product navigation into the sidebar; it drew forum criticism 2025–2026 (anecdotal). Linear has no top bar.
- **Breadcrumbs:** GOV.UK: do not use them on flat structures, consider whether a sidebar makes them redundant, show only first and last item on phones, place them before `<main>`. NN/g (Laubheimer 2018, reviewed 2026-09-01): most useful when users arrive from outside; the current page is not a link; never a replacement for navigation.
- **Phones:** NN/g (2016, 179 users): hidden navigation was used markedly less than visible navigation; recommendation: visible navigation for 4–5 items. Plane's drawer is criticised in its tracker (#8371, #3282).
- **Landmarks:** WCAG 2.4.1 is met by landmarks or headings; APG: one banner and main, unique labels, no role word in the label (advisory).

### 3.2 View header

- **Saved views:** tabs (GitHub Projects: shared project views with an unsaved-changes dot) against a views page with favourites in the sidebar (Linear, Plane, Jira filters). No study compares them; tabs run out of room as views grow.
- **Display menu:** Linear offers layout, grouping, sub-grouping, ordering, empty groups and properties, personal by default.
- **Applied filters (Baymard, updated 2026-05-13):** 28 % of benchmarked sites show no overview of applied filters and users forget them; each filter removable, plus "Clear all".
- **Result count:** a changed count is a status message (WCAG 4.1.3).

### 3.3 List

- **Table or chip list:** Linear, Plane and GitHub use chip lists; Jira and Carbon tables. Roselli (2020): "ignore ARIA grid unless you are trying to recreate Excel"; Higley (2020): a table for reading with few actions, a grid for heavy interaction, a list when columns carry no meaning. APG grid needs author focus management and confused skilled JAWS users in informal tests.
- **Selection:** visible checkboxes (Jira, Carbon, Gmail) against hover-revealed (Plane); hover-only controls are unreachable by keyboard (TYPO3, WordPress accessibility issues; ServiceNow Horizon: controls "should always be visible").
- **Keys:** J/K and X in Linear (u); GitHub's docs list no J/K for issue lists. WCAG 2.1.4 is met for character keys that act only while the component has focus.
- **Bulk bar:** Carbon: a batch bar after selection, with Cancel and a three-state select-all.

### 3.4 Board (question 11)

- **WCAG 2.5.7 Understanding (2026-08-10):** a Kanban widget passes when an element can be selected with a tap or click and moved by an arrow button or a pop-up menu; "achieving keyboard equivalence for a dragging operation does not automatically meet this success criterion".
- **Atlassian Pragmatic drag and drop:** a "…" menu with the outcomes on every draggable item, names that include the item, a live region with old and new position, focus back to the trigger; it advises against arrow-key dragging (needs the layout in view, conflicts with screen-reader modes, many keystrokes).
- **Chrome Modern Web Guidance:** visible move controls or an actions menu are the "best default"; arrow modes optional.
- **GitHub (blog 2024-07-09):** screen-reader users found arrow keys doing screen-reader navigation instead; GitHub added a move dialog that voice-control users preferred, and kept a keyboard move mode.
- **WIP limits:** GitHub and Jira show over-limit counts visually and never block; colour alone fails 1.4.1.
- **Phones:** Jira mobile shows one column at a time.

### 3.5 Detail view (question 10)

- **Options:** full page (GitHub repository issues, Trybun); full page plus an optional non-modal peek (Linear Space, GitHub Projects side panel); peek as the default (Plane, Jira since 2026); modal.
- **Plane's peek:** URL parameter `peekId`, Escape and outside click close it and return focus to the row; no `role="dialog"` and no focus trap; full page on phones.
- **Next.js 16** intercepting and parallel routes give a peek a real URL: refresh renders the page, Back closes the peek.
- **NN/g (2017):** modals interrupt and hide context; a non-modal panel fits switching between items. APG dialog: return focus to the trigger; `aria-modal` only when the outside is really inert.
- **Criticism:** Jira users find the panel cramped and lost keyboard navigation (u) and voted for a way to turn it off (verified above).

### 3.6 Status representation (question 16)

- **Jira:** three fixed categories (To do grey, In progress blue, Done green). **Zendesk:** the portal shows three statuses mapped from more internal ones, with a separate end-user name. **JSM:** a customer-visible name per status. **GitHub:** different icons for completed and not planned. **Plane:** a free colour per state.
- **Carbon status indicators:** use at least two of colour, shape and symbol; tell statuses apart in greyscale; "more than five or six indicators can overwhelm". GitLab plans to cut 76 status tokens to 18.
- **WCAG:** a text label satisfies 1.4.1 (G14); a non-interactive badge whose text carries the status needs no 3:1 background, but its text needs 1.4.3; an interactive status control needs 3:1 for its boundary (1.4.11).

### 3.7 Empty states and loading

- **NN/g (2021):** never blank; status, learning cues and a direct path; never "No records" while loading.
- **Carbon, Primer, Atlassian:** first use, no results from filters, error; one primary action; no "Create" when filters emptied the view (Plane's flaw).
- **NN/g skeletons (2023, reviewed 2026-09-02):** nothing under 1 s; skeletons for full-page loads up to about 10 s; a spinner for one module. **Primer:** `aria-busy` on the region, one announcement per group, announce the count after filtering. GOV.UK has no loading or empty-state component.

### 3.8 Toasts and Undo

- **For Undo over confirmation:** NN/g (2018): keep confirmations for serious or irreversible actions; Linear and Gmail Undo.
- **Against actions in toasts:** O'Hara (updated 2025-05-01): the action must be available outside the toast; Roselli (updated 2026-08-21): auto-dismissal fails 2.2.1. GOV.UK uses a notification banner instead.
- **WCAG 2.2.1 Understanding:** a timer is exempt when another means of doing the same thing exists. In Trybun a field change can be reverted by choosing the previous value, and the timeline records it (own reading, not tested with assistive technology).
- **Base UI 1.9.0** (source): pauses toast timers on hover, focus and window blur; F6 reaches the viewport; the viewport is a polite live region. Base UI's own Undo example uses `timeout: 10000`.

### 3.9 Palette and shortcuts (question 18)

- **WCAG 2.1.4 Understanding:** Shift combinations such as `?` and sequences such as "G then A" are character-key shortcuts; a way to turn them off, remap them, or limit them to focus is required.
- **Products:** GitHub (`?` sheet, character keys off in Accessibility settings since 2021-11, palette key remappable), Jira (switch in the shortcuts dialog; JRACLOUD-98414 fixed 2026-07-08), Gmail (off by default). Linear and Plane: no switch found.
- **Primer:** single-character shortcuts are "the most common cause of accessibility failures"; scope keys to the focused component; `aria-keyshortcuts` and `<kbd>` hints.
- **APG combobox:** focus stays in the input, `aria-activedescendant` marks the option; do not block text-editing keys (cmdk breaks Home/End, cmdk #379). VoiceOver on Safari had `aria-activedescendant` bugs (WebKit 167671, 224582, 257273; current status unclear). Base UI Autocomplete supports groups and inline lists in a dialog.
- **GitHub** opens its palette inside the Markdown editor with Ctrl+Alt+K / Cmd+Option+K, because Ctrl+K inserts a link there – the same conflict as Trybun's §8.4.

### 3.10 Portal

- **JSM Requests:** Open/Closed filter (by resolution, with known mismatches), created by me or as participant, search. **Zendesk:** filter by several statuses. Deflection while creating is standard (JSM, Zendesk, Freshdesk, Zammad).

### 3.11 Questions 12, 13 and 15–18 of the specification

Researched after the draft by a fifth agent, because the draft's recommendations were own reasoning.

- **Person names (12):** one fixed tombstone for an erased account is universal: GitHub "ghost", GitLab "Ghost User", Jira Cloud "Former user" (JRACLOUD-72687: not always applied), Zendesk "Permanently Deleted User"; Slack shows "@deactivateduser" only after the profile is deleted. An account without a name shows an identifier: Zendesk derives a name from the e-mail address, JSM shows the e-mail of a portal-only customer (JSDCLOUD-10815). GOV.UK has no guidance. Trybun shows "Deleted user" whenever `displayName` is null (`ticket-field-panel.tsx:116`, `ticket-list-columns.tsx:99`, `activity-timeline.tsx`, `assignee-control.tsx`), although null names exist for accounts that are not anonymized (#727).
- **Confirmation dialog (13):** APG alert dialog names "action confirmation prompts"; the APG modal dialog note advises focus on the least destructive action for steps that are not easily reversible. Base UI 1.9.0 `AlertDialog` (source) sets `role="alertdialog"`, modal, no dismissal by an outside press, Escape closes, `aria-describedby` from `Description`, initial focus on the first tabbable element. Primer `ConfirmationDialog`: `alertdialog`, focus on Cancel for danger. Carbon: `role="dialog"`, Cancel focused. NN/g (2018): no default "Yes". Criticism: uneven announcement of descriptions (WebKit 262895, Firefox 2017159; JAWS reads twice per a Pega note); no source says `alertdialog` harms users.
- **Switch state text (15):** the APG switch example displays "a text equivalent of the state (on or off) … adjacent to the graphical state indicator", `aria-hidden`; Microsoft (updated 2026-09): "use the default On and Off labels when you can"; Primer ToggleSwitch has a status label; Carbon requires state text on default toggles; Apple offers system On/Off labels. NN/g (2018) warns that a single word can be taken for a label. shadcn, Base UI, Radix and Material Web show none by default. GOV.UK has no switch; a 2021 proposal (alphagov/govuk-design-system#5843) reports users with low digital confidence understood toggles.
- **Density on touch laptops (16):** Media Queries 4: `pointer` is the primary device as the browser decides, `any-pointer` the union. Firefox on Windows reports `coarse` on many touch laptops (bugs 1747942, 1949734), Chrome `fine`; Mozilla's developer calls `any-pointer` "more practical"; web.dev "Accessible tap targets" uses `any-pointer: coarse`. iPad with a trackpad does not match `pointer: fine` (WebKit 209292). WCAG 2.5.8 needs 24 px, which compact sizes meet; 44 px is Trybun's own rule. No design system found switches density by pointer automatically.
- **Reduced motion (17):** WCAG 2.3.3 (AAA) Understanding: motion animation does not include changes of colour or opacity. Apple HIG: replace x-, y- and z-axis transitions with fades; MDN's example swaps scaling for a dissolve; WebKit (Craig, 2017): "Don't Reduce Too Much". Atlassian and Primer turn all motion off. web.dev warns that a blanket `animation: none` breaks code waiting for `animationend`. `tw-animate-css` 1.4.0 and Base UI 1.9 have no reduced-motion rule.
- **Pointer cursor (18):** CSS UI 4: `pointer` indicates a link. Tailwind 4 sets `cursor: default` on buttons and documents the rule to restore `pointer` (from tailwindcss#8961); shadcn makes it opt-in (`init --pointer`, 2026-04). Primer React, GOV.UK Frontend and Atlassian's `Pressable` ship `cursor: pointer` (checked in their source or packages). Adam Silver (2016) argues for the arrow; Hidde de Vries (2016): consistency within one site matters most.
- **Gaps:** no device test on a touch laptop or an iPad with a trackpad; no screen-reader test of the alert dialog or the hidden state word; the peer-reviewed Al-Jasim and Murano (2023) study on switches could not be opened.

## 4. Disagreements

- Peek by default (Plane, Jira) against full page with an optional peek (Linear, GitHub); Jira's own users push back.
- Arrow-key moving on boards (GitHub, Primer) against a move menu only (Atlassian, Chrome guidance).
- ARIA grid for interactive lists (APG, Higley allow it) against native tables (Roselli).
- Toasts with actions: acceptable with pause and an alternative path (Base UI, WCAG 2.2.1 exemption, Vágó) against no toasts (Primer, GOV.UK, Roselli).
- Character keys on by default (GitHub, Jira) against off by default (Gmail).
- Number of status colours: Carbon's five or six against up to seven for IT domains (uxdesign.cc, u).
- Confirmation dialog role: `alertdialog` (APG, Primer, React Aria) against `dialog` (Carbon).
- Switch state text: one state word (APG example, Windows, Primer) against both words (NN/g) against none (shadcn, Base UI defaults).
- Reduced motion: fades stay (Apple, MDN, WCAG definition) against all motion off (Atlassian, Primer).
- Density media feature: `pointer` (Media Queries 4 example) against `any-pointer` (web.dev, Mozilla).

## 5. Gaps

- No assistive-technology test of the Undo toast, a non-modal Base UI dialog, or Base UI Autocomplete in VoiceOver on Safari.
- Linear's documentation returned 404 to fetches; its peek, J/K keys and status icons are known from search summaries only.
- No user study compares a peek with a full page, tabs with a views page, a chip list with a table, or numbers of status colours; the evidence is product practice and design-system guidance.
- Polaris moved its React docs to web components; its empty-state and index-table guidance was not read.

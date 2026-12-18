# Design-system layout and UX patterns in the Plane direction

|  |  |
|---|---|
| Status | `approved` |
| Created | 2026-12-09 |
| Plan task | – |
| System specification sections | §2.9, §2.14, §4.2, §5.7, §6.2, §7.4, §8.1, §8.2, §8.4, §8.5, §8.6, §13.4, §18.2, §18.5, §18.6; [`docs/brand/README.md`](../../docs/brand/README.md) |
| Related issues / PRs | #719; research [`research/2026-12-09-design-system-patterns.md`](research/2026-12-09-design-system-patterns.md) and [`research/2026-11-28-design-system-foundations.md`](research/2026-11-28-design-system-foundations.md); foundations [`implemented/2026-11-28-design-system-foundations.md`](implemented/2026-11-28-design-system-foundations.md); #635, #634, #633, #629, #628, #630, #616, #626, #608, #620, #667, #530, #411, #614, #576, #534, #532, #671, #412, #425, #423, #484, #388, #389, #483, #499, #509, #555, #490, #632, #727, #728 |

## Context

The foundations specification (#581, implemented 2026-12-07) gave Trybun the tokens of the Plane direction: neutrals, surfaces, type, radii, density, icons, status colours and motion. Its first non-goal left the layout and UX patterns to this specification: app shell, view header, list, board, detail view, command palette, empty states, and the shared components of section 11 of the research note, including one status badge for the team and the portal.

The research update [`research/2026-12-09-design-system-patterns.md`](research/2026-12-09-design-system-patterns.md) takes stock of Trybun at `affef34d` and reviews practice for each pattern. In short:

- **The structure is unchanged since the foundations.** The header's `search` and `notifications` slots are empty, the team sees all nine ticket statuses as one grey badge without an icon while the portal shows colour and icon, and empty lists give no way on (#412).
- **Twelve shared parts are still missing.** Their duplication remains: page widths written by hand in five sizes, eight standalone `<main>` shapes, 37 `w-full md:w-fit`, 29 person-name fallbacks in six wordings, five hand-written Undo toasts, two row-action menus.
- **Board, palette and shortcuts are not built** (S1-14, S2-05). The system specification already fixes much of them (§8.2, §8.4, §2.9); what it lacks is the keyboard and pointer alternative to dragging, the character-key switch WCAG 2.1.4 requires, and the visual pattern.
- **Six places of the system specification are stale or conflict** (research section 2).

## Goals

- One pattern per layout and UX question, consistent with §2.9 (phones first, 44 px, no hover-only interactions) and §13.4 (never colour alone, focus recipe), and close to the conventions users know from Plane, Linear, GitHub and Jira.
- One shared status badge for the team and the portal, with colour and icon.
- The missing shared parts in `@trybun/ui` or the feature that owns them (Rule 6, §18.2), each replacing every copy it covers.
- Every linked issue implemented, or decided in this specification.
- The stale text of the system specification corrected.

## Non-goals

- **Building the board (S1-14), the command palette with its `?` sheet and header search button (S2-05), notifications (§6.6), portal search (S2-03) and the peek.** Those features have their own plan tasks and specifications. This specification fixes the patterns they must follow ("Patterns for later tasks"), so that they do not decide them again.
- **Showing the dark theme in the application.** It keeps its own specification (foundations non-goal).
- **A user density setting and high-contrast themes** (foundations non-goal).
- **Personal saved views, the Display menu and grouping.** §8.1 specifies saved views; their placement is question 3, their building stays with the plan.
- **#389, #484 and #483.** They are fixes of refusal and rate-limit handling, not design-system patterns; each stays its own issue.

## Proposed change

The patterns below follow the maintainer's answers to the open questions and to the decisions of reviews 1–3 of the specification pull request (2026-12-09). The section has two parts: what this specification **delivers**, and the **patterns that later tasks follow** when they build their feature (S1-14 board, S2-05 palette, §6.6 notifications, personal saved views). Every catalogue pattern that changes gets an ADR, approved by the maintainer, in the pull request that changes it (Rule 12, §2.12).

### Delivered here

#### App shell

- **Side navigation:** the main destinations first; favourites come later with personal saved views (question 2).
- **Breadcrumbs** (question 2) on the pages two or more levels deep, in a `nav` labelled "Breadcrumb" before `<main>`; the current page is the last item, not a link, with `aria-current="page"`. On phones only the link to the parent shows, which is how `BackLink` looks today: `Breadcrumbs` replaces `BackLink` (one pattern, Rule 12). The trails:

  | Route | Trail |
  |---|---|
  | `/tickets/[identifier]`, `/tickets/new` | Tickets › the ticket's identifier and title / New ticket |
  | `/projects/[projectId]` | Projects › the project |
  | `/projects/[projectId]/settings` | Projects › the project › Settings |
  | `/admin/organizations/[organizationId]` | Organizations › the organization |
  | `/help/[...slug]` | Help › the topic |
  | `/portal/projects/[projectId]/tickets/new` | the project › New ticket |
  | `/portal/tickets/[identifier]` | My tickets › the ticket's identifier and title |
  | `/portal/tickets/[identifier]/resolution-confirmation` | My tickets › the ticket's identifier and title › Confirm resolution |

  The tab pages of Administration (`/admin`, `/admin/accounts`, `/admin/organizations`, `/admin/about`) are one flat level under `TabNav` and get no trail; on an organization's page "Organizations" links to its tab. The portal's project home gets no trail: `/portal` redirects to it when the person has one active project (§5.7), so a "Home" crumb would lead back to the same page.

- **Phones:** the bottom bar stays (visible navigation, NN/g); at most five items.
- **Landmarks:** the skip link and landmarks stay; the navigation label drops the role word ("Main" / „Główna").
- **#633:** the current page gets a mark that is not colour alone (an indicator bar and weight) in both navigations, also in forced colours.

#### View header and list

- **One pattern for a subset of a list kept in the URL** (review 3, maintainer): link tabs (`TabNav`, `aria-current`) through `UrlStateTabs`, a thin `TabNav` over one URL parameter. The predefined views of the ticket list, which are Base UI `Tabs` driven by the router today (`ticket-list.tsx`), become link tabs; so do Active / Archived of projects and organizations (`?state=`) and the portal's state filter. `Tabs` stay only for panels of one page (§18.2). On phones the `Select` of the views stays. #635: a disabled tab is dimmed and takes no hover (Base UI's `data-disabled`); #634: `Tabs` and `TabNav` draw the selected line with one width.
- Applied filters stay chips, each removable, plus "Clear filters"; a chip's accessible name includes field and values.
- The result count shows next to the view title and is announced politely after a change (WCAG 4.1.3).
- The table with headers stays from 768 px, cards on phones (question 4). No `role="grid"`; no inline editing in cells.
- Checkboxes stay visible; the bulk bar becomes sticky with "n selected" and "Clear selection".
- **List keys** (question 4): J/K move between the rows' title links, X toggles the row's checkbox, Enter opens – active only while focus is inside the list, so they meet WCAG 2.1.4 by scope, and they obey the character-key switch (question 8). J/K do not wrap at the ends of the list (APG).
- #629: the focus ring of `TableSortButton` is not clipped. #576: a test keeps `bg-selected` on the selected card.

#### Detail view

- The full page stays the canonical view (§8.6).
- **Property rows:** a label and a value; the value is a button that opens a searchable picker; its accessible name holds field and value ("Status: In progress"). This replaces the form-style `FieldPicker` from 768 px; bottom sheets stay on phones.
- **Timeline event** (decided by the maintainer on 2026-11-29 and confirmed in review 1): one line of an event icon, the actor in strong text, the change in muted text and the relative time, wrapping on phones – as in GitHub and Plane.

#### Status badge

- One `StatusBadge` for the team and the portal with two data maps (internal and public). Each status has a text label, an icon and a tone of the foundations' status quartets (question 9):

  | Tone | Internal statuses | Public statuses |
  |---|---|---|
  | neutral | `new`, `triage`, `rejected`, `duplicate` | `received`, `closed` |
  | info | `todo`, `in_progress`, `in_verification` | the public `in_progress` |
  | warning | `waiting_for_requester` | `awaiting_reply` |
  | success | `done` | `resolved` |

  Icons, told apart in greyscale: `new` a dashed circle, `triage` a dashed circle with a dot, `todo` an empty circle, `in_progress` a half-filled circle, `in_verification` a three-quarter circle, `waiting_for_requester` a pause in a circle, `done` a check in a circle, `rejected` a slashed circle, `duplicate` two overlapping squares. The public statuses keep the icons of today's `PublicStatusBadge`. The progress circles are own icons on Lucide's 24-unit grid and stroke. The danger tone stays free among statuses (for SLA breaches and errors).

- The badge uses the subtle fill with the text token (6.7:1 or more), so its icon passes 3:1 with it.
- It replaces the grey team badge (`ticket-list-columns.tsx`), the status text of the timeline, and `PublicStatusBadge`.
- `PriorityBadge`: label and icon; `critical` in the danger tone.
- `UserStateBadge`: one rendering of the user states in both account lists.

#### Feedback

- **`Empty`** (status and a way on) for an **empty list or view**, with three variants: first use (the create action only when permitted), no results from filters or search ("Clear filters", never "Create"), error (the existing `QueryErrorAlert`). It replaces the whole list including its headers. **`EmptyText`** stays only for a small empty section inside a page (for example "No attachments"); **`Notice`** stays for messages that are not about emptiness. The three are different problems, each with one pattern in §18.2. Closes #412.
- **`InfiniteListState`:** the first-page loading, error with retry and "Show more" of a paged list in one part. Closes #620; covers #608 (feedback while retrying) and #626 (the alert of another list at the focus move).
- **Loading** (question 10): nothing under about 1 s. Route loads show skeletons of the page's content through `loading.tsx` with `Skeleton` of `@trybun/ui`; inside lists the text status with `aria-busy` on the region stays.
- **Pending button** (review 1, Primer's pattern): `Button` gets a `pending` state – the label stays, a spinner takes the icon's place, the button is `aria-disabled`, keeps focus and is dimmed as a pending action (§18.5; 80 % for every `aria-disabled` button since the review of #741, ADR 0018), and a message ("Signing out…") is placed in one announcer with an explicit `aria-live="polite"`, rendered by the root layout (`app/layout.tsx`) from page load, so that it also works on pages without the shell (the error page, notices that replace the shell, `/invitations`) and inside modal dialogs (Base UI keeps elements with `aria-live` outside the `aria-hidden` it sets). The dimming of `LoadMore` extends to every pending button. `QueryLoadMore` keeps its §18.5 status unchanged as its only live region; only its button changes, from the "Loading…" label to "Show more" with the spinner. **Sign out in the account menu** is a menu item: the menu stays open after the choice, the item shows the spinner and is `aria-disabled`, and the message goes through the announcer (review 3, maintainer). It replaces the 15 hand-written label ternaries. Covers #425, whose expected result (the label becomes "Signing out…") this pattern replaces.
- **Undo toasts** (question 11): one `undoToast` helper; the toast stays until Undo, Close or Escape, or until the next toast replaces it ([ADR 0025](../../docs/adr/0025-undo-toast-stays-until-acted-on.md), step 4b – the 10 s with a pause first proposed here does not pause in a screen reader's browse mode, and Material 3, Carbon and React Spectrum keep an actionable toast). Each consumer has another way to the same result, which is the exemption of WCAG 2.2.1: a ticket field – choosing the previous value; archiving a project – **Unarchive** in the project's danger zone; archiving an organization – **Unarchive** on the archived organization's banner; removing a member – adding them again. A member whose e-mail address is unknown gets no Undo today (`organization-members.tsx`), and keeps none. No success toast where the change is visible in place.
- **`Timestamp`** (#616): the exact time also on focus and touch, not only in `title`; relative times update.
- **`ConfirmDialog`** (question 13) on Base UI `AlertDialog`: initial focus on Cancel, a short plain description, no closing by an outside press, and no closing while the action is pending (#616). When the element that opened it is gone (an invitation removed from the list), focus goes to the list's heading (#388, APG).

#### Shared parts

| Part | Package | Replaces |
|---|---|---|
| `PageContainer` (widths: form, reading, list) | `@trybun/ui` | hand-written page widths |
| `StandalonePage` | `features/app-shell` | 8 standalone `<main>` in 4 shapes; offers **Sign out** below **Try again** on the shell's error page when a session exists (#423) |
| `FormActions` | `@trybun/ui` | 4 identical footers, 37 `w-full md:w-fit`, `md:mt-6` |
| `PersonName` | `features/users` | 29 fallbacks in six wordings (question 12, #727) |
| `UrlStateTabs` | `features/app-shell` | two state-tab files, the router-driven `Tabs` of the ticket views; used by the portal's state filter |
| `LanguageSelect`, `TimeZonePicker` | `features/users` | two different time-zone controls |
| `SearchField` | `@trybun/ui` | 4 search fields |
| `ActionsMenu` | `@trybun/ui` | two row menus with different icons and labels |
| `Breadcrumbs` | `@trybun/ui` | `BackLink` |
| `StatusBadge`, `PriorityBadge` / `UserStateBadge` | `features/tickets` / `features/users` | above |
| `Empty`, `Skeleton`, `undoToast`, `Button` pending | `@trybun/ui` | above |
| `InfiniteListState` | `features/app-shell` | above |

#### Controls and motion

- **Person names** (question 12): an anonymized account shows "Deleted user"; an account without a name shows an identifier the viewer may see – the GitHub login of a team account to team members, or the e-mail address on the pages of accounts and members that already show it, never in a person reference (§7.4) – and "No name yet" only where none may be shown; no person shows "System". "Unknown" stays only for a filter value whose lookup has not loaded. Person references in the API carry whether the account is anonymized (`isAnonymized`, not the whole state, which customers need not know) and, for the team, the GitHub login of team accounts, so the UI never infers erasure from a missing name (#727; maintainer decisions 2026-12-10, comment on #727).
- **`Switch`** (question 15): a translated "On" / "Off" word for the current state after the control, `aria-hidden`, the label unchanged (#630).
- **Compact density** (question 16): `(width >= 80rem) and (pointer: fine) and (not (any-pointer: coarse))` instead of `(width >= 80rem) and (pointer: fine)` (#667).
- **Reduced motion** (question 17): under `prefers-reduced-motion: reduce`, zoom, slide and the switch-thumb movement stop; fades stay (#530).
- **Pointer cursor** (question 18): `cursor: pointer` on every enabled button-like control (#411).

#### Portal

- "My tickets" gets a state filter (question 14 and review 2, maintainer): the parameter `state` of `GET /api/v1/tickets` takes one value – `open` (every public status but `resolved` and `closed`), `awaiting_reply` (the public status `awaiting_reply`) or `closed` (`resolved` and `closed`); without it every ticket is listed. End users may send it with or without `involvement=mine` (the portal always sends it) and with `projectId`; `state` does not join `TEAM_TICKET_LIST_PARAMETERS` and gets its own check for team accounts; it is filtered on the server, so cursor paging stays correct, and the order of "My tickets" stays (awaiting a reply first, §5.7). Team accounts keep the status filter of §8.1 and get `422 field.unrecognized` for `state`. The name `state` avoids the public status `closed`, which means only `rejected` and `duplicate` (§4.2).
- The portal shows it as `UrlStateTabs` "All / Open / Awaiting your reply / Closed" (`?state=`).
- The portal uses the same `StatusBadge` and `Empty` as the team, at its reading density. Its root without an active project (§5.7) is an `Empty`, not a `Notice` (review 2, maintainer), whose action is **My tickets** when the person has tickets (§5.7).
- List keys and the character-key switch are for the team only; the timeline event layout applies to both, in the portal at its reading size (review 2, maintainer).

#### Character-key preference

- The switch of question 8 is a typed, non-null column of `users` (on by default), read and changed through `GET/PATCH /users/me` (§18.2). This specification adds the preference and the switch in the team's account settings (`/settings`); the list keys use it. The `?` sheet comes with the palette (S2-05).

#### Order of the implementation pull requests

Small pull requests. Each one updates the rows of "Changes to the system specification" that it makes true (Rule 8) and, where it changes a catalogue pattern, the catalogue, the reference implementation, the affected skills and its ADR approved by the maintainer (Rule 12). Each refers to #719 with `Refs`; the last one sets this specification to `implemented`, moves it to `implemented/` and carries `Closes #719` (`.ai/specs/README.md`).

1. `StatusBadge`, `PriorityBadge`, `UserStateBadge` (status icons, tones) – §4.2, §18.2.
2. `PersonName`, whether the account is anonymized in person references (#727) – §5.4, §7.4, §13.2, §18.2, glossary. Split in two pull requests: the API (2a) and `PersonName` with every fallback replaced (2b).
3. `Empty` (also the empty portal root), `InfiniteListState`, `Skeleton` with `loading.tsx` (#412, #620, #608, #626) – §18.2 (`Empty`, `EmptyText`, `Notice`, `InfiniteListState`, `Skeleton`), §18.5, §5.7 (the empty root). `InfiniteListState` composes `LoadingStatus`, `QueryErrorRetry` and `QueryLoadMore`, which keep their rows.
4. `Button` pending with the root layout's announcer, and `QueryLoadMore` (#425); `undoToast` (until acted on, ADR 0025) – §18.2, §18.5, §8.6 (2.2.1 reasoning). Its `Button` pending with the announcer comes before step 3, so that `QueryErrorRetry` can use it (maintainer, 2026-12-11): 4-pre-a – `Button` pending, `Announcer` and the label ternaries; 4-pre-b – the other pending buttons and `ConfirmDialog`.
5. `ConfirmDialog` on `AlertDialog` (#614, #388, #616) – done in S1-22 PR 2 of the [situation map](2026-12-16-user-situation-map-round-1.md) (its question 21), which changes the same component and consumers; 5b. `Timestamp` (#616) – §18.2.
6. `PageContainer`, `StandalonePage` (#423; how the error page learns of a session is decided in this pull request), `FormActions` – §18.2 (also its entry "The width of a page's content"), §18.5 (its "Content width" bullet).
7. `Breadcrumbs` replacing `BackLink`; navigation label; #633 – §2.9, §18.2, §18.6 ("Where a shared part lives").
8. Tabs (#635, #634); `UrlStateTabs` as link tabs for the ticket views and Active / Archived; `SearchField`; `ActionsMenu`; `LanguageSelect`, `TimeZonePicker` – §18.2 (`TabNav`, `UrlStateTabs`), §8.1 (views as link tabs).
9. List: result count, chips' accessible names, sticky bulk bar, list keys with the character-key preference; the command registry `lib/commands` with the scoped list keys as its first entries and the preference checked there (§18.5); #629, #576 – §8.1, §8.4, §7.4 (preference), §13.4 (2.1.4), §2.9 (table scroll), §18.5.
10. Detail view: property rows with searchable pickers; timeline event layout (team and portal) – §8.6, §18.2 (`TimelineEvent`).
11. `Switch` state word (#630), density (#667), reduced motion (#530), pointer cursor (#411) – §13.4, §18.6.
12. Portal state filter, API and UI – §5.7, §8.1.
13. What belongs to no step: the patterns for later tasks – §8.2, the board row of §2.9, the move alternative of §13.4 (2.5.7), personal saved views in §8.1, the `?` sheet and the editor key in §8.4 and §6.2, §8.5 (a search button that opens the palette), the later peek in §8.6 (#728); the stale places 1–4 and 6 of the research note; §2.14 (#671); `docs/brand/README.md`; story tests and docs #628, #499, #532. This pull request marks the specification `implemented` and closes #719.

### Patterns for later tasks

These tasks build their feature on the patterns below; this specification does not build them.

- **Header (S2-05, §6.6):** Trybun mark, a search button that opens the palette and shows its key (`Ctrl K` / `⌘K`), New ticket, notifications, help and the user menu (question 1). The search button comes with the palette, not before it; notifications with §6.6.
- **View header (S1-14, personal views):** a Display menu (group by, order, properties) and a List/Board switch come with grouping and the board; personal saved views live in a "Views" menu or page with starring into the side navigation (question 3); operators other than "is" when a user needs them.
- **Board (S1-14):**
  - Each card has one title link and a separate "…" menu button; the menu's "Move to…" lists the permitted statuses (§8.2: `rejected` and `duplicate` open their reason or link dialog). This is the single-pointer alternative WCAG 2.5.7 asks for. No arrow-key move mode and no collapsible columns (question 6).
  - After a move a polite announcement ("ERP-12 moved to In progress"). Focus goes to the card's menu button in its new column; when the card leaves the board (`rejected`, `duplicate`, or a `done` that waits for the requester's confirmation in another column), to the next card of its old column, else to that column's heading.
  - Each column is a section with a heading that holds the name, the count and the soft limit as text ("5 / 4 – over the limit"), with an icon; never colour alone.
  - Phones: one column with a visible column picker; swipe only as an extra.
- **Peek (#728, decided after the list keys are in use):** desktop only, under the media rule of compact density; a non-modal labelled dialog with its own URL (Next.js intercepting route); focus on its title; Escape back to the row; the same field panel as the page (question 5).
- **Palette and shortcuts (S2-05):** a dialog with a combobox (APG): focus stays in the input, `aria-activedescendant` marks the option, results grouped with labels, text-editing keys untouched. Opened by Ctrl/Cmd+K and the header button; inside the GFM editor, where Ctrl+K inserts a link, by Ctrl+Alt+K / Cmd+Option+K, as on GitHub (question 7). A `?` sheet lists every shortcut and holds the character-key switch; `aria-keyshortcuts` and `<kbd>` hints on actions. Character keys (single keys, `?`, sequences such as G then T) obey the switch (question 8); browser keys (Ctrl+F, Ctrl+L …) are never taken over; letters match by `event.key` and are tested with the Polish layout.

### Linked issues

| Issue | Where | Disposition |
|---|---|---|
| #633 | app shell | delivered here (step 7) |
| #635, #634 | tabs | delivered here (step 8) |
| #629, #576 | list | delivered here (step 9) |
| #412, #620, #608, #626 | feedback | delivered here (step 3) |
| #616 | `Timestamp`, `ConfirmDialog` | delivered here (step 5) |
| #425 | `Button` pending | delivered here (step 4) |
| #423 | `StandalonePage` | delivered here (step 6) |
| #614 | shared parts | delivered here (steps 5, 8) |
| #388 | `ConfirmDialog` focus | delivered here (step 5) |
| #727 | person names | delivered here (step 2) |
| #630, #667, #530, #411 | controls and motion | delivered here (step 11) |
| #628, #671, #499, #532 | story tests and docs | delivered here (step 13) |
| #534, #509 | board | stay with S1-14 |
| #728 | peek | its own issue, decided after the list keys (question 5) |
| #389, #484, #483 | refusals of a confirmation, rate-limit feedback, help reader | outside this specification: own fixes (#389 keeps its open question on `403`; #484 changes §18.5 requirements; #483 is a bug of the help reader) |
| #555, #490, #632 | – | outside this specification; linked for context |

## Changes to the system specification

| Section | Change |
|---|---|
| §2.9 | The pattern table: tables do not scroll sideways from the tablet width on (as §8.1 and §18.2); the board row names the "Move to…" menu and the column picker; breadcrumbs on deep pages |
| §2.14 | Names the touch and fractional-pixel-ratio story runs (#671) |
| §4.2 | The tone and icon of each internal and public status |
| §5.4 | `visiblePerson` returns the person reference of §7.4 (2a) |
| §5.7 | "My tickets" filters by state (All / Open / Awaiting your reply / Closed); the root without an active project is an `Empty` |
| §6.2 | The editor's link key and the palette's key inside the editor (Ctrl+Alt+K / Cmd+Option+K) |
| §7.4 | Person references carry whether the account is anonymized and, for the team, the GitHub login (2a); "Deleted user" only for anonymized accounts; the character-key preference of an account |
| §8.1 | `state` as the only filter end users may send besides `projectId`, with or without `involvement=mine`; the predefined views as link tabs; result count with its announcement; list keys; sticky bulk bar; personal saved views in a Views menu or page |
| §8.2 | The "Move to…" menu as the single-pointer alternative, the announcement, the focus after a move, the column structure and the limit as text; no arrow-key mode |
| §8.5 | A search button in the header that opens the palette with its key, instead of a search field |
| §8.4 | The key inside the editor; the palette opens from the header's search button, not a search field; the `?` sheet; the character-key switch, on by default, stored per account |
| §8.6 | Property rows with searchable pickers; the timeline event layout; internal-note tint by token names (`bg-warning-subtle`, `border-warning-border`) instead of `/NN` mixes; the later peek; the Undo toast until acted on and its WCAG 2.2.1 reasoning |
| §13.2 | Anonymization removes the name from the snapshots of activity events instead of writing "Deleted user" into them; responses mark the tombstone with `isAnonymized` (2a); the Polish tombstone is "Usunięty użytkownik" (2b) |
| §13.4 | The character-key switch (WCAG 2.1.4), the move alternative (2.5.7), reduced motion and the touch-laptop density by name |
| §18.2 | New rows: `Breadcrumbs`, `UrlStateTabs` (the one pattern for a subset of a list in the URL: the ticket views, Active / Archived and the portal state), `Empty`, `StatusBadge` (the only status rendering), `PriorityBadge`, `UserStateBadge`, `PersonName`, `PageContainer`, `StandalonePage`, `FormActions`, `SearchField`, `ActionsMenu`, `LanguageSelect`, `TimeZonePicker`, `InfiniteListState`, `Skeleton`, `undoToast`, `Button` pending; changed rows: `TabNav` (also the ticket views and Active / Archived), "The width of a page's content" (`PageContainer`), `EmptyText` (a small empty section only), `Notice` (no longer the empty portal), `TimelineEvent` (one line), `QueryLoadMore` (spinner on its button), `Timestamp`, `ConfirmDialog`; removed row: `BackLink`, also from the §18.6 list "Where a shared part lives" |
| §18.5 | Route loads with skeletons through `loading.tsx`; inside lists the text status with `aria-busy`; the pending button with the root layout's announcer and the 80 % dimming of every `aria-disabled` button (ADR 0018); `QueryLoadMore`'s button with the spinner; the Undo toast until acted on (ADR 0025); the command registry `lib/commands` with the list keys; "Content width" through `PageContainer` |
| §18.6 | The touch-target rule with the new media query; `Switch` with its state word; the pointer cursor; reduced motion |
| [`docs/brand/README.md`](../../docs/brand/README.md) | The token table is approved and implemented, not "proposed" |

New glossary terms: none.

## Open questions

Every question has an answer. Each names the options, the recommendation and its reason; the research note holds the sources. The maintainer answered all 18 on 2026-12-09, each on the recommendation.

1. **Header contents.**
   - **Options:** (a) search button, New ticket, notifications, help, user menu in the top bar (GitHub, Jira, Plane); (b) everything in the sidebar, no top bar (Linear).
   - **Recommendation: (a).** It is the convention of the category, and §2.9 already puts a search button in the header (§8.5 still says "search field" and is corrected). The search button comes with the palette (S2-05), which it opens (review 1, maintainer).
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
2. **Breadcrumbs and favourites.**
   - **Options:** (a) breadcrumbs only on pages two or more levels deep (project › ticket, settings › section), before `<main>`, the parent link only on phones; favourites when personal views exist; (b) breadcrumbs everywhere; (c) none.
   - **Recommendation: (a).** GOV.UK advises against breadcrumbs on flat structures; NN/g finds them most useful when users arrive from a link. Favourites need a consumer.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation). The trails are those of "App shell" (reviews 2 and 3).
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
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation). Review 3 (maintainer): this specification delivers the list keys; the peek gets its own issue, #728, decided once they are in use.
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
   - **Options:** (a) the tone of an internal status is the tone of its public status – neutral: `new`, `triage` / `received`; info: `todo`, `in_progress`, `in_verification` / `in_progress`; warning: `waiting_for_requester` / `awaiting_reply`; success: `done` / `resolved`; neutral: `rejected`, `duplicate` / `closed` – with an icon per internal status that tells them apart in greyscale (a dashed circle for new, a dotted circle for triage, progress circles for the active ones, a pause for waiting, a check for done, a slashed circle for rejected, two overlapping squares for duplicate); (b) Jira-like kinds with `todo` neutral; (c) a colour per status (Plane).
   - **Recommendation: (a).** A ticket has the same tone in the team app and the portal; four tones fit the approved quartets and Carbon's limit of five or six; the danger tone stays free among statuses, for SLA breaches and errors. Lucide has no progress circles, so they are drawn as own icons on Lucide's grid. Priority: label and icon, `critical` in the danger tone.
   - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation).
10. **Loading states.**
    - **Options:** (a) the text status with `aria-busy` (what is built), and §18.5 changed to say so; (b) skeletons through `loading.tsx` for route loads, text inside lists.
    - **Recommendation: (b).** NN/g recommends skeletons for full-page loads of 1–10 s, and §18.5 already asks for them; inside lists the text status stays.
    - **Answer:** (b) (maintainer, 2026-12-09, on the recommendation).
11. **Undo toasts.**
    - **Options:** (a) 10 s, pausing on hover, focus and blur, and the 2.2.1 reasoning (the same change can be undone by choosing the previous value) recorded in §8.6; (b) keep 5 s; (c) replace the toasts with an Undo on one's own last timeline event.
    - **Recommendation: (a)**, and no success toast where the change is visible in place (Primer). Base UI's own Undo example uses 10 s; the alternative path is the exemption the 2.2.1 Understanding document names.
    - **Changed in step 4b** (#719 comment 7714229232, ADR 0025): the toast stays until the person acts on it.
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
    - **Answer:** (a) (maintainer, 2026-12-09, on the recommendation). Review 2 (maintainer): the parameter is `state` with one value, and an "All" tab lists every ticket (see "Portal").
15. **`Switch` state text (#630).**
    - **Options:** (a) no state text, the unchanged label and `aria-checked` carry the state; (b) a translated "On" / "Off" word for the current state beside the control, `aria-hidden="true"`, the label unchanged.
    - **Recommendation: (b).** The APG switch example itself shows the state as text beside the control, hidden from assistive technology; Windows ("use the default On and Off labels when you can"), Primer's ToggleSwitch, Carbon's Toggle and Apple's On/Off labels agree that a visible state helps people with low vision or cognitive disabilities. NN/g warns that one word can be read as a label, which a word placed after the control and a stable label reduce. shadcn and Base UI show none, which is a default, not a recommendation.
    - **Answer:** (b) (maintainer, 2026-12-09, on the recommendation).
16. **Compact density on touch laptops (#667).**
    - **Options:** (a) keep `(width >= 80rem) and (pointer: fine)`; (b) `(width >= 80rem) and (pointer: fine) and (not (any-pointer: coarse))`: compact only when no touch screen is present.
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

- [ ] Every part of "Delivered here" is implemented as the answers decide, and every copy it covers uses it; checked in each pull request by a search for the old pattern (for example no `BackLink`, no `PublicStatusBadge`, no `displayName ??` fallback outside `PersonName`).
- [ ] Every status renders through `StatusBadge` in the team and the portal; a story test asserts a label, an icon and a tone per status, and that no two internal statuses share an icon.
- [ ] The list keys act only while focus is inside the list and stop when the character-key preference is off (component test); letters match by `event.key`, tested with Polish key values.
- [ ] The portal state filter is filtered on the server (`state`), with integration tests for each value, with `involvement=mine` and `projectId`, for paging and for the `422` of a team account.
- [ ] Every catalogue pattern changed here has an ADR approved by the maintainer (Rule 12).
- [ ] Every linked issue is closed or decided in this specification.
- [ ] The changes to the system specification are made, including the stale places 1–4 and 6 of the research note.
- [ ] Story tests cover the new parts in light, dark and forced colours, with axe.
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tour updated where relevant (Rules 3, 4).

## Changelog

- 2026-12-09 – Created as a draft with 18 open questions (#719).
- 2026-12-09 – Questions 12, 13 and 15–18 researched (research note section 3.11): 12 now has three cases, 15 now recommends the state text; #727 linked.
- 2026-12-09 – The maintainer answered all 18 questions on the recommendations; "Proposed change" follows the answers.
- 2026-12-09 – Review 1 (PR comment 7553323542): "Proposed change" split into "Delivered here" and "Patterns for later tasks", with an order of pull requests; the system-specification table completed (§2.14, §5.7, §6.2, §7.4, §18.2, §18.5, §18.6); maintainer decisions: the portal filter as an end-user API parameter, `Empty` for lists with `EmptyText` for small sections, the pending button after Primer, the timeline event layout of 2026-11-29, the search button with the palette, #423 here and #484 and #483 as own fixes; #389 moved out with them; breadcrumb trails, focus after a board move, the `new` icon, the 2.2.1 path of each Undo toast, ADRs per changed pattern and checkable acceptance criteria added.
- 2026-12-09 – Review 2 (PR comment 7553700687): each implementation step updates its own rows of the system specification, and the last one closes #719; the portal filter is the parameter `state` with one value, shown as link tabs (maintainer); the empty portal root is an `Empty` (maintainer); list keys and the switch are team-only, the timeline layout applies to both (maintainer); the §18.2 rows completed; `QueryLoadMore` keeps its status and the other pending buttons use one announcer of the shell; the organization is unarchived from its banner; no trails on the Administration tabs and the portal project home; #423's session check is decided in its pull request.
- 2026-12-09 – Review 3 (PR comment 7553905474): one pattern for a subset of a list in the URL – link tabs through `UrlStateTabs`, also for the ticket views and Active / Archived (maintainer); the peek gets its own issue #728 (maintainer); Sign out in the account menu keeps the menu open while pending (maintainer); the announcer lives in the root layout with an explicit `aria-live`; the empty portal root keeps its My tickets link (§5.7); step 13 records the patterns for later tasks and §8.5; step 9 creates `lib/commands`; `PageContainer` changes the content-width entries; `InfiniteListState` composes the existing parts.
- 2026-12-09 – Review 4 (PR comment 7554030913, APPROVE): the §8.1 row says "with or without `involvement=mine`" and names the views as link tabs; §8.4's "search field" is corrected with §8.5; step 4 names the root layout's announcer; `UrlStateTabs` once in the §18.2 row; #728 and the sections §2.14, §5.7, §6.2, §7.4, §8.5 in the header.
- 2026-12-09 – Approved: the maintainer accepted the specification and asked to merge it once CI is green.
- 2026-12-09 – Step 1 (#719): `StatusBadge`, `PriorityBadge` and `UserStateBadge` with the subtle variants of `Badge`; §4.2 and §18.2 updated.
- 2026-12-09 – Step 1, review (PR #729, review 6268212456, decisions 7564314255): the badges also where a status or a priority cannot be changed and in both timelines, so the timeline is not moved to step 10; the one shape `IconBadge` of `@trybun/ui` (Rule 6, §18.6); the icons of `done` and `triage` as §4.2 has them; the taller cards on phones accepted (#581 5d).
- 2026-12-10 – Step 2 decided by the maintainer (comment 7601903817 on #727): person references carry whether the account is anonymized, not the whole account state – named `isAnonymized` by the boolean prefix of §17 (maintainer, PR #738); team readers get the GitHub login of team accounts; person snapshots of events get both at read time; the Polish tombstone is "Usunięty użytkownik"; step 2 split into the API (2a) and `PersonName` (2b). Review of PR #738 (6289521346): events store only the shape `{ id, displayName }`, checked strictly when they are written; the account of a direct grant is a person reference; §7.4 names the records of accounts and memberships as their own shapes.
- 2026-12-11 – Step 2b (#727): `PersonName` / `usePersonName` of `features/users` name every person; the old fallbacks and their catalogue keys are gone, the texts are the namespace `personNames`; an invitation without an inviting person says it was issued by the system; the Polish tombstone is "Usunięty użytkownik" in the glossary and §13.2. The search for `displayName ??` finds only the file name of an attachment's snapshot and `accountNameOf`, the name of the own account in the user menu and the initials of its avatar – the display name, else the own address, else none: the avatar then shows an icon instead of a placeholder.
- 2026-12-11 – Step 3 decided by the maintainer (#719 comments 7614911028, 7615216659): the `Button` pending part of step 4 comes first (4-pre-a, 4-pre-b), then 3a `QueryErrorRetry` and `InfiniteListState`, 3b the lists blank while loading and #626, 3c `Empty`, 3d `Skeleton`; a button without an icon shows the spinner before its label, which stays (Primer's guidance; its code hides such a label); the announcer writes as `speak()` of `@wordpress/a11y`.
- 2026-12-11 – Step 4-pre-a (#719): `Button` pending with `pendingMessage`, `Announcer` in the root layout and `announce()`; the label ternaries of the forms replaced (those of `ConfirmDialog` follow in 4-pre-b); §18.2 and §18.5 updated.
- 2026-12-11 – Step 4-pre-a, review (PR #741, review 6296212600, decisions 7616312456): `pending` comes from the mutation's `isPending`, not `formState.isSubmitting`; every `aria-disabled` button is dimmed to 80 %, as 65 % left filled variants under 4.5:1 (ADR 0018, Show more included); no `pointer-events: none`, so a click keeps the focus; one mutation instance per action.
- 2026-12-11 – Step 4-pre-b split by the maintainer (#719 inventory 7621358996, decisions after it): 4-pre-b1 `ConfirmDialog` with `isPending` + a required `pendingMessage` and its callers (the three `confirmLabel` ternaries replaced); 4-pre-b2 the buttons whose press is the action, the ⋮ trigger of the account actions with the spinner for its changes without confirmation; the pickers and the switch that lose the focus while their change is saved go to #743; short messages, as the existing ones.
- 2026-12-11 – Step 4-pre-b2 (#719): the buttons whose press is the action are pending – archiving and unarchiving, Remove of the rows of domains, projects and members (the pressed row only), Assign to me / Unassign me, the duplicate, sharing, refusal and rejection dialogs, the comment and its edit (from the mutation, no longer `isSubmitting`), the answers to the resolution question (the pressed one), the creation of a ticket in the team and the portal form (pending until the ticket opens), the redaction, Unarchive in the banner of an archived organization, Reload and retry of a bulk change (a state of the press over the read and the change), and the ⋮ trigger of the account actions for its changes without confirmation; the §18.2 exception now names only **Show more**.
- 2026-12-12 – Step 3a (#719, research 7660839502, decisions 7660945091): `QueryErrorRetry` keeps its alert while it reads again, its button pending ("Trying again…") and taking no second press; a second failure is said again through `announce()`; a success moves the focus to what the place names (`successFocus`); `useQueryRetry` keeps the error that TanStack Query clears as a query without data is read again (#608, ADR 0019, accepted after the QA of #746 on 2026-12-13). `InfiniteListState` gives nine paged lists their states, a failed first page with **Try again**, never **Reload page**; a section keeps its heading and actions. The attachments of a ticket and the pending invitations of a project move to step 3b with #620 (maintainer, 2026-12-12), as do – already in 3b – the timeline, the revisions and redaction dialogs and the organizations of a project (#626); the alert of `QueryLoadMore` gets the same behaviour in step 4.
- 2026-12-13 – Step 3b (#719, research 7671882927, decisions 7672047508): the six lists left by 3a move to `InfiniteListState` – the timeline of a ticket and the edit history and redaction dialogs (loading status, **Try again**, never **Reload page**), the attachments of a ticket and the pending invitations of a project (prefetched on the server; when the browser reads them, the section shows its state and, once shown, its empty text – `useSectionShown`), the organizations of a project as two lists, active and archived, each with its own state and **Show more** (#626). A failed read again of the loaded pages keeps them and says above them that the list could not be refreshed, with **Try again**, said once and never as an alert, also without **Show more** (#620, ADR 0020, accepted after the QA of #747 on 2026-12-13). `QueryLoadMore` shows the error of a later page only and loses `offersReload`, `isErrorOfAnotherRead` and `errorSource`.
- 2026-12-13 – Step 3c (#719, research 7675159974, decisions 7675261533): `Empty` of `@trybun/ui` – a decorative icon in a muted tile, centred, no frame, compact – with three uses: first use (the state, what appears here, the page's create action only with the permission, `createAction`), no results (**Clear filters**, a button that resets the whole view, the search too), informational (an empty Archived tab; predefined ticket views with **Show all tickets**, #412). It replaces the whole list, a table with its headers; the focus goes to the page heading after its action; a change that leaves the ticket list or the accounts empty is said through the page announcer. The empty portal root is one `Empty` (`EmptyPortalRoot`) for the server and the browser; a new ticket without a project is a `Notice`; `EmptyText` stays for small sections (ADR 0021, accepted after the QA of #748 on 2026-12-13).
- 2026-12-13 – Step 3d (#719, research 7680729407, decisions 7680735265): `Skeleton`, `SkeletonText` (a line as high as its text style's font, half the leading as margin) and `SkeletonGroup` (revealed after about 1 s in CSS, one visually hidden "Loading the page…") in `@trybun/ui`; the page skeletons of `features/app-shell` (list, record, form); a `loading.tsx` beside each of the 13 pages that read data on the server, none for the pages that redirect or read nothing. The shapes pulse twice only without reduced motion and are outlines in forced colours; no live region, no `aria-busy`, no shape for actions. The Administrator panel checks `open_administration` in its layout, above the skeletons, to keep its `404`; a record that does not exist answers a page load with `200` and `noindex` (ADR 0022, accepted after the QA of #750 on 2026-12-14). The story tests gain a run with reduced motion. Review of #750: a page with routes below it sits with its `loading.tsx` in the route group `(index)`, so no page is wrapped by another page's skeleton (tested); the panel's layout uses `getAdministrator`; the skeletons follow each page's shape and gaps (cards of Getting started, tabs and form of project settings, `gap-8` of an organization), keep the space of an action every visitor gets, and share the layout of the team's ticket view (`TEAM_TICKET_VIEW_LAYOUT`).
- 2026-12-14 – Step 4 split by the maintainer (#719 inventory 7697517372, decisions 7697517766): 4a1 **Show more** pending, 4a2 sign-out (#425), 4b `undoToast`, then 4c (#752, feedback on navigations that change only the URL state, found in the QA of #750). Step 4a1: **Show more** is a pending `Button` while its page is read and until its press is decided – the label stays, a spinner, the announcer silent (`pendingMessage={null}`, as its status speaks) –, a read in the background only dims it; the alert of a later page stays while the page is read again and a failure with the same text is said again through `announce()`, as for **Try again** (one rule in `features/app-shell`; a press has failed again when its read ended with a new error, so a cancelled read says nothing – review of #753); the §18.2 exception for **Show more** is gone (ADR 0023, accepted after the QA of #753 on 2026-12-14).
- 2026-12-14 – Step 4a2 (#425, decisions 7703963408): **Sign out** shows that it works – `useSignOut` of `features/sessions` is pending from the press, before Auth.js has loaded, until the page has left, resets on a failure and on a return from the back-forward cache; `SignOutButton` is a pending `Button` with an alert under it on a failure; the item of the account menu is a pending `DropdownMenuItem` (`pending`, `pendingMessage`, 80 %) in the menu that stays open, with an error toast on a failure; the toast region moves into `AccountShell`, once for every page of the shell, and mounts on the first toast of the page (`toast-queued` of `@trybun/ui`) – mounted at hydration it made React report the boundary of a not-found page as an error (React error 419); a sign-out asks about unsaved text first (`confirmLeaving` of the unsaved-changes guard), and the failure toast comes from the press, once (review of #765); §18.5 states which of the two pending patterns of a menu applies. The redirect of the invitation's sign-in follows in #764.
- 2026-12-14 – #764: the sign-in that an invitation's offer opens follows the pattern of the sign-out – `useLeavingAction` of `features/app-shell` (pending from the confirmed press until the page has left, a failure said once, a reset on a return from the back-forward cache, unsaved text asked about first) is the one hook under `useSignOut` and the offer; the offer stays with the pressed way pending and the others – providers and the password form – disabled, each way disabling the others while it runs (review of #767), instead of a "Redirecting…" text in its place; a failure is said under the buttons and forgets the step kept for the return from the sign-in.
- 2026-12-14 – Step 4b (#719, research and decisions 7714229232, ADR 0025): `undoToast({ title, description?, onUndo })` of `@trybun/ui` – a success toast that stays until Undo, Close or Escape, or until the next toast of any kind replaces it (one at a time; a later change, such as **Unarchive** in a banner, never leaves a stale Undo), never on a timer; the toaster gives it the label `ui.toast.undo` and a visually hidden hint that F6 reaches it, and names the region of the toasts in the page's language; focus never moves to it, and after a keyboard Undo it moves to the next open toast or returns to where it was. The five reversible changes use it, the four copies of the label are gone, and no `actionProps` remain outside `@trybun/ui`. "No success toast where the change is visible in place" becomes step 4b2.
- 2026-12-15 – Step 4b2 decided by the maintainer (#719 research 7733205053, decisions 7733407767): no success toast where the outcome is visible in place – pickers silent, additions and removals said with `announce()`, settings forms with an inline "Saved"; no "created" toast; the bulk toast stays; a shared `CopyButton`; the portal's resolution answer inline. #775 first: the ticket's changes queued, not held (#777, ADR 0026), and the focus kept in a list after a removed row (#779, `keepFocusInList`).
- 2026-12-16 – Step 4b2a-1 (#780, ADR 0027): no toast for in-place changes of the ticket view; a decided sharing request gives the focus to the visibility field and is said; `useKeepFocusInList` in `TableBody` and the ticket cards; `useOpenerFocus` for cancelled dialogs.
- 2026-12-16 – Step 4b2a-2 (#719 decisions 7766110139, amendment 1 of ADR 0027): `SavedMessage` and `FormActions` of `@trybun/ui` with `useSavedMessage` of `lib/forms` in the three settings forms – "Saved" at Save until the first change of a value or a new save, said once, no toast, Save without changes confirmed without a request; the administration lists say additions, removals, unarchiving and account state with `announce()` instead of a toast.
- 2026-12-16 – S1-22 PR 1 of the situation map (#781, #784; ADRs 0028–0030 accepted): the map in §18.2 and §18.5; `ControlError` of `@trybun/ui`, with the error icon in `FieldError` too; one end of a stale Undo in the query client; removing a domain and revoking the Administrator role with Undo; the siblings of a pending action `aria-disabled`; the focus kept in an inline add form, with a text at its limit.
- 2026-12-17 – Step 5 split by the maintainer (question 21 of the situation map): the `ConfirmDialog` part goes into S1-22 PR 2; `Timestamp` stays as step 5b. Its decision "no closing while the action is pending" (question 13) was checked again against the libraries, which split (situation map research note §13), and kept (question 22).

# Situation map, round 1 (A–D): research and proposed patterns

- **Date:** 2026-12-16. Repository state read: `origin/main` 89f26844 (with #780), PR #781, and the rules of #782 (Rule 12 covers user situations; Rule 2 unchanged).
- **Purpose:** input for the change specification [`2026-12-16-user-situation-map-round-1.md`](../2026-12-16-user-situation-map-round-1.md) (#783). This note is not a requirement. The maintainer's decisions recorded in the specification and in ADRs 0028–0030 supersede the open decisions of this note: archiving is B2; removing an organization member or an organization's project is B2; D-B was chosen; demoting the last Project manager keeps its confirmation as an exception to D. The migration list of the specification supersedes section 7 here. Where this note says §8.5 for the ticket view's immediate saving with undo, the section is §8.6.
- **Inputs:** the audits of #783 (70 actions; the ids T/C/A/P/N/J/O/I/U/S/X used below, and the flags F1–F7 and C1–C12 of the focus audit, are those of the issue); the earlier research on #719 (comments 7733205053 and 7766110139).
- **Reliability:** the pages quoted were read in full (Primer from its design repository through `gh api`, other pages rendered as text); what was seen only as a search or fetch summary is marked so. No assistive-technology test was run.
- Notation: **Q** = verbatim quote. **OR** = own reasoning (no source found that settles it). Paths are relative to `apps/web/src/features/` unless they start with `packages/`.

---

## 0. Summary of the recommendation

One rule per question, exceptions only by a property of the place:

| Q | Pattern (recommended) | Main support | Main disagreement |
|---|---|---|---|
| A success | Say the outcome **where the person is, once, without a toast**: (1) shown at the focus → nothing more; (2) shown in place away from the focus → `announceChange()`; (3) not shown and the page stays → inline message at the control (`SavedMessage`-type, announced once); (4) the action opens what it made → new page, focus on its `h1`, no message; (5) the action leaves the page and its outcome is not shown there → an `Alert` (banner) at the top of the arrival page, focused/announced. Toasts remain only for **Undo** and for a **failure with no place on the page**. | Primer (Saving, Notification messaging flowchart, Create, Delete, Edit, Accessible notifications), GitLab Pajamas Saving, SLDS, Carbon, M3 web, NN/g, GOV.UK/MoJ notification banner | Shopify, SAP Fiori, Fluent, Atlassian, Spectrum default to toasts (none discusses redundancy) |
| A failure | **At the place of the action**: form → `FormError` (ADR 0016); dialog (also a confirmation) → **dialog stays open**, error inside it, takes focus; a control in the page (picker, switch, row button, add row, menu item, copy) → inline error at the control + `announce()`, focus stays; **no place** (Undo in a toast, account menu) → error toast that is **not timed**. | Primer flowchart + Delete + Edit, Carbon modal, NN/g error guidelines + Flaherty, GitLab, Shopify/Polaris, GOV.UK | Plane (error toast), Atlassian (persistent error flag), Fluent (assertive toast) |
| A pending | The press that sent the change is a pending `Button` (existing §18.5); a confirmation is pending in its dialog until it ends; a control that saves on selection shows its new value at once and is never `disabled` (ADR 0026 generalised), with no indicator under ~1 s. | Primer loading button / ToggleSwitch, React Aria, GitLab instant feedback, NN/g response-time limits | Primer ToggleSwitch: do not show the new state before it is saved |
| B | **Undo replaces a confirmation; a confirmation replaces Undo where the inverse cannot restore what is lost.** B1 a removal whose inverse restores everything → no confirmation, Undo. B2 a reversible change that destroys something the inverse cannot bring back (a link, a session, a token, an assignment) → confirmation naming that loss, no Undo. B3 irreversible → confirmation. B4 irreversible and removes what is inside it → typed identifier. Confirm button = verb + object ("Delete comment"); destructive style on opener and confirm for B2–B4, default style for B1. | Primer Delete, NN/g (Nielsen 2018), Raskin 2007, Carbon Remove, GitLab Destructive actions, MoJ Confirm an action | GitHub product confirms Archive with a typed name; Raskin rejects typed confirmations |
| C | Focus goes to **where the person continues**: Cancel/Escape → opener; change in place → stays (or opener when a dialog closed); the focused control leaves → the same control of the neighbouring row, else heading (`keepFocusInList`); replaced by its counterpart → counterpart; inline editor closes (Save or Cancel) → its Edit trigger; a notice replaces the control → the notice; the page changes → the new page's `h1`; outcome placed elsewhere by a confirmed dialog → that place. Never `<body>`. | WAI-ARIA APG dialog notes, Primer (Dialog, Focus management, Delete, Create, Edit), Atlassian modal, Roselli 2023, Heydon 2017, Gatsby/Fable user tests 2019 | Next/previous row (Roselli, Primer prefer previous); heading vs skip link after navigation (Sutton) |
| D | A choice that saves on selection is its own way back: **no Undo**, no confirmation (except a change that widens who can see data: Share with all customers, already confirmed); changes queue (ADR 0026) on every record; the value shows at once; failure at the field. | Primer Saving (imperative controls) + Edit, NN/g toggle switches, GitLab instant feedback, Plane | M3 ("To allow users to amend choices, display an Undo action"), Linear (Cmd+Z undoes almost everything) – current ADR 0025/§8.5 |

The D recommendation **reverses part of ADR 0025 and §8.5** (Undo of type, priority, assignee, status) and the B recommendation changes **Archive from Undo to a confirmation**. Both need an ADR and the maintainer's decision; the alternatives are kept in §4 and §5 with their support.

---

## 1. Sources and their weight

| Source | Owner / kind | Date / version | Evidence base | Read as |
|---|---|---|---|---|
| Primer Saving `content/ui-patterns/saving.mdx` | GitHub, vendor DS | last commit 2024-07-11 | own product practice | `gh api primer/design` (full source) |
| Primer Notification messaging `notification-messaging.mdx` | GitHub | 2024-12-04 | product practice; flowchart | full source |
| Primer Dialog `dialog.mdx` | GitHub | 2024-06-13 | product practice | full source |
| Primer Focus management `guides/accessibility/focus-management.mdx` | GitHub accessibility team | 2023-03-22 | a11y practice | full source |
| Primer ToggleSwitch `toggle-switch.mdx` | GitHub | 2023-10-23 | product practice | full source |
| Primer scenario patterns Delete / Create / Edit (https://primer.style/product/scenario-patterns/…) | GitHub | undated (not in `primer/design`; source not public) | product practice | rendered pages (r.jina.ai), full text |
| Primer Accessible notifications and messages | GitHub | undated | a11y audits | rendered page |
| WAI-ARIA APG Dialog (Modal) pattern | W3C | undated, © 2026 | consensus of WG | rendered page |
| NN/g: Nielsen "Confirmation Dialogs…" | NN/g (consultancy) | 2018-02-18, reviewed 2026 | usability research | rendered page |
| NN/g "Error-Message Guidelines" (author not shown in the dump) | NN/g | 2023-05-15 | research | rendered page |
| NN/g: Flaherty "Indicators, Validations, and Notifications" | NN/g | 2024-01-17 | research (field observation quoted) | rendered page |
| NN/g "Toggle-Switch Guidelines" (author not shown in the dump) | NN/g | 2018-07-29 | research | rendered page |
| NN/g: Nielsen "Response Times: 3 Important Limits"; "Progress Indicators…" | NN/g | 1993 (updated); 2014-10-26 | research (Miller 1968, Card 1991) | rendered pages |
| Aza Raskin "Never Use a Warning When you Mean Undo", A List Apart | practitioner (Humane Interface school) | 2007-07-21 | reasoning, examples | rendered page |
| Carbon Remove pattern `remove-pattern/index.mdx` | IBM, vendor DS | 2022-03-31 | product practice | full source (`gh api`) |
| Carbon Notification pattern; Modal usage | IBM | current site | product practice | rendered pages |
| GitLab Pajamas Destructive actions; Saving and feedback | GitLab, vendor DS (open source) | updated 2026-11-02; (Saving 2026-08-19 per earlier research) | product practice | rendered pages |
| Atlassian Flag; Modal dialog; Error messages | Atlassian | current site | product practice | rendered pages |
| Fluent 2 Dialog | Microsoft | current site | product practice | rendered page |
| Material 3 Snackbar, Dialogs | Google | current site | product practice | rendered pages |
| MoJ Design Patterns "Confirm an action" | UK Ministry of Justice (government) | current | "being used in several live LAA services" | rendered page |
| GOV.UK Error message; Notification banner | GDS (government, research-led) | current | user research | rendered page (+ #719 research) |
| Adrian Roselli "Where to Put Focus When Deleting a Thing" | practitioner (a11y consultant) | 2023-08-25 | audits | rendered page |
| Heydon Pickering "A Todo List", Inclusive Components | practitioner | 2017-04-07 | reasoning, SR tests | rendered page |
| Marcy Sutton "What we learned from user testing of accessible client-side routing techniques" (Gatsby blog) | practitioner/framework vendor | 2019-07-11 (with later note) | 5 sessions with disabled users (Fable) | rendered page |
| Next.js `layout-router.tsx` (canary) and Accessibility doc | Vercel | read 2026-12-16; doc 2024-11-06 | code | `gh api`, rendered doc |
| Linear changelog "Undo actions" | Linear (product) | 2020-10-07 | product | WebFetch summary only |
| GitHub Docs "Archiving repositories" | GitHub (product) | current | product | WebFetch summary |
| Plane `apps/web/components/issues/issue-detail/root.tsx` | open-source product | commit 2026-11-02 | code | from #719 research (verified then) |

Independence: Primer, Carbon, GitLab, Atlassian, M3, Fluent are separate vendors; NN/g, GOV.UK/MoJ, W3C APG and the practitioners are independent of them. Primer's scenario pages, Saving and Notification messaging are one source (one team) and are counted once per claim.

---

## 2. Question A – feedback after an action

### 2.1 User situations and places (from the audit)

| Id | Situation (what the person needs to learn) | Places on `main` (audit id, file) |
|---|---|---|
| A1 | My choice is shown on the control I am on | T1–T3, T5, T9, P2, J3, T19 |
| A2 | My change is shown in place, but not where my focus is (row added/removed, state changed, banner gone, comment appeared, Undo done) | add: O3, O5, O7, O8, J6, J7, I1, C1; remove: O4, O6, O9, J5, I4, A3, C3, A2; state: J11, O13, U1, U2, T4; decided request: T10–T12; Undo performed: J10, O10, O12, ticket Undos |
| A3 | My change is not shown on the page I stay on | settings forms J2, O2, U3; copy T15, I5; status Done turned into "waiting for requester" T6; bulk T16–T18 |
| A4 | My action opens what I made | P1, N1, J1, O1 |
| A5 | My action leaves the page and the page I land on does not show the outcome | J12, O14 |
| A6 | My control is replaced by a notice | P3, P4, X1; issued invitation J8/I2 (link in place) |
| A7 | My change was refused (failure) | forms: FE everywhere; dialogs: C10 (four variants); controls: toast✗ (ticket fields, removes, role, timeline, bulk, O5); no place: U4, S1, Undo failures |
| A8 | My change is under way (pending) | PB/CD (most), none (A1), `disabled` T16, T17, T19, J4 without pending |
| A9 | An inline editor saved and closed | T13, T14, C2 |

### 2.2 Established practice

**Success – no message where the outcome is visible; a message at the place where it is not.**
- Primer Notification messaging (flowchart, `notification-messaging.mdx`): Q "Is the success of the action evident on the page? If yes, Additional visual messaging not needed, but state must be conveyed to screen reader users. If no, Is the action a results of pressing a save or submit button? If no, display success in a banner or inline messaging on the page in a logical place. Link to newly created item if needed. If yes, Does pressing the save or submit button take you to a different page? If yes, Is success is not evident from the change in URL, display a banner indicating the success. If no, Display inline message in close proximity to the save button." https://primer.style/product/ui-patterns/notification-messaging/
- Same page: Q "Examples where a success message is **not** needed: Saving the comment edit or title edit of an Issue, where the success is indicated by the return to the updated comment or title in non-edit mode. Creating a single new issue, where a user is brought to the newly created issue page upon successful creation." Examples where it is needed: Q "Copy button, the copy to clipboard action was successful. Creating multiple new issues."
- Primer Delete: Q "Don't add a visible success banner by default. The item disappearing or the redirect is usually signal enough … Always announce the result to screen readers through a live region." https://primer.style/product/scenario-patterns/delete/
- Primer Create: Q "Don't add a success banner when the result is visible. When it isn't, use an InlineMessage if people stay on the page or a Banner after a redirect … and announce the result to screen readers through a live region." https://primer.style/product/scenario-patterns/create/
- Primer Edit: Q "Show the updated content as the confirmation, and add a separate message only when the result isn't visible" and Don't: Q "Rely on the editor closing as the only signal. It communicates nothing to someone using a screen reader." https://primer.style/product/scenario-patterns/edit/
- Primer Accessible notifications: Q "Toasts pose significant accessibility concerns and are not recommended for use." Q "Successfully-completed complex actions … Using banners to provide a summary of what was performed … Note that both approaches persist feedback information and do not auto-dismiss it." https://primer.style/accessibility/patterns/accessible-notifications-and-messages/
- GitLab Pajamas Saving and feedback: Q "Confirm the result in the least disruptive way: if the change is already visible on the page, no confirmation is needed; otherwise prefer an inline confirmation near the save control, such as a brief saved state on the button. A toast saying `Changes saved` is also acceptable when the result isn't otherwise visible, but it must not carry actions." https://design.gitlab.com/patterns/saving-and-feedback/
- Carbon Notification pattern: Q "[Toasts] are more disruptive than inline notifications and are best used with system-generated messages that do not correspond to a specific section of the UI." https://carbondesignsystem.com/patterns/notification-pattern/
- From #719 research (verified 2026-12-15, quotes re-used): SLDS 2 Q "Don't use toasts for situations where feedback isn't critical or can be delivered inline."; M3 snackbar web Q "Information in auto-dismissing snackbars must also be communicated using another accessible method inline or near the action that triggered the snackbar." (re-confirmed in today's M3 dump); Heydon Pickering Q "adding the item to the list and revealing a status message at the same time would be to pull the user's attention in two directions."
- MoJ "Confirm an action": Q "The notification banner tells the user what effect the action has had. If the action does not need a confirmation screen, this notification is shown immediately after the action." https://design-patterns.service.justice.gov.uk/patterns/confirm-an-action/ (page-based services: the banner is on the next page).
- **Counter-position** (#719 research): Shopify App design Q "Avoid using banners to show success messages for actions that merchants have completed. For user-initiated feedback, use success toasts instead."; SAP Fiori Q "always navigate first, and then show the message toast on the target page."; Fluent, Atlassian Flag, Spectrum use toasts by default. None discusses a result already visible.

**After a navigation.**
- Primer Create: Q "After a soft navigation to a page form, focus the closest heading rather than a field; a hard navigation needs no focus management."
- Next.js App Router leaves focus alone: `layout-router.tsx` (canary, read 2026-12-16) Q "This handler intentionally leaves focus untouched; resetting focus on navigation is deferred." and the docs Q "Next.js includes a route announcer by default … looks for the page name to announce by first inspecting `document.title`, then the `<h1>` element, and finally the URL pathname." https://nextjs.org/docs/architecture/accessibility (updated 2024-11-06). So nothing in Next.js places the focus after `router.push`; Trybun must.
- Sutton/Gatsby user tests (5 sessions, Fable, 2019): recommended Q "Focusing this skip link when a user completes an action that triggers a route change" with a later note Q "Including an ARIA Live Region to make an announcement on route change would notify screen reader users and keep skip link text clear." https://www.gatsbyjs.com/blog/2019-07-11-user-testing-accessible-client-routing/ – **disagrees with Primer** (heading). See §4.

**Failure.**
- Primer Accessible notifications: Q "**Always: Announce results of unsuccess user actions** — Give feedback about a failure state directly following a user action."
- Primer flowchart (failure branch, `notification-messaging.mdx`): Q "If no, was the action triggered from choices in a dialog? If no, Banner or inline message closest to the part of the UI that makes logical sense. If yes, Is the error after an action that takes a long time to complete? If no, don't close the dialog until the action completes. If it failed, use a banner at the top of the dialog."
- Primer Delete: Q "When a deletion fails, keep the dialog open and show a Banner `variant="critical"` inside it so people can retry without losing context."
- Primer Edit: Q "show a failed save in place with a Banner variant="critical" or an InlineMessage. Move focus to the first invalid field, or to the message when no single field is at fault."
- Primer Notification messaging, Inside a dialog: Q "Prioritize showing messaging _inside_ the Dialog after an action rather than closing the Dialog and showing a banner within the page."
- Carbon Modal: Q "Validate a user's entries before the modal is closed. If any entry is invalid then the modal should remain open … If the data was not able to be submitted due to server-side issues, an inline notification should appear." https://carbondesignsystem.com/components/modal/usage/
- NN/g Error-Message Guidelines (2023): Q "**Display the error message close to the error's source.** Reduce cognitive load by displaying an error indicator adjacent to the interface where the error occurred." https://www.nngroup.com/articles/error-message-guidelines/
- NN/g Flaherty (2024): Q "a toast …, while appropriate for passive notifications, would be a bad way to implement an error message, be it validation or otherwise. In fact, one of our mobile users spent 5 minutes waiting for some content to load only because she hadn't notice the little error message presented at the bottom of the screen that quickly faded away after 5 seconds." https://www.nngroup.com/articles/indicators-validations-notifications/
- GitLab Saving: Q "If a change fails to auto-save, inform the user with an inline alert … Keep the alert visible until the changes are successfully saved. This is an error, so it belongs in an alert rather than a toast, which auto-dismisses and cannot carry the retry action."
- Shopify (#719): Q "Avoid toasts for error messages, except for persistent errors such as connection errors."
- GOV.UK Error message: Q "Show an error message next to the field and in the Error summary component when there is a validation error." https://design-system.service.gov.uk/components/error-message/ (GOV.UK has no toast at all.)
- **Counter-position:** Atlassian Flag keeps errors in flags but never timed: Q "Never use auto dismiss flags for any critical warning or error messages, or anything else where it's important that people don't miss the message." https://atlassian.design/components/flag/usage ; Plane shows an error toast for a failed property change (#719 research, code 2026-11-02).
- Trybun today: error toasts close after 5 s (ADR 0025: "Toasts without an action keep closing after 5 s") – the exact case NN/g observed failing.

**Pending.**
- Existing §18.5 pending `Button` (Primer loading Button). Primer Create: Q "Avoid: Leave the submit button unchanged while the item is being created, so it looks like nothing happened." (via WebFetch summary; the full text dump has "Show its loading state while creation is in flight").
- Primer ToggleSwitch: Q "When a toggle switch is waiting for something to load before toggling, a loading indicator should be displayed. The switch should not prematurely toggle from "on" to "off". Wait until loading is complete before showing a change." (`toggle-switch.mdx`)
- GitLab Instant feedback: Q "we show the expected result of a successfully saved change even before that change has actually been saved … An example of a case when a successful result is expected is changing the assignee on an issue. The new information should be reflected in the UI immediately but we should also indicate that there's background activity for actually saving the change. To do that, we should combine a change in the new information's opacity and the use of a spinner."
- NN/g Response Times: Q "**1.0 second** is about the limit for the **user's flow of thought** to stay uninterrupted … Normally, no special feedback is necessary during delays of more than 0.1 but less than 1.0 second". Progress Indicators (2014): Q "For anything that takes less than 1 second to load, it is distracting to use a looped animation". https://www.nngroup.com/articles/response-times-3-important-limits/ , https://www.nngroup.com/articles/progress-indicators/
- Roselli (2023): Q "If for some reason you are forced to disable controls, then this post applies as if the disabled control were deleted. Also, don't disable controls." https://adrianroselli.com/2023/08/where-to-put-focus-when-deleting-a-thing.html

**Wording and live regions.**
- Heydon: visually hidden `role="status"` saying "[item] added." / "[item] deleted." (#719 research). Polaris (archived): Q "noun + verb", Do "Product updated", Don't "…successfully updated"; SAP Q "Do not use the word "successfully"" (#719). Atlassian Error messages: Q "Include: the reason for the error and the problem, how someone should act and what happens if they don't act." and Q "Avoid using "please" and "sorry"." https://atlassian.design/foundations/content/designing-messages/error-messages
- Live regions: O'Hara and Roselli (regions must exist before their text), Soueidan Q "A good practice is to have only two live regions on the page: one assertive region and one polite region" (#719 / the research of step 4b2a-2 of #719 (comment 7766110139), verified 2026-12-16). Trybun has one polite `Announcer` (§18.5); errors in forms reach SR by focus (ADR 0016).

### 2.3 Options for one general pattern

| Option | Description | Support | Against |
|---|---|---|---|
| A-1 **Place-based** (recommended) | Success: by what the person can see (A1 nothing; A2 `announceChange`; A3 inline message at the control; A4 new page, focus `h1`; A5 banner on arrival page). Failure: at the place of the action; dialogs stay open. Toast only for Undo and failures without a place, never timed for errors. | Primer (6 pages), GitLab, Carbon, SLDS, M3 web, NN/g (3 articles), GOV.UK/MoJ, Heydon | Shopify, SAP, Fluent, Atlassian, Spectrum (toast default) |
| A-2 Toast-based | Every non-form outcome and failure as a toast (the pre-#719 state, Shopify/SAP model) | Shopify, SAP, Fluent, Atlassian, Spectrum | Already rejected by ADR 0027; Primer a11y list (2.2.1, 1.3.2, 4.1.3, proximity); NN/g |
| A-3 Hybrid as today | ADR 0027 success rules, but failures of non-form actions stay toasts and confirmations close/stay case by case | current `main` + #781 | the audit's splits C10, E1, item 7, 13, 14 come from it; error toast after 5 s fails NN/g's observed case |

**Recommendation: A-1.** It is ADR 0027 completed for the cases it did not decide (failure, dialogs, navigation, banner after redirect, inline editors), using the same criterion ("can the person see the outcome where they are?"). A-3 is the source of most #783 A-splits.

Own reasoning marked in A-1:
- **OR**: a failure at a control is an inline error text linked to the control (`aria-describedby`), said once with `announce()` because it does not take the focus; it clears at the next change of that control or a new press (mirrors `useSavedMessage`; Gutenberg evidence in the research of step 4b2a-2 of #719 (comment 7766110139) §4 is for "Saved", not errors).
- **OR**: errors use the same polite `Announcer` (one region, §18.5) and not a second assertive region; Soueidan's two-region practice is the alternative. Reason: the failure follows the person's own press at once, nothing competes.
- **OR**: delete-and-leave (A5) uses the existing `Alert` of `@trybun/ui` (`role="status"`, rendered with the page) as Primer's "Banner after a redirect" / GOV.UK green banner, removed on the next navigation. Note `Alert` renders `role="status"` with its text – an injected region (ARIA22 caveat in the research of step 4b2a-2 of #719 (comment 7766110139) §5); the arrival-page banner should instead be focused (`moveFocusTo`, as GOV.UK does with `role="alert"` on load) or rendered without a role and announced through `announce()`. To be checked by a screen reader in QA.
- **OR**: bulk change (T16–T18) is A3 with a count: the result is said inline at the bulk bar's place ("5 tickets changed"), persistent until the next selection (Primer "banner summary … do not auto-dismiss"), partial failures keep the result dialog. Marigold/SAP use a toast with the count – disagreement (#719 §Q7).

### 2.4 Map rows (A)

| Situation | Success | Failure | Pending | Announcement |
|---|---|---|---|---|
| A1 choice shown on the focused control | nothing (trigger names value) | value returns to server value; inline error at the field | value shows at once; queued; no `disabled`; spinner only if > ~1 s (OR) | none on success; failure via `announce()` |
| A2 shown in place, away from focus | nothing visible | at the control (row/form/dialog) | pending `Button` / pending confirmation | `announceChange("<object> <past participle>")`, also after Undo |
| A3 not shown, page stays | inline message at the control (`SavedMessage` for Save; "Copied" for copy; an explanation under Status for T6; count at the bulk bar) | at the control | pending `Button` | the inline message says itself once |
| A4 opens what I made | the new page; no toast | `FormError` in the form/dialog that stays | `isPending ‖ isSuccess` (existing) | route announcer + focus on `h1` |
| A5 leaves, outcome not shown | `Alert` banner at the top of the arrival page | dialog stays open, error inside | pending confirmation until left | banner focused or announced (OR) |
| A6 control replaced by a notice | the notice | at the control (before it leaves) | pending `Button` | focus on the notice (C) |
| A7 failure | – | form → `FormError`; dialog → error inside, stays open, focus to it; control → inline + `announce()`; no place → error toast, not timed | – | by focus or `announce()` |
| A9 inline editor saved | the updated content | editor stays open, `FormError` | pending Save | `announceChange("<Title> saved")` – Primer Edit Don't (OR for wording) |
| Undo performed | the restored state | persistent error toast (no place) | Undo disabled while toast leaves (existing) | `announceChange("<object> restored")` (OR wording) – one rule for every Undo |

---

## 3. Question B – removing and destroying

### 3.1 Places (focus audit §2.1 + audit-feedback)

Undo, no confirmation: Archive project (J9), Archive organization (O11), Remove organization member (O9); ticket fields (see D). Confirmation: Remove project member (J5), Demote last PM (J4), Revoke invitation (I4), Copy new link (I3), Deactivate / Revoke admin (U2), Delete comment (C3), Delete attachment (A3), Redact (C4), Delete project (typed key, J12), Delete organization (no typed name, O14), Share with all customers (T10, raw `Dialog`). Neither: Remove domain (O4), Remove organization's project (O6), Remove member without e-mail (O9 branch), remove draft file (A2), Unarchive (J11, O13).

Facts from the spec that decide reversibility (§7, read on `origin/main`):
- Project member removal Q "unassigns them from the project's open tickets … keeps the tickets of a person added back meanwhile from the next batch on" (§7.4 l.91) – Undo cannot restore assignments already removed.
- Q "Archiving a project or an organization and deactivating an account revoke their pending invitations." (§7.4 l.138) – Unarchive cannot restore the links.
- Deactivation Q "immediately ends all sessions … revokes its pending invitations and revokes all API tokens" (§7.4 l.87).
- Domains: Q "adding or removing a domain later never moves existing users." (§7.3 l.48) – fully reversible.
- Deleting is allowed only without tickets; Q "Deleting an organization removes its domains, project access and memberships" (§7.3 l.55).

### 3.2 Established practice

- Primer Delete: Q "Match the amount of friction to the blast radius. Use type-to-confirm for org-wide or repo-wide impact, a simple dialog for single resources, and no confirmation for reversible actions." Q "An undo protects someone who makes a mistake without interrupting someone who doesn't. A confirmation dialog interrupts everyone, and people dismiss it out of habit." Q "Don't: Wrap a routine reversible action, like removing a label, in a confirmation dialog." Q "Name what's affected and whether it's permanent". Q "Label the confirm button with the action, like "Delete repository", so it reads clearly out of context. … Don't: Use "Yes", "OK", or "Confirm"." Q "Say "Remove" when the thing still exists elsewhere, and "Delete" when it's permanently destroyed." Q "Use ActionList.Item `variant="danger"` for delete options in menus" and Q "Use Button `variant="danger"` for the confirm button". Q "Place high-impact deletions in a danger zone within settings". Q "For high-value resources with dependencies, offer a reversible "Disable" step alongside permanent "Delete"."
- Primer Saving: Q "Before submitting a form with potentially destructive consequences (for example, delete a repository), ask the user to confirm they want to submit the form. For risky changes, provide a way to undo those changes after saving."
- NN/g (Nielsen 2018): Q "Use a confirmation dialog before committing to **actions with serious consequences** — such as destroying users' work or costing large amounts of money. In particular, consider a confirmation dialog before actions that cannot be undone." Q "Do not use confirmation dialogs for **routine actions**." Q "use buttons labeled _Delete file_ and _Keep file_." Q "For particularly dangerous operations, require a **nonstandard action** … type a word into a box … reserved for the most dangerous and rare actions". Q "do go to great lengths to provide **undo**". https://www.nngroup.com/articles/confirmation-dialog/
- Raskin (2007): Q "**Never use a warning when you mean undo**." – and against typed confirmations: Q "It causes us to concentrate on the unhabitual-task at hand and not on whether we want to be throwing away our work." https://alistapart.com/article/neveruseawarning/
- Carbon Remove (2022): table Q "Delete | High impact | Action can't be reversed and causes significant loss. The user types the resource name into the modal to confirm deletion." / Q "Low impact | Action is reversible or very low impact. A confirmation modal may not be required." Q "As removing does not destroy an asset, typically user confirmation is not required." Counter-weight in the same page: Q "Requiring the user to confirm deletion is generally recommended. However, in low impact situations, or when an 'undo' option is available, user confirmation may not be required."
- GitLab Destructive actions (2026-11-02): Q "If a destructive action is difficult to undo or data will be lost permanently, strongly consider implementing a modal" ; Q "Require input confirmation of the deleted object's name when the action removes additional resources within. For example, when deleting a project." ; Low severity: Q "The destructive action can easily be undone and no actual data is lost. Consider adding no friction at all … These kinds of destructive actions can be exempt of using the danger button variant and use the default variant instead." Its example labels: "Yes, delete project" / "Cancel, keep project" (example only, not a rule).
- GitLab Saving: Q "If the user needs to undo a recent change, provide a persistent inline control next to the change, not an action inside a toast" – disagreement with Trybun's Undo toast (ADR 0025 made it persistent and F6-reachable, which answers the "before the toast dismisses" part).
- MoJ: Q "Not all actions need a 'confirm an action' pattern. Use it when: the action cannot be undone; the consequences of the action need to be called out to the user; some users need to provide further information about the action".
- Carbon Modal: Q "Both the title and the button should reflect the action that will occur. If the action is destructive or irreversible, then use a transactional danger modal." Atlassian Modal: Q "a modal with the title 'Fork <repository name>' should have a button labeled 'Fork repository'." Fluent Dialog: Q "Alert dialogs are forceful interruptions. Use them only in cases of potential loss, like unsaved changes or confirming destructive actions."
- APG: Q "If a dialog contains the final step in a process that is not easily reversible, such as deleting data …, it may be advisable to set focus on the least destructive action".
- **Product counter-example:** GitHub archives a repository after typing its name (Docs "Archiving repositories": "Under "Danger Zone", click Archive this repository … type the name … Click I understand the consequences, archive this repository" – WebFetch summary) and unarchives the same way, against its own Primer Delete guidance for reversible actions. GitHub's archive makes the repository read-only for everyone, as Trybun's does.

### 3.3 Options

| Option | Rule | Support | Effect on Trybun |
|---|---|---|---|
| B-1 Literal Rule 2 | Every reversible removal gets Undo, never a confirmation; confirm only what cannot be reversed at all | Raskin; Primer "no confirmation for reversible actions" | Project member, revoke admin, deactivate, archive → Undo; but Undo would not restore unassigned tickets, revoked links, sessions or tokens: a silent loss (NN/g "serious consequences") |
| B-2 **Undo replaces a confirmation; a confirmation where the inverse cannot restore what is lost** (recommended) | B1 inverse restores everything → no confirmation, Undo (toast, ADR 0025); B2 reversible but destroys something the inverse cannot bring back (a link someone holds, sessions, tokens, assignments) → confirmation naming that loss, no Undo; B3 irreversible → confirmation; B4 irreversible and removes resources inside it → typed identifier | Primer Delete (blast radius; consequences clear), NN/g, Carbon, GitLab (severity by "data will be lost"), MoJ ("consequences … need to be called out") | see migration §7 |
| B-3 Confirm all removals (Carbon's "generally recommended") | | Carbon (partly), GitHub product | against Rule 2, Primer, NN/g "routine actions", Raskin |

**Recommendation: B-2.** It is the reading of Rule 2 that the sources share ("offer Undo instead" of a confirmation – where Undo really undoes), and it gives each current outlier a property-based answer. Remaining exceptions are by property only.

Decisions inside B-2 (each supported or marked):
- **Typed identifier (B4)** for both record deletions: both remove resources inside them (organization: domains, project access, memberships; project: memberships and settings) – GitLab's criterion. Organization deletion gains it (C7). Raskin's criticism is noted; NN/g, Carbon, GitLab, Primer, GitHub all use typed confirmation for this case.
- **Confirm button = verb + object noun**, not the name: "Delete comment", "Delete attachment", "Remove member", "Revoke invitation", "Deactivate account", "Archive project", "Delete organization" (Primer, NN/g, Atlassian, Carbon "Both the title and the button should reflect the action"). Cancel stays "Cancel" (D1 of the focus audit: consistent everywhere; NN/g's "Keep file" is the alternative – disagreement noted). Closes C8.
- **Style**: B2–B4 → opener and confirm `destructive` (Primer danger on menu item and confirm); B1 → default/outline, no danger (GitLab low severity). Closes C9. **OR** for putting B2 openers in danger style (no source distinguishes B2).
- **"Remove" vs "Delete"** as Primer/Carbon define it – already the case in Trybun's labels.
- **Danger zone** holds the record-level actions with consequences for everyone (archive, delete), not "actions that cannot be undone" – fixes the §18.2/`DangerAction` contradiction R1/C4 (Primer "danger zone within settings"; GitHub Danger Zone holds archive). The inverse (Unarchive) belongs where the archived state is explained – the banner – for both projects and organizations (OR; GitHub keeps Unarchive in the Danger Zone; this is round 2 H material, listed for completeness).
- **Archive → B2** (revokes pending invitations; read-only for everyone). **Alternative kept for the maintainer:** keep Undo (Rule 2 literal, Primer) and accept that Undo does not restore revoked links. Support for confirming: GitHub's own product (typed), NN/g serious consequences, consistency with Deactivate (§7.4 confirms for the same kind of loss). **Open decision.**
- **Revoke Administrator role → B1** (nothing lost that Grant does not restore, as far as §7.4 says) → Undo, no confirmation. **Ask the maintainer** whether there is an effect not written in §7.4 (Rule 12: "where it is unclear … the agent asks").
- **Organization member without an e-mail address**: the way back (Add member by e-mail) does not exist for them, so the removal is irreversible in the UI → B3 confirmation (OR; **ask the maintainer**).
- **Removing a draft attachment (A2)**: part of editing unsent text, like deleting typed characters → neither, no announcement beyond the list change (OR).
- **Share with all customers**: a confirmation by the "consequences need to be called out" property (who can see data widens; GitLab: Q "Auto-saving shouldn't be applied to data that might have financial, security, or privacy impacts, example: … changing the confidentiality of an issue.") – it should use `ConfirmDialog` with the A7 error slot (D5).
- **A confirmation that fails stays open** with the error inside (A7); the invitation exception (close when retry cannot help, §7.4 l.146) becomes "stays open, says why, offers only Close" (OR) so one rule holds – spec change.

### 3.4 Map rows (B)

| Situation | Confirm / Undo | Opener / confirm style | Success | Failure | Focus |
|---|---|---|---|---|---|
| B1 removal fully reversible (org member, domain, organization's project, revoke admin) | Undo toast, no confirmation | default / – | row leaves, `undoToast` (title names it) | inline at the row + `announce()` | `keepFocusInList` |
| B2 reversible, loss the inverse cannot restore (project member, deactivate, revoke invitation, new link, archive*) | `ConfirmDialog` naming the loss, no Undo | destructive / destructive | as A2 (`announceChange`) | stays open, error inside | C rules |
| B3 irreversible in place (comment, attachment, redact, org member without e-mail*) | `ConfirmDialog` / form dialog | destructive / destructive | `announceChange("Comment deleted")` | stays open, error inside | `keepFocusInList` (timeline and attachments included) |
| B4 irreversible, removes what is inside, leaves the page (project, organization) | `ConfirmDialog` + typed identifier | destructive / destructive | arrival page banner (A5) | stays open, error inside | arrival page `h1` |
| warning confirmation, not destructive (demote last PM) | `ConfirmDialog`, not destructive | default / default | as A1/A2 | stays open, error inside | opener |

(* = open decision.)

---

## 4. Question C – where the focus goes after an action

### 4.1 Places (focus audit §1.2)

Dialog cancel/Escape (all CDs; attachments outlier F1); confirmed removal (RowList ok; attachments heading; comment → body F3); inline editor close (title ok; description, comment → body F2); counterpart (Unarchive→Archive ok; Archive → nothing F4); banner leaves (ok); notice replaces control (X1, P3, P4 → body); navigation (J1, O1, J12, O14, P1, N1 – nothing placed, F7); shared-request decided (ok, local `focusAfter` F6); last row gone (local copy F5); disabled pending controls (T16, T19, O5 → body).

### 4.2 Established practice

- APG Dialog (Modal): Q "When a dialog closes, focus returns to the element that invoked the dialog unless either: The invoking element no longer exists. Then, focus is set on another element that provides logical work flow. The work flow design includes the following conditions that can occasionally make focusing a different element a more logical choice: It is very unlikely users need to immediately re-invoke the dialog. The task completed in the dialog is directly related to a subsequent step in the work flow." Example: after Add Rows Q "focus is placed in the first cell of the first new row." https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
- Primer Dialog: Q "Pressing `Esc` must dismiss a dialog, also returning focus to the **trigger** that opened it." Q "In cases where the original trigger element that opened the dialog is not present in the page any more … you will need to explicitly handle which element will receive focus" (`dialog.mdx`). Atlassian Modal: Q "When the modal is closed, focus should return to the element that triggered the modal." Fluent Dialog similar for opening.
- Primer Focus management: Q "focus is never lost (for example: when deleting a comment, focus is returned to a logical place)"; Q "if deleting a comment within a thread, move the focus to either a "write comment" input if one exists, or the menu of the next comment. If there is no other comment, use the previous comment." Q "When adding content to the page, focus should move to the first item that is added, unless a more logical spot is determined." (`focus-management.mdx`)
- Primer Delete: Q "Prefer the previous equivalent control because it keeps people near known context. If there isn't one, move focus to the grouping container, list heading, or another stable parent with a useful accessible name and role."
- Roselli (2023): Q "When deleting something you should generally move focus to the prior equivalent control or its grouping container." Q "Be careful dropping users onto "delete" buttons. There is a risk a user may double-tap the Enter key. If you are not forcing a user to confirm a deletion, then you may want to add that feature." Q "If you are adding things, put the focus on the analogous added control or grouping container."
- Heydon (2017): Q "Some flip out completely and default to focusing the outer document — meaning keyboard users have to crawl through the DOM back to where the removed element was." (focus the list heading, then announce).
- Quesenbery (WebAIM list 2015, via #719 research): Q "Typically, this should be either the item above or below the one just deleted."
- Primer Edit: Q "Move it into the field for an inline edit, leave Dialog to place its own, and return it to the trigger on close." and Q "cancel on Escape as well, returning focus to the trigger to match the Escape behavior of dialogs and overlays."
- Primer Create (navigation): Q "After a soft navigation to a page form, focus the closest heading rather than a field"; Q "When creation happens in place, move focus to the new item."
- Sutton/Gatsby: focus a small skip link after a route change + live announcement (above). Next.js: focus untouched (above).

### 4.3 Options and recommendation

One rule: **the focus goes to where the person continues; never to `<body>`.** Concretely (map rows below). Choices with disagreement:
1. **Row removed: next or previous?** Primer and Roselli prefer the previous; Primer's own Focus-management guide and Arizona (search summary) say next; Quesenbery either. Trybun decided "the same control of the row that takes its place" (#779, `keepFocusInList`). **Keep** – consistent across the app already, supported by Primer focus-management and Quesenbery; note Roselli's double-Enter risk, which matters only for removals without confirmation – these are B1 with Undo, so an accidental second removal is undoable.
2. **After a navigation: heading or skip link?** Primer (heading) vs Sutton's user tests (skip link + announcement). **Recommend the `h1`** via `moveFocusTo` (ADR 0024): Trybun already sends the focus to the page heading for a leaving banner and Clear filters (§18.5), the route announcer reads the title, and Primer is the newer, product-level rule; the Gatsby study had 5 participants and its own later note changed its labelling advice. Open to a screen-reader check in QA.
3. **Added in place: new item or stay?** Primer/Roselli/APG: the new item; Heydon's todo list keeps focus in the input. **Recommend: an inline add form keeps the focus in the form** (the person may add more; Heydon) with `announceChange`; **a dialog that adds returns to its opener** (APG default; the "very unlikely to re-invoke" condition does not hold for Add member) with `announceChange`. Disagreement with Primer noted; OR for the split by form vs dialog.
4. **`ConfirmDialog` API**: one prop for success focus and the opener for Cancel/Escape always (F1, F6, R4): Cancel/Escape → opener without exception (APG, Primer, Atlassian); confirm → `successFocus` (a function or ref; default opener, else the page via `keepFocusInList`). This removes the local `focusAfter` of `sharing-dialogs.tsx` and the attachments outlier.

### 4.4 Map rows (C)

| Situation | Focus after | Source |
|---|---|---|
| Dialog cancelled (Cancel, Escape, Close) | its opener, always | APG, Primer, Atlassian |
| Dialog confirmed, change in place, opener still there | opener | APG |
| Dialog confirmed, opener removed with its row | `keepFocusInList` (same control of next row, else previous, else section heading, else `h1`) | APG "logical work flow", Primer, Roselli, #779 |
| Dialog confirmed, outcome lives in another control (sharing decision → Visibility) | that control (`successFocus`) | APG work-flow exception |
| Row removed without dialog | `keepFocusInList` | as above |
| Control replaced by its counterpart (Archive↔Unarchive, Assign to me) | the counterpart, both directions | Roselli "as if … deleted"; §18.5 (extend to Archive → Unarchive/banner) |
| Banner leaves (Unarchive in banner) | page `h1` | §18.5 (existing) |
| Inline editor closes (Save, Cancel, Escape) | its Edit trigger (title, description, comment ⋯ menu trigger) | Primer Edit |
| A notice replaces the pressed control (resolution answer, setup done) | the notice (heading or text via `moveFocusTo`) | Primer focus-management "Adding content" (OR for applying it here) |
| Action navigates (create → record; delete → list) | new page `h1` via `moveFocusTo` | Primer Create; Next.js leaves it to the app |
| Choice that saves on selection | stays on the trigger (never `disabled`) | ADR 0026 |
| Inline add form succeeded | stays in the form | Heydon (disagreement Primer) |
| Dialog that adds succeeded | opener | APG |
| Pending control | keeps the focus (`aria-disabled`, never `disabled`) | §18.5, Roselli, React Aria |

---

## 5. Question D – changes that save on selection

### 5.1 Places

Ticket view: Type, Priority, Assignee, Status (non-terminal), Visibility (T1–T5, T9); portal Visibility (P2); project member Role (J3); Hide events switch (T19); account-menu language (U4); bulk pickers (T16, an action on many records, not a field – handled as a pending action in A).

### 5.2 Established practice

- Primer Saving: Q "To reduce UI and give instant feedback, you should use automatic saving (and not explicit saving) for imperative controls. These are: Toggle switches … Segmented controls … Single-select dropdowns that are not native `<select>` dropdowns or part of an explicitly saved form. Single-select dropdowns behave like a radio dial: the station starts playing as soon as you select it." and Q "If a form field is saved automatically, it should be obvious whether or not it saved without using text or visual indicators." No Undo is mentioned for imperative controls; Undo is named for Q "risky changes".
- Primer Edit: Q "Save on selection only for imperative controls, where choosing is itself the action." and Q "Preview what else an edit will affect before someone confirms it … and offer a way to undo it afterward" (edits with wider effects).
- NN/g Toggle-Switch Guidelines (2018): Q "**Toggle switches should take immediate effect** and should not require the user to click Save or Submit to apply the new state." https://www.nngroup.com/articles/toggle-switch-guidelines/
- GitLab Instant feedback: optimistic assignee change with spinner + opacity (quoted in §2.2), no Undo.
- Plane (code, 2026-11-02): property updates silent on success, error toast, no Undo (#719 research).
- **For Undo:** M3 Snackbar Q "To allow users to amend choices, display an "Undo" action" (example "Email archived" + Undo). Linear changelog 2020-10-07 (WebFetch summary): undo for Q "almost every operation that changes issues, notifications, cycles or projects", via Cmd+Z or the command menu, not a toast. Trybun ADR 0025 / §8.5 currently give Undo to type, priority, assignee and non-terminal status, with six written exceptions in §8.5.
- Concurrency: ADR 0026 (Linear's client transaction queue, Plane parallel optimistic updates, React `useActionState` dropping a queue on error) – already researched; Primer ToggleSwitch disagrees on optimism (Q "The switch should not prematurely toggle").

### 5.3 Options

| Option | Rule | Support | Against |
|---|---|---|---|
| D-A Undo for every reversible save-on-selection change | extend ADR 0025 to visibility (team, portal), role, Hide events | Rule 2 wording; M3; Linear (as a command) | needs exceptions again (terminal status, take-over, first type, redirected done, Hide events, widening visibility…): §8.5 already lists six – Rule 12: "a second exception for the same property means the pattern itself is changed"; a persistent Undo toast after each pick re-adds a toast where ADR 0027 removed the success toast; GitLab: undo not in a toast |
| D-B **The control is its own way back; no Undo for save-on-selection** (recommended) | choose the previous value in the same control; Undo stays for removals (B1); a change that widens who can see data stays confirmed | Primer Saving + Edit (imperative controls, Undo only for risky changes), NN/g toggles, GitLab, Plane; Rule 2 "no confirmation … offer Undo instead" applies where a confirmation would otherwise be due – none is for a picker (NN/g "routine actions") | reverses part of ADR 0025 and §8.5; M3 and Linear offer undo of choices |
| D-C Undo only where the change has effects the field does not show (notifications sent, ticket leaves a view) | per-field judgement | Primer Edit "edits with wider effects" | an e-mail already sent is not undone by Undo; criteria vary per field – the split the audit found |

**Recommendation: D-B**, with an ADR that amends ADR 0025 (its five changes become: archive* and organization-member removal, plus the B1 removals) and §8.5. **OR:** a keyboard Undo of the person's last change (Linear's Cmd+Z) is the uniform way to add "undo a choice" later through the command registry (§8.4) when it exists; not proposed now (Build for a real consumer). If the maintainer prefers D-A, the minimum consistent set is: Undo on every ticket field incl. visibility narrowing and portal visibility, and on Role; none on personal preferences (Hide events, language) by the property "affects only my own view".

Common to D-A and D-B (recommended either way):
- **Queue, never wait or drop** (ADR 0026 generalised from the ticket to every record whose controls save on selection): Role (J3 drops a second choice, `project-members.tsx:79`) and Hide events (`disabled`) migrate.
- **Pending:** the value shows at once; never `disabled` (focus fix-up, HTML Standard; Roselli); no indicator under ~1 s (NN/g), a spinner in the trigger after that (GitLab "indicate that there's background activity") – **OR** for the 1 s threshold applied to controls; Primer ToggleSwitch's "don't toggle prematurely" is the rejected alternative (ADR 0026 chose optimism).
- **Failure:** value returns, inline error at the field, `announce()` (A7).
- **Announcement:** none on success (focus on trigger names the value, ADR 0027); an outcome shown away from the focus is said (portal All customers – existing).

### 5.4 Map rows (D)

| Situation | Confirm/Undo | Success | Failure | Pending | Focus |
|---|---|---|---|---|---|
| Choice saves on selection (ticket fields, role, portal visibility, Hide events, language in menu) | neither (D-B) | trigger names value; nothing else | value returns; inline error + `announce()` | value at once, queued, spinner > ~1 s, never `disabled` | trigger |
| Choice that widens who can see data (Share with all customers) | `ConfirmDialog` | as A2 | stays open, error inside | pending confirm | Visibility (`successFocus`) |
| Choice whose outcome differs from the choice (Done → waiting for requester) | neither | inline explanation under the field + said once | as above | as above | trigger |

---

## 6. The whole map (round 1)

| # | Situation | Success | Failure | Pending | Focus | Announcement | Confirm / Undo |
|---|---|---|---|---|---|---|---|
| 1 | Choice saves on selection | nothing | inline at field | optimistic, queued, spinner > 1 s | trigger | failure only | neither |
| 2 | Change shown in place away from focus (add, remove, state, comment, decided request) | nothing visible | at the control / in the dialog | pending Button / pending confirmation | per §4.4 | `announceChange()` | per B |
| 3 | Change not shown, page stays (Save, Copy, requested confirmation, bulk count) | inline message at the control | at the control | pending Button | stays | the inline message, once | – |
| 4 | Inline editor saved | updated content | editor stays, FormError | pending Save | Edit trigger | `announceChange("… saved")` | – |
| 5 | Create and open | new page | FormError in form/dialog | pending until left | `h1` | route announcer | – |
| 6 | Delete and leave | banner on arrival page | in the dialog, stays open | pending until left | `h1` (or banner) | banner | typed identifier |
| 7 | Notice replaces control | notice | at the control | pending Button | notice | by focus | – |
| 8 | Reversible removal (B1) | row leaves + Undo toast | inline at row | pending Button | `keepFocusInList` | Undo toast title | Undo |
| 9 | Removal with a loss (B2), irreversible (B3) | as 2 | in the dialog | pending confirmation | `keepFocusInList` / opener | `announceChange()` | confirmation |
| 10 | Undo performed | restored state | persistent error toast | Undo disabled while leaving | where it was before F6 (ADR 0025) | `announceChange("… restored")` | – |
| 11 | Dialog cancelled | – | – | – | opener | – | – |
| 12 | Failure with no place (Undo, account menu) | – | error toast, not timed | – | stays | toast region | – |

---

## 7. Migration list (vs `main`; then vs PR #781)

"Fits" = no change needed under the map. Ids from audit-feedback.

### A – success / failure / pending
1. Comment added C1 (`comment-form.tsx:130`): add `announceChange("Comment added")` (row 2).
2. Title/description/comment edit saved T13, T14, C2 (`ticket-title.tsx:98`, `ticket-description.tsx:166`, `comment-edit-form.tsx:68`): `announceChange` (row 4).
3. Comment delete C3 (`comment-item.tsx:170`): `announceChange("Comment deleted")`.
4. Ticket view raw `announce()` (`visibility-control.tsx:79`, `portal-visibility.tsx:38`, `ticket-list.tsx:180/190`, `use-field-change.ts:40`) → `announceChange()` – one API (#783 item 15).
5. Copy T15, I5: inline "Copied" at the button, announced; failure inline (Primer Copy, #719 4b2b).
6. T6 confirmation requested (`status-control.tsx:100`): info toast → inline explanation under Status.
7. Bulk T16–T18: success toast → inline count at the bar's place (OR); pickers `disabled` → pending (`ticket-bulk-action-bar.tsx:144/163/175`); bulk reject keeps its dialog pending until the request ends (`ticket-bulk-action-bar.tsx:204`, `bulk-reject-dialog.tsx:95`) with the error inside.
8. Create P1, N1: drop the success toast (`new-ticket-form.tsx:67`, `team-ticket-form.tsx:157`); all four creates (also J1, O1) focus the new page `h1`.
9. Delete J12, O14: success toast → banner on the arrival page (`project-danger-zone.tsx:127`, `organization-danger-zone.tsx:85`), focus `h1`/banner.
10. Resolution answer P3, P4 (`resolution-confirmation-panel.tsx:22`, `resolution-confirmation.tsx:70/80`): one pattern – a notice replaces the buttons, focus on it; failure inline at the buttons; remove the own `role="status"` region.
11. Setup X1 (`administrator-form.tsx:80`): focus the `SetupMessage` notice.
12. Failure of non-form controls (toast✗ → inline at the control + `announce()`): ticket fields (`use-ticket-change-error.ts`), Role J3, Hide events T19, remove domain O4, remove project O6, remove/undo member O9/O10, organization project add O5 (`organization-projects.tsx:76`, also `disabled` Add → never disabled), account actions menu U1, attachment upload A1 (already in-place row state; error toast → row error).
13. Failure in confirmations (C10): `ConfirmDialog` gains an error slot (`FormError`, takes focus); every consumer stays open on error: `account-actions.tsx:53`, `organization-members.tsx:232`, `ticket-attachments.tsx:47`, `pending-invitation-list.tsx:98–103` (spec §7.4 l.146 change), plus the 4 that already stay; `sharing-dialogs.tsx` ShareDialog moves onto `ConfirmDialog` (D5).
14. Failures with no place keep a toast, made persistent: Undo failures, `user-menu.tsx:52/87` sign-out, U4 language (`user-menu.tsx:100`, today silent → must say it).
15. Pending: demote-last-PM confirm J4 (`project-members.tsx:213`) gets its own pending and message; timeline switch T19 (`activity-timeline.tsx:56`) never `disabled`.
16. Undo of organization archive O12 (`use-unarchive.ts:26`) says the same as every Undo (row 10) – moot if Archive becomes B2.
17. Error helper `showError` ×13 (#783) → one shared helper (Rule 6) as part of 12–14.

### B – removing and destroying
18. Remove domain O4, remove organization's project O6: add `undoToast` (B1).
19. Revoke Administrator role (`account-actions.tsx:27–28,91,113`): confirmation → Undo (B1) – **ask maintainer**.
20. Organization member without e-mail (`organization-members.tsx:114–115`): confirmation (B3) – **ask maintainer**.
21. Archive project/organization J9, O11: Undo → confirmation naming the revoked invitations and read-only state (B2) – **open decision**; then the focus goes from the closed dialog to Unarchive/banner (C).
22. Remove project member J5: keep confirmation; dialog names the unassignment of open tickets; opener → destructive (C9).
23. Delete organization O14: add typed name (C7).
24. Confirm labels verb + object (C8): "Delete" (comment, attachment) → "Delete comment"/"Delete attachment"; "Remove" → "Remove member"; "Revoke" → "Revoke invitation"; "Deactivate" → "Deactivate account"; "Move" → "Move member".
25. Opener style (C9): B2–B4 openers destructive (Remove project member, Revoke invitation, Archive); B1 default.
26. `DangerAction` / §18.2 wording "cannot be undone" → "consequences for everyone using the record" (R1/C4).
27. Rule 2 example text: "no confirmation dialogs for reversible actions (offer Undo instead)" → add "where Undo restores everything; a change that loses what its inverse cannot restore is confirmed, naming the loss" (closes R2/C5) – spec change for approval.

### C – focus
28. Attachments F1 (`ticket-attachments.tsx:110,61`): remove `finalFocus={heading}` and the permanent `tabIndex={-1}`; `AttachmentList` gets `useKeepFocusInList`.
29. Timeline F3 (`timeline-list.tsx:67`): `keepFocusInList` for comments.
30. Inline editors F2 (`ticket-description.tsx:105–109`, `comment-edit-form.tsx:69,116`, `comment-item.tsx:103`): return focus to Edit / ⋯ trigger.
31. Archive F4 (`project-danger-zone.tsx:58–66`, `organization-danger-zone.tsx:38–43`): focus to the counterpart (Unarchive or the banner's Unarchive).
32. Navigation F7: focus the new page `h1` after J1, O1, J12, O14, P1, N1 (one shared helper).
33. `ConfirmDialog` API: Cancel/Escape always to the opener; `successFocus` for confirm; remove `focusAfter` of `sharing-dialogs.tsx:33–41` (F6, R4).
34. `project-invitations.tsx:36–52` local last-row logic → shared helper (F5).

### D – save on selection
35. Under D-B: remove Undo from type, priority, assignee, status (`ticket-field-panel.tsx:77–81,107–111`, `assignee-control.tsx:75–88`, `status-control.tsx:103–118`, `use-field-change.ts`), ADR 0025 amendment, §8.5 rewrite, user docs. Under D-A: add Undo to `visibility-control.tsx:53`, `portal-visibility.tsx:36`, `project-members.tsx:75`.
36. Role J3: queue instead of dropping the second choice (`project-members.tsx:79`).
37. Pending spinner after ~1 s on every save-on-selection trigger (new shared behaviour; OR).

### PR #781 against the map
- **Fits:** `SavedMessage` + `useSavedMessage` (row 3); `announceChange()` for rows added/removed with a confirmation, unarchive, account state (row 2); `closeUndoToast()` on every later change (ADR 0025 rule, needed under every option); ticket mutations closing Undo; attachment delete → `announceChange` (row 9; focus fix 28 still needed).
- **Changes under the map:** domain removal and organization-project removal (`organization-domains.tsx`, `organization-projects.tsx`) – #781 gives them `announceChange`; the map gives them Undo (18). Organization archive Undo → `announceChange` in `use-unarchive.ts` becomes moot if Archive is B2 (21). Account actions → `announceChange`: fits for Deactivate/Reactivate/Grant; Revoke admin would become Undo (19). Ticket mutations `closeUndoToast()`: under D-B the ticket fields have no Undo of their own, but the call stays right (an Undo of a B1 removal elsewhere must close on any later change).
- **Not covered by #781 (other rows):** items 1–17 except as above; #781 can merge as a correct subset if the maintainer accepts the map, with 18/19/21 as follow-ups – or be amended first. Decision for the maintainer.

---

## 8. Disagreements and open decisions

1. Toast as default success/failure channel: Shopify, SAP, Fluent, Atlassian, Spectrum vs Primer, GitLab, Carbon, SLDS, M3 web, NN/g, GOV.UK. Map follows the second group.
2. Error toast: Atlassian/Fluent allow (persistent/assertive) vs NN/g, GitLab, Shopify, Primer against. Map keeps a persistent error toast only where the action has no place.
3. Optimistic save-on-selection: GitLab, Linear, Plane, ADR 0026 vs Primer ToggleSwitch.
4. Undo of a choice: M3, Linear vs Primer, NN/g, GitLab, Plane (D-A vs D-B) – **maintainer**.
5. Archive: Undo (Primer Delete, Rule 2 literal) vs confirmation (GitHub product, Deactivate analogy) – **maintainer**.
6. Typed confirmation: NN/g, Carbon, GitLab, Primer, GitHub vs Raskin.
7. Row removed: previous (Primer Delete, Roselli) vs next (Primer focus management, Quesenbery, #779).
8. After navigation: heading (Primer) vs skip link (Sutton/Gatsby tests).
9. Added in place: new item (Primer, Roselli, APG example) vs stay in the form (Heydon).
10. Cancel label: "Cancel" (Primer, Atlassian, Carbon) vs "Keep file" (NN/g).
11. Undo in a toast (M3, Material, ADR 0025) vs a persistent inline control (GitLab).
12. Same vendor disagreeing with itself: GitHub archives with typed confirmation while Primer says no confirmation for reversible actions; GitLab's code uses toasts while Pajamas prefers inline (the research of step 4b2a-2 of #719 (comment 7766110139) §7).

Questions to the maintainer (Rule 12 "ask"): Revoke Administrator role – any loss not in §7.4? Organization member without e-mail – can they be added back? Archive – B2 or keep Undo? D-A or D-B?

## 9. Own reasoning (no source settles it)

- Inline error at a save-on-selection control, linked by `aria-describedby`, cleared on the next change.
- One polite region also for errors (vs Soueidan's polite + assertive).
- Banner on the arrival page focused or announced rather than an `Alert` with `role="status"` rendered with its text.
- Bulk result as an inline count at the bar.
- 1 s threshold for a pending spinner on a trigger (NN/g limit applied to controls).
- Inline add form keeps focus; dialog add returns to opener.
- B2 openers in danger style; draft attachment removal as part of editing; invitation confirmation stays open on a final error with Close only.
- Unarchive in the banner for both records.
- Announcement wording "… restored" after Undo and "… saved" after an inline edit.

## 10. Search log

- **Kinds searched:** design-system docs and their sources (Primer `primer/design` MDX via `gh api`; Primer scenario pages rendered; Carbon site + `carbon-website` source; GitLab Pajamas; Atlassian; Fluent 2; Material 3; Spectrum AlertDialog page; MoJ Design Patterns; GOV.UK Error message); standards/specs (WAI-ARIA APG dialog; WCAG items reused from #719); framework code (Next.js `layout-router.tsx`, docs); research (NN/g ×6: confirmation dialogs, error messages, indicators, toggles, response times, progress indicators); practitioners (Raskin, Roselli 2023, Heydon 2017, Sutton/Gatsby 2019; O'Hara, Soueidan, Silver from earlier research); products (Linear changelog, GitHub Docs archiving, Plane code from #719).
- **Reused, not re-fetched:** SLDS, Shopify/Polaris, SAP Fiori, Marigold, Spectrum toast, Quesenbery, O'Hara, Soueidan, Silver, WCAG 4.1.3/2.2.1, Plane code, Primer Copy – verified in #719 7733205053 (2026-12-15) and the research of step 4b2a-2 of #719 (comment 7766110139) (2026-12-16). M3 snackbar quotes re-confirmed today.
- **Seen only as a WebFetch/search summary (paraphrase risk):** Linear "Undo actions" (2020-10-07); GitHub Docs archiving steps; Primer Create's "Avoid: Leave the submit button unchanged…" sentence; Arizona focus-management page and WebAIM list threads (search summary only); MoJ archived patterns.
- **Could not be fetched / not found:** Carbon "delete-pattern" URL (404; the pattern is "remove-pattern", read from source); Primer scenario-pattern sources (not in `primer/design`; rendered pages used, undated); GOV.UK has no delete/confirm pattern (search found only the MoJ pattern); Higley and Deque articles on focus after deletion (not found in one search; Roselli and Primer cover it); Jira and GitHub issue sidebar behaviour (login/closed, not verified); NN/g article dedicated to undo vs confirmation beyond Nielsen 2018 (not found).
- **Left out:** Baymard (e-commerce, paywalled, little on admin removals); academic studies on habituation to warnings (Raskin and NN/g summarise; the originals not followed); screen-reader tests (not available to the agent – every focus/announcement row needs the QA screen-reader check already required by ADR 0027).
- **Wordings used:** "confirmation dialog vs undo", "never use a warning when you mean undo", "destructive actions pattern", "type to confirm delete", "focus after deleting item from list", "focus after client-side route change", "error in modal dialog keep open", "toast error message accessibility", "toggle switch loading state", "optimistic UI spinner", "Linear undo", "GOV.UK confirm delete remove".
- **Why the search stopped:** the last searches (GOV.UK delete, focus-after-delete, Linear undo) returned sources already counted or summaries repeating them; no new option appeared for any of A–D beyond those in the option tables. The open points are product decisions (§8), not gaps in practice.

## 11. Questions 7–12 (second search, 2026-12-16)

A second search checked the proposed answers to questions 7–12 of the specification. Marks: **[P]** primary source or code read, **[T]** own test. No screen-reader test was run; the QA of each implementation PR does it.

| Q | Proposed answer | Verdict | Strongest sources | Refinement taken into the answer |
|---|---|---|---|---|
| 7 | `aria-disabled` for the controls next to a pending action | supported | WHATWG HTML focus fixup [P]; own test [T]; WAI-ARIA APG keyboard interface [P]; Primer Button accessibility [P]; React Aria `isPending` [P]; Base UI `focusableWhenDisabled` [P] | Enter and Space ignored in code |
| 8 | the stale Undo ended in `MutationCache.onSuccess` | supported | `@tanstack/query-core` 5.108.1 `mutation.ts` [P]; `MutationCacheConfig` docs [P]; TkDodo, "Automatic query invalidation after mutations" (2024) [P] | scoped by `meta` to a person's changes |
| 9 | no toast is timed | supported, stricter than most | WCAG 2.2 Understanding 2.2.1 [P]; Primer accessible notifications [P]; Roselli 2020 [P]; Chrome persistent toasts guidance [P]; React Spectrum Toast, Carbon notification, Flutter M3 snackbar change (toasts with an action never time out) [P] | – |
| 10 | the focus on the arrival page's banner | supported; Primer and USWDS disagree | GOV.UK notification banner [P] and govuk-frontend source, issue #1999 [P]; GOV.UK publishing success alert [P]; Sutton/Gatsby user tests 2019 [P] | QA checks the banner with Next.js's route announcement |
| 11 | the Kanban drop as A2 with its reason | supported; the reason is own reasoning | Atlassian pragmatic-drag-and-drop accessibility guidelines [P]; dnd-kit accessibility [P]; hello-pangea announcements [P]; Primer drag and drop [P] | the same sentence as under Status (A3) |
| 12 | the extra regions through `announce()` | supported | Soueidan, live regions part 2 (2024) [P]; Primer `live-region-element` [P]; React Aria `LiveAnnouncer` [P]; O'Hara 2019 [P]; ARIA22 [P] | the visible text, only while the focus is in its place; repeated text still said |

- **Test (Q7)** [T]: Playwright 1.65.1, Chromium 159 and WebKit 27.2 (Firefox not installed). A focused `<button>` made `disabled` loses the focus to `<body>` at the next frame, with `blur`; `focus()` on a `disabled` button does nothing. With `aria-disabled="true"` the focus stays, and `focus()` reaches it.
- **Order (Q8)** [P]: the cache's `onSuccess`, then `useMutation`'s, then `mutate()`'s. Trybun adds an Undo toast after the mutation resolves, so the old toast closes before the new one opens. The cache callback runs for every mutation, so it is scoped by `meta`; an Undo shown in `onMutate` would be closed by its own mutation, and writes outside TanStack Query are not seen.
- **Disagreement (Q9):** most libraries (sonner, Base UI's 5000 ms default) and many systems time an informational toast at 4–10 s, and the WCAG Understanding text and a WAI-IG post (2025) allow it when the information is available elsewhere. The toasts left after the map are not available elsewhere.
- **Disagreement (Q10):** Primer's Banner accessibility gives a success banner a live region and no focus; USWDS uses `role="status"` without focus. govuk-frontend keeps `role="alert"` and the focus, with `tabindex="-1"` removed on blur, and `data-disable-auto-focus` to avoid two auto-focused elements.
- **Gap (Q11):** no source explains a drop redirected by a rule; the libraries announce where an item really landed, and hello-pangea explains a return to the start.
- **Regions found (Q12)** [P]: besides the `Announcer`, the Base UI toast viewport (`aria-live="polite"`) and Next.js 16.4.6's route announcer (`role="alert"`, in a shadow root). WebKit bug 276553 drops live regions outside an `aria-modal` dialog; Base UI dialogs do not set `aria-modal`, so Trybun is not affected today.
- **Search log:** specs (WHATWG HTML, WCAG 2.2, APG), official docs (TanStack, Base UI, React Aria, Primer, GOV.UK, Carbon, Atlassian, React Spectrum, Flutter, sonner, dnd-kit, pragmatic-drag-and-drop, hello-pangea), source code (query-core, Base UI, Next.js, govuk-frontend, accessible-autocomplete, React Aria), issues and bugs (govuk-frontend #1999, WebKit, Bugzilla), practitioners (Roselli, O'Hara, Soueidan, TkDodo, Sutton), mailing lists (WAI-IG, public-aria-practices), one user study (Gatsby/Fable). Not reached: Sheri Byrne-Haber (paywall), CSS-Tricks (bot check), the Material 3 snackbar page (empty render), the Spectrum design site (404), Carbon and Atlassian guidance on focus of unavailable buttons, NHS, Deque. The search stopped when further wordings returned the same sources, or none for Q11's reason.

## 12. Questions 13–17 (third search, after the second review, 2026-12-16)

Full report with quotes: the session file `research-review2.md` (not committed); the sources below were read as primary sources unless marked. No test was run.

- **13, several toasts.** One at a time: Material (M1, M3; MDC-Android `Snackbar`: "Showing a new snackbar will dismiss any previous ones first"), eBay, Canva. Stacking: Atlassian flags (3 visible), Carbon, Salesforce (at most 3), Fluent 2, React Spectrum 3/S2, sonner, Base UI – all with timers. Adobe left its one-at-a-time priority queue in 2025 because queued toasts could not be seen. Base UI 1.9.0 keeps toasts past `limit` but `inert` and hidden until a newer one closes (`store.js`, `applyLimited`). Against stacking untimed toasts: Primer, Red Hat, Ian Lloyd (toasts that pile up cover content).
- **14, when a status of a place is said.** `markdown-editor.tsx` `addFiles` focuses the editor when an upload starts (drop, paste, Attach files), so the problem is the later states. Uppy, WordPress and ARIA25 / WCAG 4.1.3 say a later result wherever the focus is; the focus conditions found (React Aria `isFocused`, GOV.UK accessible-autocomplete `isInFocus`) guard only an immediate answer. `AttachmentItem` today announces state changes of lists read again in the background, so others' files are said.
- **15, upload failures.** A row with the error: Carbon file uploader (also for a refused file), Visa, react-dropzone, Uppy, Ant. One message at the control: GitHub, GitLab, GOV.UK file upload (no list of files). Against toasts: Primer, DWP, Roselli. No source removes a failed file silently. The draft no longer available rests on Uppy's "ghost" rows and rule A (thin).
- **16, the live role of `Alert`.** No live role on banners: GOV.UK notification banner (`region`), Primer Banner, Atlassian section message. With a role and an opt-out: Carbon, Polaris, shadcn. O'Hara: a region inserted with its content is announced least reliably. The warning of `visibility-choice.tsx` appears after a choice; that of `redaction-dialog.tsx` is static.
- **17, the drag library.** `@dnd-kit/core` 6.3.1 always renders an assertive region; a callback returning `undefined` leaves the previous text. `@hello-pangea/dnd` 18.0.1 always renders an assertive region; its `announce` must be called synchronously. `@dnd-kit/react` 0.5.4 renders none without its `Accessibility` plugin (open bug #2210 against silencing only the drop). Atlassian pragmatic-drag-and-drop renders none; its live-region package is optional.
- **Search log:** design-system docs and their code (Material, MDC-Android, Atlassian, Carbon, SLDS, Fluent, React Spectrum, Primer, GOV.UK, Polaris, shadcn, Base UI), library code (Base UI, dnd-kit, hello-pangea, pragmatic-drag-and-drop, Uppy, react-dropzone), WCAG techniques, practitioners (O'Hara, Roselli, Lloyd). Not reached: Sheri Byrne-Haber (paywall), the Material 3 snackbar page (empty render). Stopped when further wordings returned the same sources.

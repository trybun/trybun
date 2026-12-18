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

A second search checked the proposed answers to questions 7–12 of the specification (full report with quotes and URLs: Appendix A). Marks: **[P]** primary source or code read, **[T]** own test. No screen-reader test was run; the QA of each implementation PR does it.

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

Full report with quotes and URLs: Appendix B. The sources below were read as primary sources unless marked there. No test was run.

- **13, several toasts.** One at a time: Material (M1, M3; MDC-Android `Snackbar`: "Showing a new snackbar will dismiss any previous ones first"), eBay, Canva. Stacking: Atlassian flags (3 visible), Carbon, Salesforce (at most 3), Fluent 2, React Spectrum 3/S2, sonner, Base UI – all with timers. Adobe left its one-at-a-time priority queue in 2025 because queued toasts could not be seen. Base UI 1.9.0 keeps toasts past `limit` but `inert` and hidden until a newer one closes (`store.js`, `applyLimited`). Against stacking untimed toasts: Primer, Red Hat, Ian Lloyd (toasts that pile up cover content).
- **14, when a status of a place is said.** `markdown-editor.tsx` `addFiles` focuses the editor when an upload starts (drop, paste, Attach files), so the problem is the later states. Uppy, WordPress and ARIA25 / WCAG 4.1.3 say a later result wherever the focus is; the focus conditions found (React Aria `isFocused`, GOV.UK accessible-autocomplete `isInFocus`) guard only an immediate answer. `AttachmentItem` today announces state changes of lists read again in the background, so others' files are said.
- **15, upload failures.** A row with the error: Carbon file uploader (also for a refused file), Visa, react-dropzone, Uppy, Ant. One message at the control: GitHub, GitLab, GOV.UK file upload (no list of files). Against toasts: Primer, DWP, Roselli. No source removes a failed file silently. The draft no longer available rests on Uppy's "ghost" rows and rule A (thin).
- **16, the live role of `Alert`.** No live role on banners: GOV.UK notification banner (`region`), Primer Banner, Atlassian section message. With a role and an opt-out: Carbon, Polaris, shadcn. O'Hara: a region inserted with its content is announced least reliably. The warning of `visibility-choice.tsx` appears after a choice; that of `redaction-dialog.tsx` is static.
- **17, the drag library.** `@dnd-kit/core` 6.3.1 always renders an assertive region; a callback returning `undefined` leaves the previous text. `@hello-pangea/dnd` 18.0.1 always renders an assertive region; its `announce` must be called synchronously. `@dnd-kit/react` 0.5.4 renders none without its `Accessibility` plugin (open bug #2210 against silencing only the drop). Atlassian pragmatic-drag-and-drop renders none; its live-region package is optional.
- **Search log:** design-system docs and their code (Material, MDC-Android, Atlassian, Carbon, SLDS, Fluent, React Spectrum, Primer, GOV.UK, Polaris, shadcn, Base UI), library code (Base UI, dnd-kit, hello-pangea, pragmatic-drag-and-drop, Uppy, react-dropzone), WCAG techniques, practitioners (O'Hara, Roselli, Lloyd). Not reached: Sheri Byrne-Haber (paywall), the Material 3 snackbar page (empty render). Stopped when further wordings returned the same sources.

## 13. Questions 21–25 (fourth search, S1-22 PR 2, 2026-12-17)

Three searches, run in parallel by research agents on 2026-12-17; their full reports are in Appendix C. Each read primary sources (design-system pages and source code, issues, guidelines) and named what it saw only as a search summary.

- **Q21 – design-system step 5 in PR 2.** No new search: step 5 changes the same component and the same consumers as PR 2, and its behaviour was decided by question 13 of the design-system specification (APG "action confirmation prompts" as `alertdialog`, focus on the least destructive action; Primer, React Aria).
- **Q22 – closing while pending (C.2 B).** The libraries split: Primer's `ConfirmationDialog`, Ant Design (its lead maintainer closed PR #21569 that disabled Cancel: "it should be possible to cancel while loading"), MUI Toolpad and Spectrum keep Cancel working; Carbon disables Cancel with native `disabled` but leaves Escape and the close button working; Polaris, Atlassian and Radix say nothing or close. No source says what Cancel means for a request already sent. Base UI lets a close be refused (`eventDetails.cancel()`). The answer keeps the design-system decision (question 13) for this project's reason: the map shows a failure inside the dialog (C10), which a closed dialog cannot do, and a Cancel that cancels nothing misleads. Disagreement recorded.
- **Q23 – the opener's style (C.3).** No system fills a repeated row action with red. GitLab Pajamas is the only source that speaks of rows: the default variant in a list, `danger` for the final confirmation. Primer: Danger zone for high-impact deletions, inline or a menu for routine ones; its `danger` is red text on the neutral background. Carbon: a lower emphasis when the action is one of several. Polaris: critical buttons trigger a confirmation, plain critical for less important ones. GOV.UK and Atlassian: neutral opener, red only in the confirmation. shadcn/ui's v4 styles moved `destructive` from filled to tinted. Sources agree on rows and differ on a single Danger-zone action (red emphasis in Primer, Carbon, Polaris; neutral in GOV.UK, Atlassian).
- **Q24 – labels of discard and redaction (C.1).** Discarding typed text: GitLab uses "Discard changes" / "Continue editing" in its comment, description and new-item forms; Polaris (2023–2024 guideline) "Discard" / "Keep editing" and lists "Cancel" as a Don't, as it could mean either answer; AOSP Contacts "Discard" / "Cancel" (pl "Odrzuć" / "Anuluj"). Verb + object: NN/g, GitLab, GOV.UK where the verb alone is unclear; a bare verb where the title names the object: Polaris, Fluent, Splunk, Microsoft. Redaction: no guidance; GitLab "Delete comment", Gerrit "Delete", Element "Confirm Removal". The answer keeps C8 (verb + object) and records "Keep editing" as an exception to "Cancel" where Cancel is ambiguous.
- **Q25 – `FormError` with the icon (C.2 A).** Primer (Banner and InlineMessage critical), Carbon (InlineNotification error), Spectrum (InlineAlert, the same icon as the field error), Fluent (MessageBar) and Shopify ("pair the error message with an error icon") give the form-level error an icon; GOV.UK uses no icon at any level. WCAG 1.4.1 does not require one (G14: the text is enough); NN/g asks for redundant indicators. No system gives the form-level and the field error the same shape; Spectrum shares the icon. The answer uses the error line of question 18 without a box, as a form or a dialog here shows one error, not a summary (Primer's Banner summary starts at three errors).

Own reasoning, marked: the semantics of Cancel during a sent request (Q22); a single error rather than a summary (Q25).

## 14. Questions 26–28 (fifth search, the review of #785, 2026-12-17)

The fresh-context review of #785 found three cross-cutting questions; the review is in Appendix D.0, the two searches in D.1 and D.2.

- **Q26 – a refusal no retry can overcome.** No search: the rule of §7.4 for invitations (only Close, the list read again on Close), made general for every confirmation and every dialog that decides with a form. Verified in the code: the confirmation of a sharing request in Pending sharing approvals lives in its row, and the refresh of `onError` took the row away with the dialog. Own reasoning, marked.
- **Q27 – the close button in the corner (D.1).** No close button in an alert dialog: APG Alert Dialog example (only the two answers), Fluent 2 ("Alert dialogs can only be dismissed by selecting one of the available buttons in the footer"), Spectrum S2 (`AlertDialog` renders no close button; a close button replaces the buttons in a dismissable dialog), Material (basic dialogs). Always a close button: Primer (`ConfirmationDialog` renders the header close button; "The close button is required"), Carbon, Atlassian, Polaris. WCAG 3.2.4 allows two controls with the same name and function. Disagreement 4:4; the answer follows APG, as `ConfirmDialog` is its alert dialog.
- **Q28 – a change made offline (D.2).** TanStack Query's default (`online`) pauses a mutation offline; a test of query-core 5.108.7 showed it pending until the network returns, and a reset of the UI does not cancel it. SWR, RTK Query and Apollo fail at once by default; queueing belongs to offline-first apps with a visible queue (Gmail Offline, Linear). Primer: a failed save keeps the data and says so; never hide it. The message: GOV.UK one generic message; Material and web.dev name the connection, in words about the action – a disagreement; the answer names the connection, as the cause is known when no answer came.

## Appendix A. Report of the second search (questions 7–12)


Date: 2026-12-16. Researcher: Claude (subagent). Scope: verify or refute six proposed answers.
Marking: **[P]** = primary source read (page fetched, or source code read); **[S]** = seen only as a
search-engine summary, not opened; **[T]** = own test run here.

Corrections to the brief found while checking the repository (read only):

- The toasts are **Base UI Toast** (`@base-ui/react` 1.9.0, `packages/ui/src/components/toast.tsx`),
  not sonner; sonner is not a dependency. Base UI's default `timeout` is 5000 ms
  (`toast/provider/ToastProvider.d.ts`, `@default 5000`); `undoToast` sets `timeout: 0`. **[P]**
- The page already has **three** live regions, not one: Trybun's `Announcer` (polite,
  `packages/ui/src/components/announcer.tsx`), the Base UI toast viewport (`role="region"`,
  `aria-live="polite"`, `aria-atomic=false`, `toast/viewport/ToastViewport.js:180`), and Next.js's
  route announcer (`role="alert"`, `aria-live="assertive"`, in a shadow root, announces
  `document.title` or the `h1` after each client navigation;
  `next/dist/esm/client/components/app-router-announcer.js`, Next 16.4.6). **[P]**
- The Q11 situation already exists outside drag and drop: `status-control.tsx` shows an info toast
  `status.confirmationRequested` when "done" was requested and the ticket went to
  waiting-for-confirmation (lines ~99–101). No drag-and-drop library is installed yet. **[P]**

---

### Q7. Other rows' Remove while one row's action is pending: `aria-disabled`, not `disabled`

#### Spec and browser behaviour

- WHATWG HTML, "update the rendering" step (focus fixup): "For each doc of docs, if the focused area
  of doc is not a focusable area, then run the focusing steps for doc's viewport … It might also
  happen to an input element when the element gets disabled. This will usually fire blur events …
  In addition to this asynchronous fixup, if the focused area of the document is removed, there is a
  synchronous fixup. That one will not fire blur or change events."
  https://html.spec.whatwg.org/ (Living Standard, fetched 2026-12-16) **[P]**
- Own test **[T]** (Playwright 1.65.1; Chromium 159.0.8154.6 and WebKit 27.2; Firefox binary not
  installed, so not tested), script in the scratchpad:
  - focused `<button>` set `disabled`: still `activeElement` synchronously; after the next frame
    `activeElement` = `BODY`, `blur` and `focusout` fired — in both engines.
  - same with `aria-disabled="true"`: focus stays on the button.
  - `element.focus()` on a `disabled` button: does nothing (focus stays on `BODY` after the focused
    row was removed); on an `aria-disabled` button: focus moves to it.
  - Tab from the previous button skips a `disabled` button.
  So the proposal's premise holds twice over: a focus helper that moves focus to the next row's
  Remove fails if that button is `disabled` at that moment (`focus()` is ignored), and a button
  that is focused when it becomes `disabled` loses focus to `<body>` at the next frame.
- Older bug reports disagreed on Chrome/Firefox behaviour (Firefox shipped the fixup behind
  `dom.focus.fixup`, fixed in Fx 110; a WebKit bug run reported Chrome 106 keeping focus):
  https://bugzilla.mozilla.org/show_bug.cgi?id=1810077, https://bugs.webkit.org/show_bug.cgi?id=119713
  **[S]**. The current engines tested above follow the spec.

#### Guidance and practice

- WAI-ARIA APG, "Focusability of disabled controls": `disabled` removes from the tab sequence;
  `aria-disabled="true"` keeps it focusable; use `disabled` when presence can be inferred, keep it
  focusable (aria-disabled) when it must stay discoverable (toolbar Copy/Cut/Paste, menu items, tabs,
  options). https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/ (W3C, current) **[P]**
- Primer Button accessibility (GitHub): loading buttons — "don't remove them from the DOM or add
  disabled to avoid disrupting focus and keyboard navigation. Instead, add aria-disabled="true"";
  "An inactive Button may be conveyed as disabled with aria-disabled if it does not perform an action
  when activated." https://primer.style/product/components/button/accessibility **[P]**
- React Aria Button `isPending`: "Pending buttons remain focusable, but are otherwise disabled";
  "disables press and hover events while retaining focusability". https://react-aria.adobe.com/Button
  (Adobe, current) **[P]**
- Base UI (the library Trybun uses) Button `focusableWhenDisabled`: "to ensure focus remains on the
  button when it becomes disabled". https://unpkg.com/@base-ui/react@1.6.0/docs/react/components/button.md
  **[P]**
- Fluent UI v9 / Microsoft CoreAI `disabledFocusable`; Semrush Intergalactic uses aria-disabled for
  disabled buttons; GitLab issue gitlab-ui#1044 asks for focusable loading buttons. **[S]**
- Smashing (Vitaly Friedman, 2021-08-05): recommends `aria-disabled` + blocking click in JS,
  "avoiding the temporary loss of the keyboard focus while the form is submitting".
  https://smashingmagazine.com/2021/08/frustrating-design-patterns-disabled-buttons/ **[P]**;
  Sandrina Pereira, CSS-Tricks 2021 "Making Disabled Buttons More Inclusive" (same advice) **[S]**
  (page blocked by a bot check).
- GOV.UK Button: "Disabled buttons have poor contrast and can confuse some users, so avoid them if
  possible"; for double submit it offers `data-prevent-double-click` (ignore the second click — the
  button is not disabled). https://design-system.service.gov.uk/components/button/ **[P]**
- Carbon, Atlassian: no button-focus guidance found in this search (searched once, not found). Radix
  has no Button primitive.

#### Criticism

- Adrian Roselli, "Don't Disable Form Controls" (2024-02-10, upd. 2026-07-22): "disabling the
  control would cause the focus to be lost. That is not good"; prefers not disabling at all
  (submit: `preventDefault()` + message); aria-disabled mainly for ARIA-only controls.
  https://adrianroselli.com/dont-disable-form-controls **[P]**
- `aria-disabled` disables nothing by itself: Enter/Space and form submit still fire; JS must ignore
  presses (Polaris PR #6461 found keyboard activation of aria-disabled buttons) **[S]**; ARIA-in-HTML
  purists argue native `disabled` should be used (public-aria-practices 2023-04) **[S]**.
- APG's own trade-off: focusable disabled controls add Tab stops.

#### Options

1. `disabled` — rejected: loses focus (spec + test), helper `focus()` fails.
2. `aria-disabled` + ignore press, no message (proposal) — supported by APG, Primer, React Aria, Base
   UI, Smashing, and by the existing §18.5 rule "pending control keeps the focus".
3. Leave other rows' Remove enabled (each row independent, concurrent removals) — Roselli's
   "don't disable" line; valid only if concurrent mutations are safe server- and cache-side. This is
   the alternative the decision should name; it is a product/data question, not an a11y one.
4. `aria-disabled` + a short message on press ("Wait until … is removed") — Primer's "inactive"
   (performs an action); adds text for a sub-second state; not found as practice for this case.

**Verdict: supported.** Conditions: use Base UI `focusableWhenDisabled` (or the same mechanism the
pending button uses) so it is one pattern; block press/Enter/Space in code; tests for keyboard press.

---

### Q8. End a stale Undo toast in `MutationCache` `onSuccess`

- Source, `@tanstack/query-core` 5.108.1 `src/mutation.ts` `execute()` **[P]**: order on success is
  `mutationCache.config.onSuccess` → `options.onSuccess` (useMutation) →
  `mutationCache.config.onSettled` → `options.onSettled` → `dispatch({type:'success'})` → return data.
  Each is `await`ed. The doc comment says: "On success, the cache's onSuccess/onSettled callbacks run
  before the mutation's own onSuccess/onSettled options".
- `src/mutationObserver.ts` **[P]**: per-call `mutate(vars, {onSuccess})` callbacks run from
  `#notify` on the `success` action, i.e. **after** both of the above; only if the observer still has
  listeners and only for the last `mutate` call. `mutateAsync().then(...)` resolves after
  `execute` returns, so also after them. Trybun shows Undo toasts in `mutateAsync().then` (e.g.
  `use-field-change.ts`, `status-control.tsx`) **[P]** → the global handler closes the old toast
  before the new one is added.
- `src/mutationCache.ts` **[P]** and the docs page
  https://tanstack.com/query/latest/docs/framework/react/reference/interfaces/MutationCacheConfig
  **[P]**: "Global callbacks that fire for every mutation handled by a MutationCache, regardless of
  which component or observer triggered it … defaultOptions can be overridden by each mutation,
  while these callbacks are always called … If a callback returns a promise, it will be awaited".
- Guides **[P]**: useMutation reference — per-call callbacks "fire only for the latest call … and
  only while the component is still mounted"
  (https://tanstack.com/query/latest/docs/framework/react/reference/useMutation); Mutations guide
  example shows useMutation callbacks before mutate callbacks
  (https://tanstack.com/query/latest/docs/framework/react/guides/mutations).
- TkDodo (maintainer): "Automatic Query Invalidation after Mutations" (2024-05-25, upd. 2025-11-25):
  global callbacks "are invoked for every Mutation"; "callbacks on the MutationCache run before
  callbacks on useMutation"; uses `meta` to scope them.
  https://tkdodo.eu/blog/automatic-query-invalidation-after-mutations **[P]**. "React Query Error
  Handling" (2021-09-10, upd. 2023-10-21): global cache callbacks for toasts, run once per request and
  cannot be overwritten. https://tkdodo.eu/blog/react-query-error-handling **[P]**
- Criticism / limits (own reading of the source, verified in code):
  - It fires for **every** mutation, including ones that are not a user's change (background
    writes such as marking read, drafts/uploads if any). Those would silently end an Undo. Practice
    (TkDodo) is to scope global callbacks with `mutation.meta`; so either opt-out meta for
    non-change mutations or opt-in meta for "changes".
  - It does not see changes made outside TanStack mutations (plain `fetch`, server actions,
    navigation). Each such path needs the same call, or must be shown not to exist.
  - If an Undo toast were ever shown in `onMutate` (optimistic), its own mutation's global
    `onSuccess` would close it; today all Undo toasts are added after success, so this holds only
    as long as that stays the rule (worth a test).
  - Not found: any criticism of using the global callback for this purpose; nor a library
    "dismiss on next mutation" feature.

**Verdict: supported** (documented, intended "global callbacks"; order confirmed in source), with
the `meta` scoping above as part of the solution, not an afterthought.

---

### Q9. No timed toasts at all (incl. the bulk-change result toast)

#### Standards

- WCAG 2.2 Understanding 2.2.1: a time limit is "Any process that happens without user initiation
  after a set time"; a toast that disappears after 5 s is acceptable **if** the user can discover
  the same information another way; otherwise it must be turned off / adjusted / extended.
  https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html **[P]**
- 2.2.4 Interruptions (AAA) is not decisive here; not used by the sources below.

#### Practice and voices

| Source | Position |
|---|---|
| Primer, Accessible notifications **[P]** https://primer.style/accessibility/patterns/accessible-notifications-and-messages/ | Toasts "not recommended for use"; 2.2.1 needs a mechanism to keep them "indefinitely until manually dismissed"; use banners (persistent) instead |
| Roselli, Defining "Toast" Messages (2020-01-14, upd. 2026-08-21) **[P]** https://adrianroselli.com/2020/01/defining-toast-messages.html | If they "go away after a few seconds, then you are in violation" (2.2.1); "Do not use toasts, at least not the animated timed version" |
| O'Hara, A toast to a11y toasts (2019-07-08) **[P]** https://www.scottohara.me/blog/2019/07/08/a-toast-to-a11y-toasts.html | Toast = status message; "Time your toast appropriately"; Undo should also exist outside the toast; keep a history |
| Chrome modern-web-guidance (Google, undated) **[P]** https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/persistent-toast-notifications.md.txt | "Prefer persistent toast notifications that remain present until they are dismissed", except frequent low-importance events |
| React Spectrum Toast **[P]** https://react-spectrum.adobe.com/Toast | Timeout optional; minimum 5 s; "actionable toasts will not auto dismiss"; pause on hover/focus |
| Spectrum guidelines / Spectrum Web Components **[S]** | min 5 s / 6 s; design guide allows actionable auto-dismiss if action exists elsewhere (disagrees with React Spectrum) |
| Carbon Notification usage **[P]** https://carbondesignsystem.com/components/notification/usage/ | Toasts persist by default; may time out after 5 s; actionable ones remain until dismissed |
| Atlassian Flag usage **[P]** https://atlassian.design/components/flag/usage | Auto-dismiss flags exist; "Never use auto dismiss flags for any critical warning or error messages"; "Some people require more time" |
| Material: MDC Web snackbar 4–10 s, default 5 s, -1 = none **[S]**; Flutter 3.38 (2025): SnackBar with action no longer auto-dismisses, "aligns with the Material 3 design specification" **[P]** https://docs.flutter.dev/release/breaking-changes/snackbar-with-action-behavior-update |
| GOV.UK Design System | Has no toast component; success = notification banner (persistent on the page) **[P]** |
| Base UI default 5 s, sonner default 4 s (`duration 4000`, https://sonner.emilkowal.ski/toast **[P]**) | Libraries default to timed |
| W3C WAI-IG thread (Michael Livesey, 2025-06-26) **[P]** https://lists.w3.org/Archives/Public/w3c-wai-ig/2025AprJun/0076.html | Informational toasts are not a 2.2.1 failure if the information is available elsewhere |
| Sheri Byrne-Haber (2023-12-11) | Article paywalled; content not read |

#### Disagreement

Many systems and all libraries time informational toasts (4–10 s); the WCAG Understanding text and
the WAI-IG thread allow it when the information is available elsewhere. The accessibility
specialists (Primer, Roselli, Chrome guidance) prefer no timer; everyone agrees **toasts with an
action never time out**, and Atlassian/Carbon say errors/critical messages never time out.

#### For the bulk-change result

A bulk result (e.g. "12 changed, 2 not changed") is the kind of information that is usually not
available elsewhere in that form, so a timer would need 2.2.1 compliance; if it has a link or
action ("Show the 2") it is actionable → no timer everywhere. So no timer is required for it by
most sources, not only allowed.

**Verdict: supported.** Rule "no toast is timed" is stricter than the median system but is the
position of Primer, Roselli, Chrome guidance, and the only one that needs no per-toast judgement
about "available elsewhere". Note for the whole system: a persistent toast must be closable by keyboard
(Close/Escape) and replaced by the next toast (already in `toast.tsx`), otherwise stacking becomes
the new problem.

---

### Q10. After a deletion that navigates away: focus the arrival page's success banner, not the `h1`

- GOV.UK notification banner docs **[P]** https://design-system.service.gov.uk/components/notification-banner/:
  success banner when something "they're expecting to happen has happened"; "add role="alert" so focus
  shifts to the notification banner on page load"; "Position a notification banner immediately
  before the page h1"; open research question about AT users "who might skip straight to the h1".
- govuk-frontend source (main) **[P]**: `notification-banner.mjs` — if `role="alert"` and not
  `disableAutoFocus`, `setFocus(this.$root)`; comment: "focus the element to help some assistive
  technologies prioritise announcing it"; `data-disable-auto-focus` to avoid "a clash with another
  element which should be focused when the page loads". `template.njk`: success → `role="alert"`,
  otherwise `role="region"`. `common/index.mjs` `setFocus` adds `tabindex="-1"` and removes it on blur.
- govuk-frontend issue #1999 (2020-10/11, accessibility clinic) **[P]**
  https://github.com/alphagov/govuk-frontend/issues/1999: both `role="alert"` and focus kept "due to
  a bug with some screenreader" (thought VoiceOver); cannot Tab back to the banner (accepted);
  tabindex removed on blur; risk of two auto-focused things (error summary + banner).
- GOV.UK publishing components "Success alert" **[P]**
  https://components.publishing.service.gov.uk/component-guide/success_alert: "should be focused on
  page load"; role alert.
- MoJ "Confirm an action" **[P]**: banner shown "above the updated page content or the next page in
  the user journey"; no focus guidance; no accessibility findings recorded.
- Gatsby/Fable user testing (Marcy Sutton, 2019-07-11; 5 participants, NVDA/JAWS/magnifier/Dragon/
  switch) **[P]** https://www.gatsbyjs.com/blog/2019-07-11-user-testing-accessible-client-routing/:
  after a route change, focusing a heading was "the best experience"; later advice: skip link
  focused on route change + live announcement of the page. Magnification: wide focus targets cut off
  text.
- **Disagreeing**: Primer Banner accessibility **[P]**
  https://primer.style/product/components/banner/accessibility — for non-critical info "(e.g. a
  success banner)" a live region is enough, no focus; its focus guidance "does not apply to
  scenarios where the user is navigated to a completely new route". USWDS: success alert = 
  `role="status"` (not alert), no focus **[S]**. WebAIM list: focusing the message bypasses the menu
  and H1 **[S]**. WordPress Trac #63985 (2025): reloaded success message not announced; fix =
  focus the message **[S]**.
- Next.js already announces the new page title assertively on each client navigation (repo source,
  **[P]**). Moving focus to the banner at the same time may produce: title (assertive) + focused
  banner; order and whether one cuts off the other differ by screen reader — not tested here.

#### Options

1. Focus `h1` (route-change practice; Gatsby) — the deletion result is then not announced unless a
   live region speaks it; the h1 follows the banner in reading order, so the banner is skipped.
2. Focus the banner placed directly before the `h1` (GOV.UK, GOV.UK publishing; proposal) — the
   result is read first, the next element read is the `h1`; same "where am I" information; cost:
   non-interactive focus target (tabindex −1, removed on blur as govuk-frontend does).
3. Focus `h1`, announce the result via the polite Announcer (Primer-style) — two messages competing
   with Next's assertive route announcer; polite text may be dropped/queued.
4. `role="alert"` without focus — GOV.UK found it unreliable alone (#1999); and alert content
   present at insertion is often not announced (MDN) **[S]**.

**Verdict: supported, with a recorded disagreement (Primer, USWDS).** Strongest support: GOV.UK
docs + source + #1999, GOV.UK publishing success alert, Gatsby/Fable (focus a meaningful element
near the top, not wrapper/body). Conditions: banner immediately before `h1`; `tabindex="-1"` removed
on blur; only one auto-focused element per page (banner vs error summary); test with NVDA+Chrome and
VoiceOver+Safari how Next's route announcer and the focused banner combine (if doubled, the banner
text should not duplicate the title).

---

### Q11. Card dropped on "Done" lands in "Waiting for requester": toast, or new position + announcement with the reason

- dnd-kit Accessibility guide **[P]** https://dndkit.com/guides/accessibility: one off-screen live
  region per `DndContext`; default drop text "Draggable item X was dropped over droppable area Y";
  "we highly recommend that you customize these".
- Atlassian Pragmatic drag and drop accessibility guidelines **[P]**
  https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines: "Live regions
  should provide real-time feedback both during and after an interaction"; "Messages should contain
  the name of the item being moved, as well as its old and new position"; example
  `announce('Task "Clean dishes" moved to list "Doing" from "Todo".')`; focus returns to the trigger
  (drag handle) after the move. Failed/redirected moves: not addressed.
- @hello-pangea/dnd (react-beautiful-dnd) screen-reader guide **[P]**: announces source and
  destination list/position on drop; for a drop outside a target it says so and where the item
  returned — i.e. when the result differs from the drag, the announcement explains what happened.
- Primer drag-and-drop pattern **[P]** https://primer.style/accessibility/patterns/drag-and-drop:
  announce successful moves; prefers "Saved between X and Y" over a bare "saved"; requires a
  non-drag way to do the same move (dialog).
- GitHub engineering blog on sortable lists (2023) **[S]**; React Aria drag-and-drop blog **[S]**:
  drop success/cancel announced via live region.
- Jira: board drops follow workflow transitions; blocked drops snap back without a reason, which
  community threads describe as confusing; Workfront users report cards "move itself to another …
  column" without explanation **[S]** (community forums only).
- **Not found**: any source that announces a *redirected* drop with its business reason; searched
  library docs (dnd-kit, pragmatic-dnd, hello-pangea, React Aria), Primer, Atlassian, Jira/Trello/
  Workfront community, generic "drop not allowed reason" wordings.

#### Options

1. Toast — duplicates what the board shows, sits away from the card, a second live region (toast
   viewport) speaks; Primer advises against toasts for this; inconsistent with the round-1 map
   (no toast for success).
2. Card in its real column, focus on its drag handle there (Atlassian), live announcement naming
   item, from, to (all libraries) **and the reason** (proposal). The reason part extends the
   libraries' rule "announce where it actually is" (hello-pangea for returned items) — own
   reasoning, consistent with NN/g "visibility of system status".
3. Also a visible cue on the card (e.g. its new status label shows "Waiting for requester —
   confirmation") — sighted users otherwise see only a column change, not why; not found as
   practice; own reasoning.

**Verdict: supported (announcement part = established; reason part = own reasoning, no counter-
source).** For the whole system: the same situation exists today in the status picker, which shows an **info
toast** (`status.confirmationRequested`). Whatever is chosen for the board must also replace that
toast (picker keeps focus → announce from the picker), or both stay toasts; a split would be two
patterns for one situation.

---

### Q12. One polite app-wide Announcer vs component-local `role="status"` regions

#### For one (or few) global regions

- Sara Soueidan, Live Regions Part 2 (2024-01-15) **[P]**
  https://www.sarasoueidan.com/blog/accessible-notifications-with-aria-live-regions-part-2/: "A good
  practice is to have only two live regions on the page: one assertive region and one polite
  region"; empty the region between messages; cites ARIA: AT "MAY choose to clear queued changes
  when an assertive change occurs".
- Primer `live-region-element` README **[P]** https://github.com/primer/live-region-element: "Having
  multiple live regions on a page is discouraged so we recommend having a single global live
  region"; must be in the initial HTML; `announce()` and `announceFromElement()`; default polite;
  `clear()` on route change.
- React Aria `LiveAnnouncer` source (main) **[P]**: one global pair of `role="log"` regions
  (assertive, polite); each message appended as its own node and removed after 7 s (so identical
  repeated text is a new node); a 100 ms delay for Safari. React Aria announces grid **selection
  counts** through it ("N items selected"), only while the collection is focused
  (`useGridSelectionAnnouncement.ts`) **[P]**.
- Scott O'Hara, "Are we live?" (2022-02-05, upd. 2022-08-22) **[P]**: regions must exist before
  content; limit the number of regions ("none being the ideal"), many regions announcing at once
  overwhelm.
- ariaNotify (Edge/Chrome; native "announce" API, Chrome Intent to Ship M140) — motivation is the
  fragility of DOM live regions **[S]**; support data conflicting (caniuse vs web-features), not a
  replacement today.

#### For local regions next to the visible text

- WCAG technique ARIA22 **[P]** https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22 and
  Understanding 4.1.3 **[P]**: the visible "5 results returned" element itself has `role="status"`;
  extra off-screen text is allowed "for added context". (Sufficient technique, not the only one.)
- Soueidan Part 1 (2024-01-15) **[P]**: "if the update or message is visible to all users and the
  conveyed text is equivalent to the visible text … you might as well use the same element";
  named regions tell users where an update came from (cart example).
- GOV.UK accessible-autocomplete `src/status.js` (main) **[P]**: its **own** two alternating
  visually-hidden `role="status"` regions (A/B, to re-announce identical text), debounced, and
  **silenced when the input is not focused**.
- O'Hara, "Dynamic results" (2022) **[P]**: counts while typing are of doubtful value; put the count
  in the results heading that takes focus on Enter.

#### Known screen-reader problems

- Hidden regions never announce (Roselli, "Live Region Support", 2026-01) **[P]**; role alert/status
  behaviour varies by AT; Orca ignored `alert`, Narrator ignored `<output>`.
- Identical text: VoiceOver/Narrator may skip a repeat; WordPress `wp.a11y.speak` clears and appends
  a no-break space; alternating regions alone failed in a WebKit report **[S]** (Trac #36853, WebKit
  222189). React Aria's per-message nodes avoid it **[P]**.
- Many regions: compete; queued polite messages can be dropped by an assertive one (ARIA spec via
  Soueidan) **[P]**.
- Live region outside an `aria-modal="true"` dialog is dropped (WebKit 276553, Dominic Mazzoni,
  2024-07-12, NEW; "repros in Chrome too") **[P]**. Base UI dialogs do not set `aria-modal` and keep
  `[aria-live]` out of their `aria-hidden` (`floating-ui-react/utils/markOthers.js`) **[P]** — so
  Trybun's global Announcer is not affected today; it would be if a dialog ever used `aria-modal`.

#### Synthesis

Sources do not say a local visible region is *worse*; they say: few regions, existing before text,
same element when the visible text equals the message, and speak only when relevant to the person's
focus (autocomplete silenced when not focused; React Aria selection only when focused). The two
practices meet in Primer's `announceFromElement` and React Aria: **one global region, text taken
from (or equal to) the visible element, spoken only when the change concerns where the person is**.

#### Options

1. One global polite Announcer, `announce(text)` for all (proposal) — Soueidan/Primer/React Aria/
   O'Hara; fixes count and queueing; needs: identical-text handling (new node per message or clear
   + delay), and a "only when focused/relevant" rule at the call site.
2. Local `role="status"` on the visible text (ARIA22) — fine alone, but N regions on one page (upload
   status, selection count, search count, toast viewport, route announcer) is what O'Hara/Soueidan
   warn against.
3. Hybrid: visible text stays plain (no role), and the component calls the global announcer with the
   same text (Primer `announceFromElement`) — keeps one source of truth for wording.

**Verdict: supported**, best as option 1 with option 3's "announce the visible text" rule. For the whole system:
the toast viewport (polite) and Next's route announcer (assertive) are further regions that stay;
the spec should say that the "one region" rule covers component messages, and record those two as
platform/library regions.

---

### Summary

| Q | Proposal | Verdict | Strongest sources | Better option / condition |
|---|---|---|---|---|
| 7 | `aria-disabled` for other rows' Remove while pending | **Supported** | WHATWG focus fixup + own test (Chromium 159, WebKit 27.2); APG; Primer Button; React Aria `isPending`; Base UI `focusableWhenDisabled` | Name option "don't block other rows" (Roselli) as the alternative; block Enter/Space in code |
| 8 | Close stale Undo in `MutationCache.onSuccess` | **Supported** | query-core 5.108.1 `mutation.ts` (cache → hook → mutate order); MutationCacheConfig docs; TkDodo 2024 | Scope with `mutation.meta` so background mutations don't close Undo; cover non-TanStack writes |
| 9 | No toast is timed | **Supported** (stricter than median) | WCAG 2.2.1 Understanding; Primer; Roselli; Chrome guidance; React Spectrum/Carbon/Flutter-M3 (actions never time out) | Disagreement: most libraries/systems time informational toasts 4–10 s |
| 10 | Focus the arrival page's success banner | **Supported, recorded disagreement** | GOV.UK docs + govuk-frontend source + issue #1999; GOV.UK publishing success alert; Gatsby/Fable | Primer/USWDS: status, no focus. Test with Next's assertive route announcer |
| 11 | New position + announcement with reason, no toast | **Supported** (reason = own reasoning) | Atlassian pragmatic-dnd guidelines; dnd-kit; hello-pangea; Primer DnD | Same rule must replace today's info toast in the status picker |
| 12 | One global polite Announcer | **Supported** | Soueidan 2024; Primer live-region-element; React Aria LiveAnnouncer; O'Hara 2022 | Announce the visible text (announceFromElement); only when relevant to focus; handle identical text |

### Search log

- Kinds searched: specs (WHATWG HTML, WCAG 2.2 Understanding/Techniques, WAI-ARIA APG); official
  docs (TanStack, Base UI, React Aria, Primer, GOV.UK, Carbon, Atlassian, React Spectrum, Flutter,
  sonner, dnd-kit, pragmatic-dnd, hello-pangea); source code (query-core, Base UI, Next.js,
  govuk-frontend, accessible-autocomplete, React Aria); issues/bugs (govuk-frontend #1999, WebKit,
  Bugzilla, WordPress Trac, Jira); practitioners (Roselli, O'Hara, Soueidan, TkDodo, Friedman,
  Sutton); mailing lists (W3C WAI-IG, public-aria-practices); a user study (Gatsby/Fable).
- Left out / not reached: Sheri Byrne-Haber (paywall), CSS-Tricks Pereira (bot check), Material 3
  snackbar page (empty render; used Flutter's M3-alignment note instead), Spectrum design site
  (404), Carbon/Atlassian button focus guidance (not found), NHS design system, Deque (not opened),
  Firefox (binary not installed for the test), screen-reader tests (none run).
- Wordings used per question: 2–5 (e.g. "focused button disabled blur", "aria-disabled criticism",
  "toast auto-dismiss WCAG", "success banner focus after redirect", "drop not allowed reason
  announcement", "identical live region message", "live region aria-modal").
- Stopped when further wordings returned the same sources (Q7, Q9, Q12) or no source at all for the
  specific sub-question (Q11 reason in announcement; Q8 criticism of the global callback).

## Appendix B. Report of the third search (questions 13–17)


Tags: **[P]** primary source opened and read (page, spec or source code); **[S]** seen only in a
search-result or fetch summary; **[T]** own test. **No [T] tests were run for any question**:
behaviour comes from reading the source of the libraries and of Trybun. Screen-reader behaviour was
not checked and stays for QA.

Code of Trybun read for this review [P]: `packages/ui/src/components/{toast,announcer,attachment-list,markdown-editor,alert}.tsx`,
`packages/ui/src/lib/announce.ts`, `apps/web/src/features/attachments/use-attachment-drafts.ts`,
`apps/web/src/features/attachments/queries.ts`, `apps/web/src/features/tickets/components/{ticket-bulk-action-bar,visibility-choice}.tsx`,
`apps/web/src/features/help/components/help-search.tsx`, `apps/web/src/features/comments/components/redaction-dialog.tsx`,
`apps/web/src/features/organizations/components/organization-detail.tsx`, `docs/spec/13-non-functional.md` §13.3,
`node_modules/.pnpm/@base-ui+react@1.9.0…/toast/{store.js,provider/ToastProvider.d.ts,root/ToastRoot.js}`.

---

### Q-A. Untimed toasts: replace or stack?

#### Trybun today [P]
- `toast.tsx` `createToastManager().add`: every new toast closes the **Undo** toast (ADR 0025). Other
  toasts (errors, the bulk-change result) are not closed: they **stack** under Base UI's defaults.
- Base UI 1.9.0 `ToastProvider`: `limit` default 3, `timeout` default 5000. `store.js` `applyLimited()`:
  "the newest `limit` toasts stay visible and the rest are flagged" `limited`; `ToastRoot.js:434`
  makes a limited toast `inert`; `toast.tsx` gives it `opacity-0`. `closeToast` re-runs `applyLimited`
  (store.js:236), so a hidden older toast **comes back** when a newer one closes (a hidden LIFO queue).
- With no timer, stacking means: errors and bulk results pile up until each is closed; a fourth one
  hides the oldest, which is inert (not reachable by F6/Tab) yet still pending.

#### Practice
One at a time:
- Material 3 Snackbar guidelines (Google, live page) [P] https://m3.material.io/components/snackbar/guidelines –
  "Consecutive snackbars must appear one at a time"; "Don't stack snackbars"; actionable ones "remain on
  the screen until the user takes an action … or dismisses it"; "a snackbar with updated information can
  immediately replace an outdated snackbar". Says nothing on an unrelated snackbar arriving over an action one.
- Material 1 (archive, 2014–2016) [P] https://m1.material.io/components/snackbars-toasts.html – "Only one
  snackbar may be displayed at a time"; the first contracts before the second appears (replace).
- MDC-Android `Snackbar.md` (master) [P] https://github.com/material-components/material-components-android/blob/master/docs/components/Snackbar.md –
  "Only one snackbar will be shown at a time. Showing a new snackbar will dismiss any previous ones first";
  `LENGTH_INDEFINITE`: "until it's either dismissed or another snackbar is shown" (the source of ADR 0025).
- Jetpack Compose `SnackbarHostState` [P] https://developer.android.com/reference/kotlin/androidx/compose/material3/SnackbarHostState –
  "at most one snackbar at a time"; a later call "will be suspended until this snackbar is shown and
  subsequently addressed" (FIFO queue; with Indefinite action snackbars an error waits behind the Undo).
- Flutter `ScaffoldMessengerState.showSnackBar` [P] https://api.flutter.dev/flutter/material/ScaffoldMessengerState/showSnackBar.html –
  "at most one snack bar at a time", others queued; Flutter 3.38 breaking change [P]
  https://docs.flutter.dev/release/breaking-changes/snackbar-with-action-behavior-update – action snackbars are
  non-dismissible until acted on (same blocking as Compose).
- Adobe Spectrum v1 guideline, Toast (Wayback 2024-06 and 2026-07-08; live page 404) [P] – "Don't show multiple
  toasts at the same time"; a **priority queue**: an actionable error overrides; actionable toasts "placed in
  queue… Can be pushed back in queue" (an error over an Undo pushes the Undo back, not lost).
- GNOME libadwaita `AdwToastOverlay` / `AdwToastPriority` [P] – one at a time; NORMAL queued, HIGH "displayed
  immediately, pushing the previous toast into the queue".
- eBay Playbook snackbar [P] – "Snackbars do not stack"; "Do replace existing snackbar messages with newer ones".
- Canva Apps toasts [P] – "Only one toast can be shown at a time"; "Avoid stacking or queuing… new toasts should
  replace the previous one".
- GOV.UK Design System – no toast [P]; Notification banner [P]
  https://design-system.service.gov.uk/components/notification-banner/ – "Avoid showing more than one
  notification banner"; else "only show the highest priority".

Stacking:
- React Spectrum: beta (2023) implemented Spectrum v1's priority queue with `maxVisibleToasts: 1` and the code
  TODO "if a lower priority toast comes in, no way to know until you dismiss the higher priority one" [P]; PR
  #5933 "Show all toasts" (2024-02) and PR #7805 "remove toast priority queue" (merged 2025-02-21: "Spectrum
  doesn't use it anymore and it's not part of Toast aria patterns") [P]; 3.0.0 (2025-03-06) stacks all;
  docs [P] https://react-spectrum.adobe.com/react-spectrum/Toast.html – order added, F6/Shift+F6, actionable
  toasts never auto-dismiss. S2 (main 2026) [P]: collapsed stack, 3 visible, "Show all", "Clear all".
- React Aria `useToastState` (main) [P]: default `maxVisibleToasts = 1`, newest shown, older kept and shown
  again in LIFO order; docs [P] https://react-aria.adobe.com/Toast – "When a toast is closed, focus moves to the next toast".
- Base UI Toast docs [P] https://base-ui.com/react/components/toast – limit 3, older toasts `data-limited`
  "rather than removed", F6 to the viewport landmark; `priority` only changes politeness, not order.
- Atlassian Flag [P] https://atlassian.design/components/flag/usage and `@atlaskit/flag` 19.0.15 – stack,
  newest on top, "any older flags below will come to the top"; code: 3 visible, only the top dismissible.
- Carbon Notification (updated 2026-09-30) [P] https://carbondesignsystem.com/components/notification/usage/ –
  toasts stack, new on top, "persist by default", no maximum stated.
- Salesforce `lightning/toastContainer` [P] – `maxToasts` 3, newest on top, Ctrl/Cmd+F6 between toasts; SLDS
  docs [P] – with several toasts use `role="status"`, as alerts would override each other in speech.
- Fluent UI v9 `react-toast` (master) [P] – `limit` default infinite; over the limit "queued and rendered when
  a toast has been dismissed"; docs: Don't "Render too many toasts at once".
- Polaris 13.9.5 ToastManager [P] – collapsed stack, no limit (component deprecated).
- sonner 2.0.8 [P] – `VISIBLE_TOASTS_AMOUNT = 3`, the rest invisible but kept.
- Chakra (max + queue), Mantine (limit 5 + queue + priority), Ant `message` maxCount drops oldest, notistack
  drops oldest but never a persistent one [P except notistack default 3 = S].
- Chrome modern-web-guidance "persistent toast notifications" (Google, a11y edit 2026-11-09) [P] – persistent
  toasts, a container that manages "stacking of multiple toasts", on dismiss "move focus to the next remaining toast".

Accessibility practitioners:
- Primer, Toasts [P] https://primer.style/accessibility/toasts/ – "not recommended"; obscuring "more pronounced
  if multiple toasts stack".
- Red Hat UX [P] – "Stacked toasts can obscure primary actions such as submit buttons".
- Ian Lloyd, "Celebrating with the perfect toast" (2025-05-20) [P] – against stacking ("the whole page could be
  plastered"); with 3+ add "close all".
- Adrian Roselli, "Defining 'Toast' Messages" (2020-01-14, upd. 2026-08-21) [P]
  https://adrianroselli.com/2020/01/defining-toast-messages.html – timed toasts fail 2.2.1; warns about "too many
  messages"; no stack-vs-queue position.
- Scott O'Hara, "A toast to a11y toasts" (2019-07-08, upd. 2025-05-01) [P]
  https://www.scottohara.me/blog/2019/07/08/a-toast-to-a11y-toasts.html – Undo must also exist in the document; nothing on stacking.
- Sheri Byrne-Haber [S] – paywalled; nothing found on stacking. NN/g, Baymard: no article on toast stacking found.

#### Disagreements
- One-at-a-time (Material all versions, Android, Flutter, Spectrum v1, GNOME, eBay, Canva, GOV.UK banners) vs
  stacking (Atlassian, Carbon, Salesforce, Fluent, React Spectrum 3/S2, Base UI, sonner, Chrome guidance).
  Adobe moved from one-at-a-time with priority queue to stacking (2024–2025) because hidden queued toasts were
  invisible to users.
- Within one-at-a-time: replace (MDC-Android, M1, eBay, Canva) vs FIFO queue (Compose, Flutter) vs priority queue (Spectrum v1, GNOME).
- Error over Undo: Undo lost (MDC-Android); error waits behind Undo (Compose, Flutter); error in front, Undo
  pushed back (Spectrum v1, GNOME); both visible (stacking systems).
- No source rests on user research; all are design-system docs and code.

#### Options
1. **Replace: one toast at a time; every new toast closes every current one** (extends today's Undo rule to all
   toasts; Base UI `limit` stays irrelevant). Support: MDC-Android, M1, eBay, Canva; M3 "one at a time".
   Cost: an error with no place that arrives while an Undo is shown closes the Undo.
2. **One visible, queue (FIFO or priority)** – Compose, Flutter, Spectrum v1, GNOME. Rejected: with untimed
   toasts a queued toast is hidden until the person deals with the front one and nothing shows it is waiting
   (React Spectrum's own TODO; Adobe dropped it). Base UI `limit: 1` would give exactly this hidden LIFO queue.
3. **Stack with limit 3 (Base UI default)** – Atlassian, Carbon, Salesforce, React Spectrum, sonner. Rejected:
   untimed toasts accumulate and cover content (Primer, Red Hat, Lloyd); past the limit an Undo is kept but
   `inert` and unreachable; and it contradicts the Undo rule "the next toast replaces it" (two rules for one surface).
4. **Hybrid: replace, except an error does not close an Undo (both shown, or Undo pushed back)** – nearest
   support Spectrum v1/GNOME (push back) and notistack (never evicts persistent). No source prescribes it;
   own reasoning. Rejected: a second rule for a rare case (an error with no place while an Undo is open; a
   failed Undo has already closed its own toast), and every change an Undo reverses has a way back without the
   toast (ADR 0025, WCAG 2.2.1 note in `undoToast`), so the loss is of a shortcut, not of data.

#### Verdict
**Option 1.** One toast at a time; the next toast – of any kind – closes the current one. It is the oldest,
most widespread one-at-a-time rule (Material/Android), the rule ADR 0025 already applies to Undo, and the only
option where an untimed toast can never pile up or hide. Implementation note: generalise the `add`/`promise`
override in `toast.tsx` to close all current and pending toasts (not only `undoToastId`); an `add` with the id
of the current toast still updates it. The bulk-result exception fits: a new bulk change replaces the old result.

---

### Q-B. When to announce a place's status caused by a pointer, drop or paste

#### Trybun today [P]
- `markdown-editor.tsx`: `handleDrop` and `handlePaste` sit on the textarea; both and the hidden file input
  call `addFiles()`, which calls `replaceRange()`, which calls **`textarea.focus()`** before inserting the
  "Uploading…" placeholder. So a drop, a paste or a file chosen with **Attach files** puts keyboard focus in the
  editor at the moment the upload starts. Paste already needs focus in the textarea.
- The status changes come **later and asynchronously**: uploading → checking → available / infected / rejected
  (`use-attachment-drafts.ts`, polling in `attachments/queries.ts` while any item is `quarantine`). By then the
  person may be in another field. The drafts list (`AttachmentDrafts`) is not inside the textarea, so "focus in
  the list" is false even right after a drop.
- `AttachmentItem` announces every state change through the list's own `role="status"` region – in the drafts
  list **and** in `ticket-attachments.tsx` and `comment-item.tsx`, whose states change by polling, also for an
  attachment another person uploaded. Today a viewer hears "file.png: Available" for someone else's file.
- Bulk bar: "{count} selected" in an `aria-live` `Text`; selection changes come from row checkboxes in the
  list (pointer clicks focus the checkbox), select-all and **Clear**. Help search: count changes only by typing in the input.

#### Practice
- React Aria `useGridSelectionAnnouncement` (main, last change 2026-06-02) [P]
  https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/grid/useGridSelectionAnnouncement.ts –
  `if (!state.selectionManager.isFocused …) return` – selection announced only while the collection has focus.
  In React Aria a pointer press also focuses the item, so focus here equals "the person's own action".
- GOV.UK accessible-autocomplete v3.0.2 `src/status.js` [P] – `shouldSilence = !isInFocus || validChoiceMade`:
  silent when the input is not focused (results then are not a reply to typing).
- React Aria DnD `DragManager.ts` (main) [P] – announces "Drop complete" only for virtual (keyboard / screen
  reader) drags; `useDrop.ts` (pointer and OS file drops) announces nothing itself.
- Uppy 6.0.9 Dashboard [P] – upload status in `role="status"` (StatusBar) and errors in a `role="alert"` Informer,
  spoken whatever the focus; `superFocusOnEachUpdate` moves focus into Uppy only if focus is already there or
  nowhere, "to avoid focus jumps if we do something else on the page" – focus decides focus moves, not announcements.
- WordPress Gutenberg v24.6.0 `components/src/notice` [P] – `useSpokenMessage` speaks every notice on mount via
  `speak()`; image upload errors are `createErrorNotice(…, { type: 'snackbar', explicitDismiss: true })`
  (`block-library/src/image/edit.tsx`) – spoken regardless of focus.
- `github/file-attachment-element` 3.2.0 (2026-08-03) [P] – handles drop/paste, dispatches events, no ARIA and no
  announcement: the host page owns it. github.com itself not checked (needs a session).
- W3C technique ARIA25 (updated 2026-03-09) [P] https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA25 – upload
  progress through a polite live region, conveyed "without focus being moved"; no focus condition.
- WCAG 2.2 Understanding 4.1.3 (updated 2026-10-04) [P] https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html –
  status message = result of an action; examples follow a user action ("After a user presses…"); no focus
  condition; warns not to be "too 'chatty'" / "unnecessarily interrupt".
- Wix Design System LiveRegion [S], Sara Soueidan Parts 1–2 [S] – live region when focus stays put and the user
  must know about changes; nothing about pointer-only actions.
- Primer, Atlassian media picker, GitLab, react-dropzone: no rule found on announcing upload status by focus
  (searched; Atlassian code is private). GitLab and react-dropzone announce nothing [P via Q-D agent].

#### Finding
No source uses "focus in the place" as the rule for an **asynchronous result of the person's own action**:
ARIA25, Uppy, WordPress and WCAG 4.1.3 speak such results wherever the focus is. The two focus conditions found
(React Aria, GOV.UK autocomplete) guard **synchronous** feedback, where focus in the place is the same as "the
person just did it", and they exist to stay silent about changes the person did not cause. So focus is a proxy
for "own action", and it fails for uploads (the result arrives after focus moved on). The pointer/drop start
itself is not the problem in Trybun: the editor takes focus on drop.

#### Options
1. Keep "only while the focus is in the place". Rejected: silences the person's own upload failure or scan
   result once they move to the next field; no source does this for async results.
2. **"Announce when the person's own action in that place caused it – by keyboard, pointer, drop or paste –
   including its later results; stay silent when someone or something else changed it."** Support: WCAG 4.1.3
   examples, ARIA25, Uppy, WordPress (async results spoken), React Aria / GOV.UK (silence for changes not
   caused by the person). For selection and search it gives the same result as today's focus rule.
3. Announce every change of every place. Rejected: the "chatty" warning of 4.1.3; today's polled attachment
   lists already do this for other people's files.

#### Verdict
**Option 2**, phrased as above. Consequences: the drafts list (the person's own uploads in the open form)
announces its state changes through `announce()` with the row's visible text; the attachment lists of a ticket
and of a comment, which change by polling, stay silent (an infected/rejected own file is already reported by
the in-app notification, §13.3); the bulk bar announces the count after the person's selection actions; help
search after typing. Own reasoning, marked: where "own action" ends for a file already posted with a comment
(still "Checking…") – I propose silent, relying on the in-app notification.

---

### Q-C. Kanban drop announcement and drag libraries

Detailed source reading (npm tarballs and GitHub at tags; nothing executed). All [P] unless marked.

| Library | Own live region | Instructions element | Silence / replace | Second region avoidable? |
|---|---|---|---|---|
| `@dnd-kit/core` 6.3.1 (2024-12-05) + `@dnd-kit/accessibility` 3.1.1 | Always: `<div role="status" aria-live="assertive" aria-atomic="true">` per `DndContext` (`Accessibility.tsx`, `LiveRegion.tsx`); `accessibility.container` only portals it | `display:none` div, `aria-describedby` | `useAnnouncement`: `if (value != null) setAnnouncement(value)` – a callback returning `undefined` says nothing new but **leaves the previous text** (issue #1750, closed "legacy"). All four callbacks returning `undefined` → region stays empty | **No** – the empty region cannot be removed. Issue #2220 (open, 2026-12-06) asks for an exposed `announce()` |
| `@dnd-kit/dom` / `@dnd-kit/react` 0.5.4 (0.6.0-beta 2026-12-12) | `Accessibility` default plugin appends `role="status" aria-live="polite" aria-atomic` to `document.body`; no container option (issue #2185 / PR #2196 open) | hidden div + sets `role`, `aria-roledescription`, `aria-describedby`, `aria-pressed`, `tabindex` on activators | `Accessibility.configure({announcements…})`; or filter the plugin out of `defaultPreset.plugins` | **Yes** by removing the plugin – the app must then supply role, roledescription, instructions (i18n) and pressed state. Bug #2210 (open, 2026-11-30): with `dragend` → `undefined`, a debounced drag-over text is spoken ~500 ms after the drop – so "silence only the drop" is unsafe |
| Atlassian pragmatic-drag-and-drop core 4.0.1; live-region 2.1.0 (2026-08-29) | Core: **none**. Optional `announce()` creates one `role="status"` div on `body`, written after 1000 ms | none | Just don't use the package; call the app's `announce()` | **Yes**, by construction. Docs say `role="alert"`, code says `role="status"` ("with role="alert" the message was not reliably read when focus changed") |
| `@hello-pangea/dnd` 18.0.1 (2025-02-09) | Always: `<div aria-live="assertive" aria-atomic="true">` per context (`use-announcer.ts`) | hidden div with `dragHandleUsageInstructions` | `provided.announce` must be called **synchronously** (expires after `setTimeout(0)`, one call only, `expiring-announce.ts`); otherwise the default English message is spoken. `announce('')` as a silencer is undocumented, unverified | **No** |

Default drop texts: dnd-kit "Draggable item {id} was dropped over droppable area {over.id}" (names the target,
wrong for a redirected card); hello-pangea "You have moved the item from position X in list {source} to list
{destination}…". Focus after a keyboard drop: dnd-kit (`RestoreFocus` / `Feedback`) and hello-pangea (focus
marshal) refocus the card **by id**, so a card re-mounted in another column gets focus; pragmatic leaves focus
to the app and its guidelines tell the app to restore it.

Reference systems: Atlassian pragmatic-dnd guidelines (commit of 2026-12-16) [P] – no keyboard dragging in core,
a "move to…" menu as alternative, "Tell the user what they achieved" naming item, old and new list. Primer
drag-and-drop pattern [S] – announces moves ("Saved between X and Y"), nothing on redirected drops. React Aria
`DragManager` [P] – one global `LiveAnnouncer`, generic "Drop complete." (never names a target, so never wrong,
never explains). No source found that announces a drop redirected for a business reason (searched again; same as P11).

Timing: the redirect must be known **at the drop, on the client** (the "needs requester confirmation" fact is
ticket data), with optimistic placement as hello-pangea's docs prescribe; a server failure afterwards is an
error situation of its own. A text known only after the server answers cannot go through hello-pangea's
`announce` (expires) or dnd-kit's callbacks (synchronous).

#### Options
1. **The library's drop announcement is silenced or absent; the app says the one sentence through `announce()`.**
   Clean in pragmatic-dnd (no library region) and in `@dnd-kit/react` with the `Accessibility` plugin removed;
   partial in `@dnd-kit/core` (one message, but an empty extra region remains); poor in hello-pangea (region
   always present, silencing undocumented).
2. **The library's region speaks the drop text with the reason.** Keeps a second region in dnd-kit and
   hello-pangea (breaking the one-region rule), uses assertive politeness in `@dnd-kit/core` and hello-pangea
   (the app's region is polite), and does not exist in pragmatic-dnd.

#### Verdict
**Option 1.** It is the only option that keeps one announcement and one region, and it makes the library choice
part of the decision: **pragmatic-drag-and-drop** fits without exceptions, **`@dnd-kit/react`** fits if its
`Accessibility` plugin is removed and the app supplies the ARIA attributes and instructions; `@dnd-kit/core`
6.3.1 and `@hello-pangea/dnd` 18.0.1 cannot meet the one-region rule (a recorded exception would be needed).
During-drag messages (picked up, over column) go through the same `announce()`.

---

### Q-D. Where attachment upload failures are shown

#### Trybun today [P]
`use-attachment-drafts.ts`: a file over the size limit → `reject()` = error toast, no row (l. ~107–110); a
failed upload → row removed + error toast (l. ~120–131); over 10 files → one error toast listing the extra
names, no rows (l. ~136–147); a draft gone while the form is open → removed from the form's ids and from the
text + toast "File {name} is no longer available" (l. ~178–186; spec §13.3 line 85). `markdown-editor.tsx`
replaces a failed upload's "Uploading…" placeholder with nothing.

#### Practice (all [P] unless marked; read by a research agent and summarised here)
Row per file with its error:
- Carbon `FileUploaderItem` (React main) and story `drag-and-drop-single` – a refused file (size/type) gets a row
  with `invalid`, subject "File size exceeds limit", body, delete X; error `role="alert"` in the row, tied to the
  delete button by `aria-describedby`. Usage https://carbondesignsystem.com/components/file-uploader/usage/:
  "When a specific file cannot be uploaded successfully it will show an error state".
- Visa Product Design System, File upload (2026) https://design.visa.com/patterns/file-upload/task-flows/ –
  wrong type/size: inline error; several failures: a section message **plus** "an error state and inline message
  for each file"; "Replace the progress indicator with an inline action enabling the user to retry"; `role="status"`
  for upload results; "Retry uploading [File name]", "Delete [File name]".
- Uppy 6.0.9 – a failed upload **keeps its row** with error and retry; restrictions (size, count, type) are refused
  before a row exists and reported in the timed `role="alert"` Informer (toast-like).
- MOJ multi-file upload (2021, "to be reviewed") – row per file, error in the row + polite status; error rows have
  no Delete (a gap).
- react-dropzone 20.2.3 – "Rejected files" list with each file's errors; only the surplus over `maxFiles` is rejected.
- Ant Design Upload – failed upload keeps its row (`status: 'error'`); refusals in demos via toast (counter-example).
- GOV.UK #5813 (practitioner, DWP, 2026-04-14) – "inline, per-file error states with clear recovery actions, not
  toast notifications". Opinion, not guidance.

One message at the control:
- GitHub classic comment box (Primer CSS `form-validation.scss` until 2023-03-28; saved markup 2021) – one bar
  under the textarea: "Yowza, that's a big file. Try again with a file smaller than 10MB.", "We don't support that
  file type…", "Something went really wrong… Try again"; no aria-live.
- Primer React MarkdownEditor (drafts, v36) `_useFileHandling.ts` / `Footer.tsx` – a failed upload's placeholder
  is **replaced in the text** by `<!-- Failed to upload "name" -->` (seen in real github.com content, alphagov
  #5813, 2025-02-28); refused types → one footer message with `aria-live="polite"`.
- GitLab `dropzone_input.js` / `_hints.html.haml` – one "Attaching the file failed. Try again or attach a new file."
  under the textarea; no live region.
- GOV.UK File upload (5.9.0 / 5.13.0) https://design-system.service.gov.uk/components/file-upload/ – one field,
  standard error message ("The selected file must be smaller than 2MB", "…could not be uploaded – try again",
  "You can only select up to [n] files at the same time").
- Polaris DropZone – one Banner above the drop zone listing each refused file. eBay Playbook – size error above
  the input; failed upload in a retry snackbar (counter-example).

Toasts are advised against: Primer Toasts page ("not recommended"), DWP file upload research (2026-03-17:
feedback "too subtle, disappears too fast, or is too far from the upload control"), Roselli. WordPress
Gutenberg uses an untimed snackbar for image upload errors [P, see Q-B] – a counter-example.

Material 3, Fluent 2: no upload guidance [S]. Atlassian: no public guidance [S]; Jira reports over-limit files
only at save (JRACLOUD-70142, a bug) [P]. NN/g, Baymard: no upload-specific article; NN/g (Flaherty, 2024-01-17)
[P]: validation "is contextual and applies to a specific user input".

Unavailable draft (gone after the fact): only Uppy Golden Retriever [P] – unrecoverable files stay as "ghost" rows
with "Re-select", plus a message over the list. Thunderbird bug 494415 and Jira (error only at send) are
recorded as poor UX; silent removal with the reference left behind is a recorded Mozilla bug (750254) [S].
Evidence is thin; the rest is own reasoning.

#### Disagreements
Refused file: row (Carbon, Visa, react-dropzone) vs one message at the control (GitHub, GitLab, GOV.UK, Polaris)
vs toast (Uppy, Ant). The one-message systems have **no per-file list**; Trybun has one, which is where Carbon
and Visa put the error. Failed upload: almost everyone keeps the item (row or text marker); nobody found deletes
it silently as Trybun does. Announcement: Carbon `role="alert"` per row, Visa/MOJ polite status, GitHub/GitLab none.

#### Options
1. **A refused or failed file keeps (or gets) a row in the drafts list with its error text and Remove; Retry
   when the failure is transient (network, 5xx).** The row's text is said through `announce()` (rule A: inline
   error + announce; Q-B: the person's own action). Over-count: each surplus file gets a row "Not added: at
   most 10 files at once" (react-dropzone rejects each surplus file) – or one message at the list naming them
   (Visa, Polaris); I prefer rows, one pattern for every refusal (own reasoning on that detail).
2. **One inline error at the attach control / under the editor** (GitHub, GitLab, GOV.UK) – right for editors
   without a file list; in Trybun it would put the error away from the file's row that already shows its state.
3. **Toast (today)** – contradicts rule A; advised against by Primer, DWP, Roselli.

Unavailable draft: (a) **row stays with the error "no longer available" and Remove, text references and the id
removed from the form as now, error said through `announce()`** (rule A: the error has a place – the row);
(b) announcement only, row removed – the place disappears with the error; (c) toast – rejected by rule A.

#### Verdict
**Option 1** for refused and failed files, and **(a)** for an unavailable draft. The failed placeholder in the
text may then be removed as today, because the row carries the trace (Primer instead keeps a comment in the
text; with a row this would say it twice – own reasoning). Spec §13.3 line 85 and the toast text change with it.
Gap: evidence for the unavailable-draft case is one system (Uppy); the rest is rule A applied.

---

### Q-E. `Alert` and its built-in `role="status"`

#### Trybun today [P]
`alert.tsx` always renders `role="status"`. Uses:
- Archived banners – `organization-detail.tsx`, `project-settings.tsx`, `team-ticket-view.tsx`, `ticket-view.tsx`,
  portal projects page: rendered with the page when the record is archived; after **Archive** the banner is
  inserted by a re-render and focus moves to **Unarchive** inside it (ADR 0030).
- `visibility-choice.tsx`: the warning is **dynamic** – rendered only when `value === 'all_customers'`, i.e. right
  after the person picks that radio (focus on the radio).
- `redaction-dialog.tsx`: **static** – rendered with the dialog's content when the dialog opens.

#### Practice and documentation
- Live regions speak **changes**, not content present when the region appears: MDN alert role [S] ("for content
  that is dynamically displayed, not for content that appears on page load"); APG quoted in WordPress Trac
  #47111 [S] ("screen readers do not inform users of alerts that are present on the page before page load
  completes"); TPGi older test [S] saw alerts read during load (flagged as outdated).
- Scott O'Hara, "Are we live?" (2022-02-05, upd. 2022-08-22) [P]
  https://www.scottohara.me/blog/2022/02/05/are-we-live.html – "Dynamically injecting a live region node" is
  "consistently the least supported way"; keep few live regions so they don't all start "barking".
- Adrian Roselli, "Live Region Support" (2026-01-14) [P] https://adrianroselli.com/2026/01/live-region-support.html –
  tests pre-existing regions only (not injection, not `role="status"`); warns that a focus move can be mistaken
  for the live announcement; VoiceOver macOS 26 announces `<output>` twice.
- Double reading when focus moves to an alert: Nick Bromley on w3c-wai-ig (2023-08) [P]
  https://lists.w3.org/Archives/Public/w3c-wai-ig/2023JulSep/0146.html – "once due to the alert and once due to the
  shift in focus… may read the message more than twice"; Michael Livesey disagrees with moving focus to an alert at all.
- Design systems' banner/alert roles:
  - GOV.UK notification banner, govuk-frontend v6.6.0 `template.njk` [P] – `role="region"` + `aria-labelledby`
    by default; `role="alert"` only for the success type, which is also focused on page load.
  - Primer `Banner`, @primer/react 38.49.0 [P] – `<section>` with `aria-labelledby` (title), `tabIndex={-1}`, **no
    live role**; accessibility page [P] https://primer.style/product/components/banner/accessibility/ – a dynamic
    banner is announced "via a live region, without moving focus", or focus moves to it if essential.
  - Atlassian `SectionMessage` 10.3.1 [P] – plain `<section>`, **no role**.
  - Carbon `InlineNotification` (React main) [P] – `role` prop, default `'status'` (`'alert' | 'log' | 'status'`).
  - Polaris `Banner` (main, 2026-09) [P] – `role` alert for warning/critical, else status, `aria-live` polite, and a
    `stopAnnouncements` prop ("Disables screen reader announcements…").
  - shadcn/ui `Alert` (new-york-v4) [P] – always `role="alert"` (the origin of Trybun's Alert, changed to status).
- GOV.UK radios conditional reveal, govuk-frontend v6.6.0 `radios.mjs` [P] – revealed content gets only
  `aria-controls`; nothing is announced.

#### Findings
- On page load the role does nothing useful (not announced) but makes the banner a live region.
- After Archive, the banner is a **newly inserted** live region with content: unreliable to announce (O'Hara),
  and where it is announced, the focus move to Unarchive reads again – the double reading Bromley describes. ADR
  0030 already gives this situation focus; the role only adds a second, unpredictable channel.
- The visibility warning is a change caused by the person's choice in that place: under Q12 / Q-B it is said
  through `announce()` with its visible text. As an injected `role="status"` it may or may not be spoken today.
- The redaction warning is static content of a dialog that has just opened: no announcement is due.
- Systems split: no live role (GOV.UK default, Primer, Atlassian) vs live role with opt-out (Carbon, Polaris,
  shadcn). The ones without a live role pair the banner with a live region or focus – Trybun's model.

#### Options
1. **Drop the role: `Alert` is static.** Dynamic cases speak through `announce()` (visibility warning) or focus
   (archived banner, ADR 0030). Matches GOV.UK default, Primer, Atlassian, and the one-region rule.
2. **A prop (`role`/`live`) defaulting to static** (Carbon / Polaris model). Rejected now: no consumer needs a live
   `Alert` once the visibility warning uses `announce()` – a capability for a presumed need (project rule), and
   a second way to speak on the page.
3. Keep `role="status"` – rejected: second region per banner, double reading after Archive, unreliable on insertion.

#### Verdict
**Option 1.** Remove `role="status"` from `Alert`; `visibility-choice.tsx` calls `announce()` with the warning's
visible text when the person picks "All customers"; archived banners rely on the focus move (ADR 0030);
`redaction-dialog.tsx` needs nothing. Related, not decided here (own reasoning): Primer and GOV.UK make a banner
a named landmark (`section`/`region` + `aria-labelledby`); that is a separate question for the banner component.

---

### Sources and tests (all questions)
- **Practice:** as listed per question (Material/Android/Flutter, Spectrum, React Aria, Base UI, Atlassian,
  Carbon, Salesforce, Fluent, Polaris, sonner, GOV.UK, Primer, GitHub, GitLab, Uppy, WordPress, react-dropzone,
  MOJ, Visa, dnd-kit, pragmatic-dnd, hello-pangea), checked in docs and source.
- **Documentation:** WCAG 2.2 Understanding 4.1.3, technique ARIA25, MDN (summary), library docs above.
- **Tests:** none. Screen-reader behaviour (injected `role="status"`, double reading, drop announcements) to be
  checked in QA with NVDA/JAWS/VoiceOver.
- **Search:** standards, official docs, library source and issues, design systems, practitioners' posts and
  mailing lists. Left out or blocked: github.com live UI (needs a session), Fluent 2 and Spectrum 2 design sites
  (404), Queensland DS and Salesforce file selector (403), Byrne-Haber (paywall), Atlassian media picker (private).
  Summary-only: MDN alert role, APG quote via WordPress Trac, TPGi, Primer drag-and-drop page, Soueidan, Wix.
  Searches stopped when new wordings returned the same sources.
- **Own reasoning (marked in the text):** Q-A option 4; Q-B the end of "own action" for posted files; Q-D rows for
  over-count files and the unavailable-draft handling; Q-E the landmark remark.

### The whole system
- Q-A: one surface (toast region) gets one rule, the one ADR 0025 already uses for Undo.
- Q-B: one rule for all three places of P12, and it decides the polled attachment lists too.
- Q-C: the board follows P11's single announcement and the one-region rule; it constrains the library choice.
- Q-D: upload failures move from toasts to the place (rule A), the drafts list, same as other inline errors.
- Q-E: removes per-component live regions, consistent with P12 (one `Announcer`).

### Remaining gaps
- No screen-reader test was possible here; behaviour of live regions on insertion and after focus moves comes
  from practitioners' tests, not ours – to be confirmed in QA.
- Q-D unavailable draft: practice is thin (one system); the recommendation is rule A applied.
- Q-C: `@dnd-kit/core` and `@hello-pangea/dnd` cannot satisfy one region; choosing one of them would need a recorded exception.

## Appendix C. Reports of the fourth search (questions 21–25)

Verbatim reports of the three research agents of 2026-12-17 (headings demoted).

### C.1 Confirm-button labels (question 24)

#### Findings: confirm-button labels in confirmation dialogs

#### Q1 – Discard dialogs for unsaved text

These are the options found and who uses them.

- **A bare verb, "Discard", with a "Keep editing" Cancel.**
  - **Shopify Polaris, read in full.** Source: the "Actionable language" content guideline at commit 416f25c~1 in the Shopify/polaris repo. That page was removed from the repo on 2025-01-07 and its URL now redirects to shopify.dev. Its "Discarding changes while on a page" section says: primary Do "Discard", Don't "Cancel"; secondary Do "Keep editing", Don't "Go back" or "Cancel". The title is "Discard unsaved changes?" and "Discard?" is listed as a Don't.
  - **Polaris Alert README v2.7.0, read in full (unpkg):** gives the same labels.
  - **AOSP Contacts, read in full** (android.googlesource, res/values main): title "Discard changes?", buttons "Discard" and "Cancel".
  - **NN/g "UI Copy" by Anna Kaley, 2019-03-03, read in full:** cites Google Calendar's "Discard" button on its unsaved-changes dialog as a good example.
- **Verb + object, "Discard changes", with a "Continue editing" Cancel.**
  - **GitLab source, read in full** (gitlabhq mirror, master): `work_item_comment_form.vue` (cancelling a comment edit), `work_item_description.vue` (description edit) and `create_work_item_cancel_confirmation_modal.vue` (new issue form) all use the pair "Discard changes" / "Continue editing".
  - **Older GitLab notes, `noteable_note.vue`:** "Cancel editing" / "Continue editing", with the question "Are you sure you want to cancel editing this comment?".
  - **Other strings in GitLab's `gitlab.pot`:** "Keep editing", "Discard changes and switch", "Discard draft and continue". GitLab's own wording is not uniform.
  - **Polaris Alert v1.8.3 example:** "Discard changes" / "Continue editing". The v2.x guideline replaced this.
  - **Tangled issue #381** (forge, about 10 months old, no exact date): proposes "Discard changes" / "Keep editing" and says GitHub and GitLab already have such a dialog.
- **GitHub web:** I could not confirm the exact labels on github.com when cancelling an edited comment. Primer's ConfirmationDialog page defaults to "OK"/"Cancel" with "Delete" in its examples. Primer's "Saving" pattern only mentions `beforeunload`, and its guidance says to add the item's name where the change might be unclear. Primer has no discard guidance.
- **Gmail, Slack, Linear, Jira:** nothing primary found. Jira community threads show inconsistent behaviour: comments prompt, but Escape in the description editor discards silently.

**Cancel button wording found:** "Keep editing" (Polaris rule, GitLab wiki), "Continue editing" (GitLab work items), "Cancel" (AOSP, Microsoft, Apple). Apple HIG says "Always use 'Cancel'" for a button that cancels the alert's action (Alerts page, change log last entry 2024-02-02, read in full via its JSON endpoint).

**Polish wording:**
- AOSP Contacts pl: "Odrzucić zmiany?" / "Odrzuć" / "Anuluj". AOSP Messaging pl also uses "Odrzuć".
- Element pl (below) uses "Potwierdź usunięcie".
- GitLab pl_PL leaves these strings untranslated (empty).
- I did not reach Polish GitHub or Microsoft localisations; GitHub is not localised.

#### Q2 – Redaction confirm

There is no design-system guidance on redaction specifically. Real products:

- **Element (Matrix), read in full** (`en_EN.json` and `pl.json`, develop branch):
  - Single redaction: confirm "Confirm Removal" (pl "Potwierdź usunięcie"), question "Are you sure you wish to remove (delete) this event?", with an optional reason field.
  - Bulk: "Remove %(count)s messages" (pl "Usuń %(count)s wiadomości").
- **Gerrit admin comment deletion,** which replaces the content and asks for a reason (`gr-confirm-delete-comment-dialog.ts`, master): header "Delete Comment", confirm label "Delete" (bare verb).
- **GitLab comment delete:** "Delete comment" / "Delete internal note" (verb + object).

#### Q3 – The rule "verb + object" versus a bare verb

Sources for a specific verb, and a noun when it is needed:

- **NN/g "Confirmation Dialogs"** (Nielsen, 2018-02-18, read in full): buttons should "summarize what will happen", e.g. "Delete file" / "Keep file".
- **NN/g "UI Copy" (2019):** add a noun after the verb "to disambiguate", e.g. "Delete Folder".
- **GOV.UK button guidance (read):** starts with a verb and adds an object when the verb alone is unclear ("Add another address"). The warning-button example is "Delete account".
- **Atlassian modal-dialog guidance:** the button matches the title ("Fork repository"), but also "Select a template" → "Select".
- **GitLab Pajamas modal:** "Set status"/"Remove status" instead of "Save"/"Delete"; its example is "Yes, delete project".
- **Carbon:** "Add, Delete, Save"; avoid "OK"/"Done"; title and button reflect the action. No explicit noun rule.

Sources that argue for a bare verb, or make exceptions:

- **Polaris** (2023–2024 guideline, read): buttons normally use {verb}+{noun}, but in confirmation modals "the call to action text on the buttons doesn't have to follow the {verb}+{noun} pattern… one word calls to action can be used". Deletions: "We keep it short and don't use {verb}+{noun}". The object goes in the title instead ("Delete 2 collections?").
- **Splunk style guide (read):** "For buttons inside dialog boxes, omit the noun… if it is already communicated clearly in the dialog box header" (title "Create dashboard" → button "Create").
- **Microsoft Fluent 2 dialog usage (read):** "Limit labels to one or two words. Usually a single verb is best", with "Delete or Delete file" given as the noun-for-clarity example. The title "Delete this file" sits with "Delete"/"Cancel".
- **Microsoft Windows dialogs (Learn, updated 2026-07-17, read):** "Delete file permanently?" → "Delete" / "Cancel".
- **Apple HIG:** one- or two-word titles; examples "Erase", "Convert", "Clear", "Delete".
- **Atlassian warning messages:** CTA of 1 or 2 words.
- **GNOME HIG:** a "specific imperative verb", nothing on nouns.

**Where sources disagree:** all of them reject OK/Yes/No. They split on the object:
- Required or preferred: NN/g, GitLab, GOV.UK when the verb is unclear, Atlassian by title match.
- Explicitly omitted when the title names the object: Polaris, Splunk, Fluent ("usually"), Microsoft and AOSP practice.
- "Discard" itself: Polaris lists it as a Don't for deletions but a Do for unsaved changes.

#### Coverage

- **Read only as search summaries:** Material 2/M3 "Discard draft?" example (cancel/discard); Workday ("Discard Changes" cited as a case where the noun helps); Dialpad, Elastic, Siemens.
- **Not reached:** the Material 3 and M2 pages (JS-rendered, empty); Adobe Spectrum alert dialog (404); SAP Fiori draft handling (403); Salesforce Lightning (JS); the GitHub web UI live; Gmail, Slack and Linear UIs; Microsoft and Google Polish localisations beyond AOSP.
- **Not tested:** no real UI test was run, because these need logged-in products.
- **Other limits:** GitHub code search hit its rate limit mid-way. Element's other English or Polish discard strings were not checked.
- **Why the search stopped:** further wordings brought back the same sources.


### C.2 The error in a dialog or form, and closing while pending (questions 22, 25)

#### A. Form-level or server error inside a dialog or form: plain text or icon/alert?

**What the systems do**

Most systems use a contained alert component with a severity icon. Only GOV.UK uses no icon.

- **Primer (source read, `primer/react` main):**
  - `Banner` variant `critical` always renders `StopIcon`; a custom icon is allowed only for info/upsell.
  - `InlineMessage` `critical` renders `AlertIcon` (`AlertFillIcon` at small size). Its status is alpha, a11y-reviewed 2025-01-08.
  - The field error (`InputValidation`) uses `AlertFillIcon`, 12px.
  - So the form-level and field-level errors use different components, and both carry an icon. The Stop icon on Banner is a different icon from the field's Alert icon.
  - The Primer forms pattern (read in full): for 3 or more errors, use a summary in a Banner at the top of the form; "When the Banner appears, it should be focused". It gives no icon guidance.
- **Carbon (source plus usage pages read):**
  - The Modal usage page says invalid entries keep the modal open with an inline error; for server-side failures "an inline notification should appear".
  - The forms pattern says to use an inline notification plus inline errors.
  - `InlineNotification` kind `error` uses the `ErrorFilled` icon. A field's invalid state uses `WarningFilled` inside the input.
  - So the two levels use different components and different icons, and both have an icon.
- **Spectrum S2 (source read):**
  - `InlineAlert` shows an icon for every non-neutral variant: negative uses AlertTriangle, with localized alt text.
  - It has an `autoFocus` prop. The docs say it is "often used in form validation, providing a place to aggregate feedback".
  - The field error shows the same AlertTriangle icon when `showErrorIcon` is set.
  - So the shape differs (bordered container vs. caption text), but the icon is the same.
- **Fluent v9 (source read):** `MessageBar` intent `error` uses `DiamondDismissFilled`.
- **Shopify, Polaris successor (alerts guidance read in full):**
  - "Avoid using modals to handle error messages. Only place an error message inside a modal if the modal itself is experiencing an error."
  - Errors for a card, section or modal go "near the top of the affected element".
  - "pair the error message with an error icon" (not colour alone), and "Use red for error message text".
  - A search summary (not read in full) said Polaris recommends a critical Banner at the top of long forms, with focus moved to it.
- **Atlassian (usage pages read):**
  - The Section message page gives no form or modal guidance. Icon and colour follow the appearance, and "Ensure that the accompanying text clearly explains when the message is a warning or error."
  - The Modal dialog page says "Don't rely on color alone to indicate severity" and to label the warning and error icons.
- **GOV.UK (SCSS source plus component page read):** the clear exception.
  - The error summary is a box with a red border and a heading ("There is a problem"). It has no icon and takes focus automatically (change of Feb 2025).
  - The field error message is bold red text with a visually hidden "Error:" prefix, also without an icon.
  - So the two levels differ in shape, and neither uses an icon.

**Accessibility and NN/g**

- **WCAG 1.4.1 Understanding (read):**
  - Failure F81 is error fields shown only by colour.
  - G14 (the information is also available in text) is a sufficient technique. Visible text that makes the error clear therefore meets 1.4.1 without an icon. An icon is not required.
  - I did not open 1.4.11. It applies to an icon only as a graphical object needed to understand the content, and it does not require one.
- **NN/g:**
  - "Error-Message Guidelines" (May 2023, read): use "noticeable, redundant, and accessible indicators" and never colour alone. Icons are named as one of several redundant cues.
  - "10 Design Guidelines for Reporting Errors in Forms" (2019, reviewed Dec 2024, read): pair colour with an icon. A top summary should not be the only indication.

**Where sources disagree**

- On the icon: GOV.UK uses none, at either level. Every component library checked (Primer, Carbon, Spectrum, Fluent, Shopify, Atlassian) puts an icon on the error alert.
- On "same visual as a field error": no system uses the identical treatment. Form-level is a container (banner, inline notification, inline alert, summary box); field-level is a text line. Only Spectrum also shares the exact icon.

**Not reached or only seen in search results**

- Polaris React Banner page (it redirects), Atlassian forms pattern (404), Atlassian inline message page, Material 3, Baymard.

#### B. Closing a confirmation dialog while its action is in progress

**What the libraries do**

The systems split. Some keep Cancel working, Carbon disables it, and no library or spec blocks closing on its own.

- **Primer `ConfirmationDialog` (source read):**
  - It has separate `confirmButtonLoading` and `cancelButtonLoading` props. Cancel and Escape still call `onClose` while confirm is loading.
  - A loading button gets `aria-disabled="true"`, its onClick is removed, and it stays focusable with a "Loading" announcement. It does not use native `disabled`.
  - It is `role="alertdialog"`, and Cancel is focused first for dangerous actions.
- **Carbon `Modal` (source read):**
  - While `loadingStatus !== 'inactive'`, the secondary (Cancel) and primary buttons get native `disabled`, and the footer gets `aria-busy`.
  - However, the Escape handler and the close (X) button are not gated by loading, so they still call `onRequestClose`.
  - The usage page says only "The primary action button should be disabled while loading", with an overlay on the body for long waits. It is silent on Cancel and Escape.
  - Outside click does not close non-passive modals by default.
- **Ant Design (source read):**
  - Cancel stays enabled while `confirmLoading` is set.
  - `Modal.confirm` with a promise from `onOk`: the OK button loads, and a rejected promise keeps the dialog open (issue #6183). There is no built-in error display.
  - PR #21569 "feat: disable the cancel button when confirmLoading" (2020) was closed. The comment from afc163, Ant Design's lead maintainer: "我觉得加载中也应该可以取消" ("I think it should be possible to cancel while loading").
- **MUI Toolpad `useDialogs` ConfirmDialog (source read):** each button has its own loading state. Cancel stays enabled while OK is pending, and Escape or backdrop closing calls `onClose(false)`.
- **Spectrum S2 `AlertDialog` (source read):**
  - It has `isPrimaryActionDisabled` and `isSecondaryActionDisabled`, but no way to disable Cancel, and no pending state.
  - Issue #4362 (2023, closed): a pending state was requested and is blocked on a Button pending state.
- **Radix (issue #1747, read):** `AlertDialog.Action` always closes. For async work the maintainer says to control `open` yourself. Nothing is said about blocking Cancel.
- **Base UI (docs read):**
  - `onOpenChange` gets a reason (`escape-key`, `outside-press`, `close-press`, …), and `eventDetails.cancel()` "Cancels Base UI from handling the event".
  - So blocking a close while pending is possible, but nothing recommends it.
  - Whether AlertDialog ignores outside press by default is not stated on that page (unverified).
- **Polaris `Modal` (source read):** `loading` replaces the body with a spinner, and the backdrop and close still call `onClose`.
- **Atlassian modal usage page:** says nothing on loading or closing during an action. Esc and blanket click both close it.
- **WAI-ARIA APG alertdialog page (read):** nothing on pending actions or errors. It points to the modal dialog pattern for Escape behaviour.

**Disagreement**

- Carbon disables Cancel. Ant Design (an explicit maintainer decision), Primer, Toolpad and Spectrum keep it usable.
- No library hides Cancel.
- The only `aria-disabled` treatment seen is Primer's, on the loading confirm button itself.
- No source explains what a cancel during a request means for the server (abort vs. just close).

**Not reached**

- Chakra (GitHub search found nothing relevant).
- shadcn discussions beyond issue titles.
- MUI core Dialog docs.
- Material 3 and NN/g on in-progress dialogs; no study found.

### C.3 The style of a destructive opener (question 23)

#### How design systems style the button that opens a destructive confirmation (rows vs a single action)

Research only, no code changes. Pages fetched 2026-12-17.

#### Options found, who uses them, and for what context

**1. Neutral or default opener, red only on the final confirm.** Several systems say this outright.
- **GitLab Pajamas** (Button, updated 12 Nov 2026) is the only primary source that speaks to list rows directly:
  - "In a long list of items where each contains a destructive action, use the `default` variant…"
  - "Too many danger actions in a single view can flip the intended hierarchy."
  - "a list of items where each has a danger button can be overwhelming and distracting, especially when that action is repetitive and understood."
  - "Any final confirmation that is destructive must use the `danger` variant."
- **GOV.UK** (Button, undated section): "use another style of button for the initial call to action" and a warning button for the final confirmation. Also: "They only work if used very sparingly. Most services should not need one."
- **Atlassian** (button examples, and Forge UI Kit): "A danger button appears as a final confirmation for a destructive and irreversible action." Warning appearance is "often used in confirmation modals." Danger is framed only as the final confirm.

**2. Red text on a neutral background that fills red on hover (Primer `danger`).**
- Primer Button says danger is "Used sparingly for destructive actions, typically prompt a confirmation dialog", so it is meant for the opener.
- I checked the look in Primer's token source (primer/primitives `button.json5`): at rest the text is `fgColor.danger` on `control.bgColor.rest` (neutral); on hover the text turns white.
- Primer's Delete scenario pattern (undated) says:
  - "Place high-impact deletions in a danger zone within settings, and keep low-impact deletions inline or in a contextual menu."
  - Don't "Surface every delete action in the same place, with the same weight."
  - Use `Button variant="danger"` for the confirm, and `ActionList.Item variant="danger"` for deletes in menus.
- So Primer separates the two contexts: a danger zone for high-impact actions, inline or menu for routine row deletes. It gives no explicit opener variant for the danger zone.

**3. Lower-emphasis red buttons (Carbon `danger--tertiary` / `danger--ghost`).**
- Carbon Button (updated 15 Oct 2026): "Destructive actions that are a required or primary step in a workflow should use the primary danger button style… if a destructive action is just one of several actions a user could choose from, then a lower emphasis style like the tertiary danger button or the ghost danger button may be more appropriate."
- Style page: tertiary is red text with a red border; ghost is red text with no border. Both fill red on hover.
- Carbon also says: don't use icon-only danger buttons. Nothing on tables or rows on this page.

**4. Plain or tertiary red versus primary red (Polaris).**
- Polaris React docs (GitHub source):
  - Primary critical: "Critical buttons should trigger a confirmation dialog… can feel stressful for merchants."
  - Plain critical: "Since they're less prominent, use for less important or less commonly used critical actions."
  - "only use a red button for an action that's difficult or impossible to undo."
- Polaris web components (current): "Use critical tone only for destructive actions that are difficult or impossible to undo." The migration guide adds: "confirm scope in a modal and keep the critical action there."

**5. Destructive item in an overflow menu.** Primer recommends this for low-impact deletes (`ActionList.Item variant="danger"`). I could not open Carbon's overflow-menu page (404).

**6. Neutral or low-emphasis styling for many minor actions.** Fluent 2 (Button usage) has no destructive variant and no destructive guidance. It says: "Only use one primary button in a layout," and when there are many minor actions use outline, subtle or transparent on all of them.

**7. shadcn/ui itself, the closest match to your stack.**
- No "destructive outline" variant exists, and no GitHub issue or discussion proposing one turned up.
- Notable finding: shadcn's newer v4 styles (`registry/styles/style-{nova,vega,maia,lyra,mira,luma}.css`) define `destructive` as tinted, not filled: `bg-destructive/10 text-destructive hover:bg-destructive/20`.
- `new-york-v4/ui/button.tsx` keeps it filled (`bg-destructive text-white`).
- So the upstream library moved toward a lower-emphasis red. Your filled red "destructive" matches only the older style.
- Two open issues on the destructive variant: #12518 (label contrast under 4.5:1 in nova) and #7233 (no hover in dark mode).

#### Disagreements
- **What colour the opener gets:**
  - Primer and Polaris colour the opener red (outline-style or primary-critical) and expect a confirmation dialog.
  - GOV.UK and Atlassian keep the opener neutral and use red only for the final confirm.
  - GitLab sits in between: default in lists of repeated items, danger for the final confirm.
- **Rows versus a single prominent action:** only GitLab (explicitly) and Primer (danger zone vs inline or menu) separate them. Carbon separates by emphasis (main step vs one of several actions), not by repetition.
- **Fully filled red as an opener:** no system recommends it for rows. Visa (seen only as a search summary) warns against more than two primary destructive buttons per screen.

#### Seen only as search summaries (originals not read)
- **Adobe Spectrum:** "negative" variant, "Use it sparingly"; destructive alert dialogs use a red (negative) button. Pages returned 404 and the Wayback Machine is blocked.
- **Visa**, Apple HIG (via uxcel), UX Movement and Elastic EUI.
- **Material 3:** no M3 primary page reached. I found no evidence that M3 has a destructive button variant; that is unverified.

#### Source kinds not reached
- **Salesforce Lightning:** v1 gives only class definitions ("red button style" / "neutral button with red text"), no usage guidance. The SLDS 2 page did not render.
- **GitHub's real Danger Zone and member-list UI:** not inspected, since settings pages need a login. That those buttons use Primer `danger` is from memory and unverified.
- **Others:** NN/g has no article on destructive button colour. Its confirmation-dialog article (Nielsen, 2018, reviewed Aug 2026) covers labels and overuse only. No Baymard or academic studies, and no WCAG guidance beyond "don't rely on colour alone" (GOV.UK, Carbon, Primer).

#### What the evidence supports
For openers repeated in every row, the only explicit primary-source guidance (GitLab) says use a neutral or default style, and Primer says keep row deletes low-weight or in menus. For a single danger-zone action, Primer, Carbon and Polaris allow a red but lower-emphasis opener. GOV.UK and Atlassian still keep it neutral. No source recommends a filled-red opener in rows.

Primary URLs: design.gitlab.com/components/button; primer.style/product/scenario-patterns/delete; primer.style/product/components/button; carbondesignsystem.com/components/button/usage and /style; atlassian.design/components/button/examples; design-system.service.gov.uk/components/button; raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/actions/button.mdx; shopify.dev/docs/api/app-home/polaris-web-components/actions/button; fluent2.microsoft.design/components/web/react/core/button/usage; github.com/shadcn-ui/ui apps/v4/registry/styles/*.css.

## Appendix D. The review of #785 and the reports of the fifth search (questions 26–28)

The fresh-context review of #785 (posted as comment 7808579017) and the reports of the two research agents of 2026-12-17, verbatim (headings demoted).

### D.0 The review of #785

#### Review of #785 (S1-22 PR 2, `ConfirmDialog`), fresh context

Branch `feat/s1-22-pr2-confirm-dialog` against `main` (`git diff main...HEAD`, 5 commits, 65 files).
I read the PR body, questions 21–25 and the migration list of
`.ai/specs/2026-12-16-user-situation-map-round-1.md`, the §18 map rows, §7.4, the ADR 0028 amendment and
the user docs. I also ran
`pnpm --filter @trybun/web exec vitest run src/features/app-shell/components/lazy-confirm-dialog.spec.tsx src/features/invitations/components/inviting-flows.spec.tsx`
(72 tests, all passed). I did not run E2E.

Severity: **must-fix** = breaks a rule the PR states as done; **should-fix** = a real gap or risk;
**nit** = small.

#### 1. Correctness

#### 1.1 must-fix: a sharing decision refused in *Pending sharing approvals* loses its error when the list refreshes
- Where: `apps/web/src/features/tickets/components/ticket-list.tsx:143–191` (`SharingActions` renders
  `LazyShareDialog` / `LazyRefuseSharingDialog` inside the row) with
  `apps/web/src/features/tickets/mutations.ts:144–149` (`onError` of a ticket change starts `void refresh(ticket)`).
- What happens: in the view `pending_sharing_approvals`, a colleague decides the request first.
  1. Approve, or Refuse, returns `409 ticket.sharing_not_pending`.
  2. `mutateAsync` rejects, and the `FormError` appears and takes the focus.
  3. The refresh that `onError` started without waiting (the list) answers without the ticket, so the row
     leaves the list.
  4. `SharingActions` unmounts, and the dialog and its error go with it. The error shows for a moment and
     disappears. The focus goes to the next row (or to `<body>`).
  The same happens with a `412` or `403` that takes the ticket out of the view.
- What it breaks:
  - the acceptance criterion "every confirmation … stays open on a failure with the error inside";
  - §18.5 "A confirmation whose action can no longer be done … says why and offers only Close".
  `sharing_not_pending` is the same situation as `invitation.not_pending`. The PR solved it for invitations
  (deferred invalidation, `isFinalError`) but not here. Retry is also offered, and it can only fail again.
- Not a regression: the old `ShareDialog` had the same lifetime problem. But this PR moves `ShareDialog`
  onto the map's `ConfirmDialog` and states the rule as done.
- Suggested fix:
  - lift the dialog state of `SharingActions` above the rows (to the list, as `PendingInvitationList`
    and `ProjectMembers` keep their dialog outside the rows);
  - pass `isFinalError` for `ticket.sharing_not_pending` to `ShareDialog`, and the same treatment in
    `RefuseSharingDialog`;
  - read the list again when such a confirmation closes, the way invitations do.
  - Add a test: the refusal with `409 sharing_not_pending` in the pending view keeps the dialog with only Close.

#### 1.2 should-fix: other confirmations rendered inside what their own refresh removes
The same lifetime problem as 1.1 exists in these places. Neither is a regression, and the outcome is
mostly what the person wanted, but the map's rule does not hold:
- **Comment deletion.** `apps/web/src/features/comments/components/comment-item.tsx:157–167` renders the
  dialog inside the `<li>` of the comment. `useDeleteComment` has `onSettled: refresh`
  (`comments/mutations.ts:80`), which runs before `mutateAsync` settles.
  - On a `404` (comment deleted meanwhile): the timeline is read again, `CommentItem` unmounts, and the
    refusal is never shown (the toast is gone too).
  - On success: the dialog unmounts before `succeeded()`/`onClose`, so the focus lands on `<body>`.
    The success focus is PR 4 item 29 (`keepFocusInList` for the timeline). The lost refusal is not
    covered by any PR.
- **Last attachment.** In `attachments/components/ticket-attachments.tsx:40–49`, `useSectionShown`
  hides the whole section once the last file is gone. A `404` on deleting the last attachment therefore
  unmounts the dialog with its error. On success the `finalFocus={heading}` target is gone too. The focus
  part is PR 4 item 28.
- Suggested fix: decide one rule for "the place that holds the confirmation leaves with the refresh".
  Either:
  - keep such confirmations above what the refresh can remove, or
  - treat `request.not_found` on a delete or remove as "done/final" with only Close.
  Record the rule in §18. A common `isFinalError` for `request.not_found` would also cover project member
  removal: today, after a `404`, the dialog stays and offers "Remove member" again, which can only fail again.

#### 1.3 should-fix: a dialog becomes impossible to close when a mutation is paused offline
- Where:
  - `packages/ui/src/components/dialog.tsx:22–33` (`closesUnlessBusy`);
  - every `isBusy` consumer and `LazyConfirmDialog` (`lazy-confirm-dialog.tsx:54–69`);
  - the add and invite dialogs through `useIsMutating`.
- What happens: TanStack Query 5.108 mutations default to `networkMode: 'online'`. I checked
  `query-core/build/modern/retryer.js:19–20` (`canFetch`), and the app sets no mutation defaults
  (`apps/web/src/lib/query-client/query-client-config.ts`).
  - If the browser is offline when the person confirms, the mutation is **paused**: `isPending` stays
    true and `mutateAsync` does not settle until the connection returns.
  - The dialog then refuses Cancel, Escape and the corner close for as long as the device is offline.
    The person is caught in a modal with no way out except navigating away.
  - Before this PR, Cancel still worked.
- Suggested fix, either of:
  - set `mutations: { networkMode: 'always' }` in `QUERY_CLIENT_CONFIG`, so an offline send fails with a
    network error that the dialog shows (the app already treats a refusal as an answer);
  - or count a paused mutation (`isPaused` / `useMutationState`) as not busy.
  Test it with `onlineManager.setOnline(false)`.

#### 1.4 nit: a hook's JSDoc is detached by the new key constants
`apps/web/src/features/projects/mutations.ts:122–126` and `apps/web/src/features/invitations/mutations.ts:44–48`
each place two `/** … */` blocks in a row, then the constant, then the hook. The hook's own doc
("Adds an active team account…", "Issues an invitation…") now belongs to the constant, so the editor
tooltip of the hook shows nothing. Move the constant above the hook's doc comment.

#### 1.5 nit: `useIsMutating` keys are global
- `ADD_PROJECT_MEMBER_KEY` is not scoped to the project, and `CREATE_INVITATION_KEY` is shared by every
  `InviteDialog`. The Accounts page renders one per account row without a link, plus the global one.
- Because the dialogs are modal, no wrong state is visible today.
- Scoping the key by project (`[...ADD_PROJECT_MEMBER_KEY, projectId]`) would be exact.
- The current behaviour is correct, so this is optional.

#### 1.6 Checked, no finding
- **`succeeded()` and `onClose()` order:** `LazyConfirmDialog` calls `succeeded()` and then `onClose()`.
  `RefuseSharingDialog` sets `hasSucceeded` before `onClose()`. `ShareDialog` calls `onDone()` inside
  `onConfirm` before both.
- **Double close:** none found. While pending, `onOpenChange(false)` is cancelled. In the final state,
  Close goes through `onOpenChange` once. On success, `onClose` is called once directly.
- **`leavesPage`:** pending until unmount, and closing is blocked while waiting. That is intended. If the
  navigation never happens, the dialog stays stuck, but `router.push` does not reject.
- **Synchronous discard path** (`lazy-confirm-dialog.tsx:55–58`):
  - no pending state, no `isBusy`, and `succeeded` is never called, so the focus goes to the opener;
  - `onClose` is not called, which is correct because `onClose` means "stay";
  - tested at spec line 162.
- **The `isBusy` cancel:** `details.cancel()` is used for Escape and outside press. `DialogCancel` and the
  corner X are `aria-disabled` and focusable, and they keep one element across states.
- **Deferred invalidation of invitations:** `invalidateUnlessFinal` and `isStale` are correct.
  - A final refusal leaves the cache alone.
  - Close (by button or Escape) runs `close()` and then `invalidate()`.
  - A retryable error refreshes as before.
  - Well tested by `ProjectInvitations … drops the invitation on Close`.
  - The only remaining way to lose the dialog is a refetch of the list from another source (window
    focus) while the final message shows. This is rare and acceptable.
- **`ShareDialog` / `RefuseSharingDialog` focus** in `VisibilityControl`: `successFocus` returns the
  picker, or moves the focus to the value text and returns `false`. Cancel goes to the opener (tests
  updated).
- **`project-members` demote:** it now waits in the confirmation with "Changing role…", its error stays
  inside, and it is not destructive. This is PR 5 item 15, done early. It is not a bug, but the migration
  list still places it in PR 5 (see 5.3).

#### 2. Consistency across the system

#### 2.1 should-fix: `BulkChangeResultDialog` can be closed while its retry is sent
`apps/web/src/features/tickets/components/bulk-change-result-dialog.tsx:110–125, 144` has a "Reload and
retry" button that is `pending={isRetrying}`. Close (`onClick={onClose}`), Escape and an outside press all
still work during the retry. Question 22 says "no dialog can be closed while its change is sent", and the
PR body says the same. This dialog is not in item 58's list, nor in PR 6 item 7 (which covers
`bulk-reject-dialog` only).
Suggested fix: either give it `isBusy={isRetrying}` and a `DialogCancel`-style Close (and the same in its
`Drawer` branch), or record it as an exception in the specification's migration list (PR 6 item 7).

#### 2.2 nit: `RefuseSharingDialog` submit "Refuse" is not verb + object
`tickets.visibility.refuse` = "Refuse" / "Odmów" (`sharing-dialogs.tsx:209`). Its siblings are now verb +
object: "Reject ticket", "Mark as duplicate", "Redact comment", "Reject tickets". The opener in the list
is already "Refuse sharing" (`tickets.list.sharing.refuse`).
Suggested fix: "Refuse sharing" / "Odmów udostępnienia".

#### 2.3 nit: the success-focus logic is written twice
`ConfirmDialog.returnFocus` (`confirm-dialog.tsx:90–101`, which checks `isConnected`) and
`RefuseSharingDialog`'s `finalFocus` (`sharing-dialogs.tsx:161`, which does not) do the same job. Rule 6
asks for one shared helper, e.g. a `useSuccessFocus(successFocus, finalFocus)` hook in `@trybun/ui`.

#### 2.4 Left to later PRs by the specification (not bugs)
- PR 3:
  - the archive opener now uses `danger`, but its Undo and missing confirmation stay (items 21, 31, 44);
  - removing organization members and organization projects with Undo and toasts (items 43, 50, 20).
- PR 4: focus after a deleted comment or attachment, and attachments `finalFocus={heading}` on Cancel
  (items 28–29); the success toasts of project and organization deletion (item 9).
- PR 5: role and visibility failures through toasts (item 12b); the demote confirmation (item 15) is
  already done here.
- PR 6:
  - `BulkRejectDialog` with `DialogClose` and no pending state (item 7);
  - `invitation-link.tsx` / `team-ticket-view.tsx` copy toasts (item 5);
  - `resolution-confirmation-panel.tsx` toast (item 10);
  - `activity-timeline.tsx` Hide events toast (item 12b, PR 5).
- `InvitationIssued` and `InvitationLinkDialog` still use `DialogClose`. That is correct: they send nothing.
- No `window.confirm` and no other confirmation outside `ConfirmDialog` was found in `apps/web`.

#### 3. Accessibility

#### 3.1 should-fix: two buttons named "Close" in the final state, and an X in every alertdialog
- Where: `confirm-dialog.tsx:117` uses `DialogContent` with the default `showCloseButton = true`.
- What happens: every confirmation has the corner X ("Close") next to Cancel. After a final refusal
  (`canRetry` false), the footer button is also "Close", so the dialog contains two buttons with the same
  accessible name, and a screen reader's button list shows "Close, Close".
- The tests had to bypass this: `inviting-flows.spec.tsx:713` `closeOf()` and `lazy-confirm-dialog.spec.tsx:142`
  select by `[data-slot="dialog-cancel"]`, because `getByRole('button', { name: 'Close' })` is ambiguous.
- The APG alert dialog example and Base UI's AlertDialog demos have no corner close; the answers are the
  buttons.
- Suggested fix: `showCloseButton={false}` in `ConfirmDialog`, then update the tests to
  `getByRole('button', { name: 'Close' })`. Check `ShareDialog` the same way, since it is now a `ConfirmDialog`.

#### 3.2 Checked, no finding
- **`alertdialog` role:** it comes from Base UI `AlertDialog.Root`. The parts are Dialog's, and the tests
  find `role="alertdialog"` with its name.
- **Initial focus on Cancel.**
- **No outside-press close:** covered by the `NotClosedByAnOutsidePress` story.
- **`aria-disabled`, not `disabled`, on Cancel and X while busy:** verified in the spec (Enter, Space and
  click are ignored, and the focus stays).
- **`FormError`:** focused on mount and on each change of its text; the icon comes from `ErrorLineContent`.
- **Focus after Close in the final state:** `returnFocus` falls back to the opener. In the invitations it
  is then moved by `RowList`'s `keepFocusInList`, or by the heading effect of `ProjectInvitations`.
- **Contrast of `danger`, computed from `globals.css`:**

  | Theme | Surface | Text | Text dimmed to 80 % |
  |---|---|---|---|
  | Light (`#8c2d28`) | white | 8.33:1 | 5.19:1 |
  | Light | neutral-4 | 6.98:1 | 4.63:1 |
  | Dark (`#feb5b1`) | all surfaces | ≥ 9.09:1 | ≥ 6.33:1 |

  Hover (filled) is 6.42:1 in the light theme and 6.62:1 in the dark one. The comment's 4.63:1 claim is
  correct. The border (`#f2a89e` on white, 1.93:1) is below 3:1. That is acceptable, because the label
  identifies the button (1.4.11 Understanding), as with `outline`.

#### 4. Tests

#### 4.1 should-fix: no consumer test that a dialog with a form cannot be closed while sending
- The `useIsMutating` wiring of `InviteDialog` and `AddMemberDialog`, and `isBusy` of `NewProjectDialog`,
  `NewOrganizationDialog`, `RejectDialog`, `DuplicateDialog`, `RedactionDialog` and `RefuseSharingDialog`,
  are only covered by the generic `Dialog` `Busy` story.
- If the key were wrong, the dialog would silently stay closable. For example,
  `inviting-flows.spec.tsx:114` ("keeps Invite with the focus while the invitation is sent") never tries
  Cancel or Escape.
- Suggested fix: add a Cancel/Escape check to that test, to the add-member test, and to one ticket-change
  dialog.

#### 4.2 should-fix: no test of the focus after a confirmation closes
In `lazy-confirm-dialog.spec.tsx` there is:
- no assertion that Cancel, Escape or Close in the final state returns the focus to the opener
  (`<button>Remove</button>` is rendered but never checked);
- no test of `successFocus`, either as a ref or as a function returning `false`.
Item 33 makes both normative. Two short tests would pin them.

#### 4.3 nit: the outside-press check of the `Busy` story is weak
`dialog.stories.tsx:131` clicks `document.body`, which may never be treated as an outside press while
the backdrop covers the page. Click the backdrop (`[data-slot="dialog-overlay"]`) instead.

#### 4.4 Missing for findings 1.1–1.3
- the refused sharing decision in the pending view;
- a `404` on deleting a comment;
- a paused (offline) mutation.

#### 5. Docs

#### 5.1 Checked, consistent
- **§18.2:**
  - the `ConfirmDialog` row (no longer deprecated);
  - the `FormError` row;
  - the B table opener and confirm styles;
  - "Keep editing" as a recorded exception;
  - the new "cannot be closed while its change is sent" bullet in §18.5.
- **§7.4:** "stays open with the message inside and offers only Close; the list, read again when it
  closes" matches `pending-invitation-list.tsx` and `invitations/mutations.ts`.
- **ADR 0028 amendment 1:** `proposed`, and matches question 23 and the code: `danger` on Archive,
  Delete project and Delete organization; row openers `outline`; the comment menu item `destructive`;
  all B2–B4 confirm buttons `destructive`, including Create new link.
- **User docs EN/PL** (deactivation, invitations): the same meaning in both languages, and the labels
  match `en.json`/`pl.json` ("Deactivate account" / "Dezaktywuj konto", "Close" / "Zamknij").

#### 5.2 nit: the specification's PR 3 item 22 contradicts question 23
`.ai/specs/2026-12-16-user-situation-map-round-1.md:268` still says, for removing a project member,
"the opener is destructive". Question 23 and §18 say a row opener is neutral, and the code keeps it
`outline`. Drop "the opener is destructive" from item 22.

#### 5.3 nit: the migration list does not say item 15 is partly done
The demote confirmation's own pending state and its error inside (PR 5 item 15) are implemented here.
Mark item 15 as "(pending and error done in PR 2)", so PR 5 does not redo it or think it is missing.

#### 5.4 nit: user docs on unsaved text name only one button
`docs/user/en/team/reference/ticket-view.md:19` and `docs/user/en/team/how-to/create-a-ticket.md:35`
name "Discard your changes?" and "Keep editing", but not the new "Discard changes" answer. This is
optional, and the Polish pages would need the same.

#### Summary

| Severity | Findings |
|---|---|
| must-fix | 1.1 |
| should-fix | 1.2, 1.3, 2.1, 3.1, 4.1, 4.2 |
| nit | 1.4, 1.5, 2.2, 2.3, 4.3, 5.2, 5.3, 5.4 |

### D.1 The close button in the corner of a confirmation (question 27)

Report: should a confirmation / alert dialog have a corner X? (sources read 2026-12-17)

**Two camps in practice**

A. No X. The alert dialog closes only through its footer buttons, plus Escape.
- **WAI-ARIA APG, Alert Dialog example** (w3.org/WAI/ARIA/apg/patterns/alertdialog/examples/alertdialog/): no X. Only "No" (gets initial focus as the least destructive action) and "Yes". "Activating the 'no' button or pressing escape closes the dialog."
- **APG Modal Dialog pattern, note 3**: it "strongly recommends" a visible close button "such as a close icon or cancel button". A Cancel button meets it, so an X is not required.
- **Fluent 2** (fluent2.microsoft.design/components/web/react/core/dialog/usage): "Alert dialogs can only be dismissed by selecting one of the available buttons in the footer." For modal dialogs the top-right Close is optional and suits the case "if there is no Cancel button". Source matches the docs (microsoft/fluentui `useDialogTitle.tsx`): the title `action` slot (the X) is shown by default only for `modalType === 'non-modal'`.
- **Adobe Spectrum**:
  - React Spectrum v3 AlertDialog has no `isDismissable` prop.
  - S2 source `packages/@react-spectrum/s2/src/AlertDialog.tsx` (main) renders `role="alertdialog"` with cancel, secondary and confirm buttons only, no close button.
  - Spectrum Web Components alert-dialog has no X either.
  - In the general Dialog, `isDismissable` means "forgoes its ButtonGroup in favor of rendering a close button". So the X replaces the buttons, it is not added to them.
- **Material**:
  - Android docs (material-components-android `Dialog.md`, linking the M3 spec): the basic dialog anatomy has no close icon, while the full-screen dialog has "Icon (close affordance)".
  - Material Web `md-dialog type="alert"` example: Cancel + Delete only.
  - `@material/dialog` (seen only in a search summary): a close icon "is mutually exclusive with" action buttons.

B. X always present, also on confirmations.
- **GitHub Primer**:
  - In `ConfirmationDialog.tsx` (primer/react main, last commit 2026-12-10), `role="alertdialog"` is passed to `Dialog` with no `renderHeader`.
  - The `DefaultHeader` in `Dialog.tsx` always renders `Dialog.CloseButton` (an `IconButton` with `XIcon`, `aria-label="Close"`). `onClose` gestures include `'close-button'`.
  - Dialog guidelines: "The close button is required and may not be visually hidden."
- **IBM Carbon**:
  - Usage page: the header "Includes a title, optional label, and the close icon". This is described for passive, transactional and acknowledgment modals. Danger is a kind of transactional modal and has no exception.
  - Source `Modal.tsx`: the close `IconButton` (default label "Close") is rendered in both the passive and non-passive branches, with no prop to hide it.
  - I found no Carbon guidance that the X may be omitted.
- **Atlassian** (atlassian.design/components/modal-dialog/usage, undated): "A close button in the header should always be used, except in extremely rare circumstances", and an exception must be confirmed by their accessibility team. Ways to close: X, Esc, clicking outside, footer Cancel/Close.
- **Shopify Polaris Modal** (deprecated; `modal.mdx` in the Shopify/polaris repo): closes on "the X button, the Cancel button, the Esc key" and clicking outside.

**GOV.UK**: the Design System has no modal component; it exists only as a community backlog item. The MOJ Design System modal (Experimental, Dec 2025) has an X (`aria-label="close"`) and a "Go back" link, and no guidance about the X.

**NN/g, "Cancel vs Close" (Aurora Harley, 2019-09-01)**
- An X is ambiguous: does it close the view or abandon the process? Prefer explicit text buttons, and if an X is used, pair it with a text Cancel.
- It does not say to remove the X when Cancel exists, and it does not discuss alert dialogs.
- I found no NN/g text on duplicate controls with the same name.

**WCAG / naming of two "Close" controls**
- **3.2.4 Consistent Identification** (Understanding, WCAG 2.2): "same functionality" means "same result when used". Repeated components may appear "multiple times on the same page" (example: "Search" in both header and footer). Two "Close" buttons that do the same thing therefore meet 3.2.4; it forbids nothing here.
- **Primer descriptive-buttons guidance**: "When buttons perform the same action, they have the same name." Here both close the dialog, so the same name is allowed.
- I found no WCAG failure technique for redundant same-name controls. Duplicates are verbose for screen-reader users, but that is a usability issue, not a conformance one (supported only by secondary sources: the evinced knowledge base and a Drupal issue).
- **2.4.6 / 2.4.4**: not fetched individually. My own reading: both require names to describe purpose, which "Close" does, so they do not apply.

**Disagreement**
- Primer, Carbon, Atlassian and Polaris treat the X as a fixed part of every dialog header, alert dialogs included.
- APG, Fluent 2, Spectrum and Material treat alert/basic dialogs as closed only through their action buttons (plus Escape), and the X as an alternative to footer buttons, not an addition.
- In camp B, the reasons for the X are general to all modals: consistent header, several ways to close. None of them argues for it in alert dialogs specifically.
- In camp A, the reason against is that an alert dialog requires an explicit decision (Fluent: "forceful interruptions").

**Seen only as a search summary (original not reached)**
- m3.material.io guidelines and m2.material.io: the pages rendered empty, so I used the Android/Web docs instead.
- spectrum.adobe.com/page/alert-dialog: 404.
- The `@material/dialog` "mutually exclusive" line.
- The Home Assistant discussion claiming M3 windowed dialogs have an X (it conflicts with the Android anatomy).
- The W3C cognitive task-force list posts on cancel vs close.

**Source kinds not reached**
- Baymard.
- Primer ConfirmationDialog guidelines/accessibility subpages (truncated).
- GitHub issues/PRs debating the X in Primer or Carbon (not searched).
- Polaris' current web-components / App Bridge modal.
- User studies: none found on an X in confirmation dialogs.

**Options found**
1. Remove the X from confirmation/alert dialogs (APG, Fluent, Spectrum, Material).
2. Keep the X on every dialog (Primer, Carbon, Atlassian, Polaris). The case with only one footer button then shows two "Close" buttons, which is allowed under 3.2.4 and Primer's naming rule.
3. Keep the X but drop the footer "Close" when the dialog is in its terminal state. No source describes this case specifically.
4. The Spectrum model: an X instead of the footer buttons only in a dismiss-only state (`isDismissable` replaces the ButtonGroup). My own analogy, not documented for alert dialogs.


### D.2 A change made without a connection (question 28)

#### Report: writes attempted offline or when the network fails, in an app that is not offline-first

**Bottom line.** For an app that is not offline-first, the sources I reached do not settle the question. TanStack's default (pause the mutation and run it when the connection returns) only suits apps that queue writes on purpose: Gmail Offline, Linear, web.dev's queue advice. SWR, Apollo and RTK Query do none of this by default; the write fails right away. Design-system guidance (Primer, GOV.UK) treats a failed save as a reported error: keep the user's input, show feedback in place, and say whether the data was saved. No source I found recommends leaving a control pending until the connection returns.

#### 1. TanStack Query (primary sources plus a real test)
- **Network Mode docs (v5, latest)** say: "In this mode [online], Queries and Mutations will not fire unless you have network connection." They also warn that "it might not be enough to check for `pending` state to show a loading spinner."
  - `always`: "Retries will also not pause – your Query will go to `error` state."
  - The page does not describe what the `always` and `offlineFirst` modes do for mutations.
- **Mutations guide** says: "If mutations fail because the device is offline, they will be retried in the same order when the device reconnects." Mutations are not retried on error by default. Persisting and resuming paused mutations needs a default `mutationFn`.
- **v5 migration guide:** the library now "always start[s] with `online: true` and only listen[s] to `online` and `offline` events." The reason given is false negatives from `navigator.onLine` in Chromium. So a mutation is paused only after the browser fires an `offline` event. In other network failures ("lie-fi", a dropped request) the fetch fails and goes straight to error.
- **TkDodo, "Offline React Query" (5 Feb 2022, maintainer):** network mode came in v4. On the paused state he writes "What you do with that new status is up to you." He calls `always` "most useful if you use React Query for something other than data fetching." The post does not cover mutations offline.
- **Discussion #5048 (TkDodo, 28 Feb 2023, accepted answer):** to react to a pause, subscribe to the cache and show a toast on the `pause` action. It is a user-land pattern and gives no UX opinion.
- **GitHub issues about mutations stuck paused:**
  - #6825: mutations stuck paused after a failed retry (v5.25). A maintainer says he is not happy with how paused mutations resume and wants to rethink it.
  - #8999: `isPaused` stays true after a resume.
  - #11642: scoped mutations stay paused while the tab is hidden, even with `always` (v5.103).
  - #5847: v4 paused mutations not resuming.
  - PR #11788 is a related fix. I saw these only as search summaries, not opened.
- **Test I ran on @tanstack/query-core 5.108.7 (Node), offline, with the request failing with `TypeError: Failed to fetch`:**
  - `online` (default): the mutation stays `pending` with `isPaused=true` and the `mutate` promise does not settle. When the connection returns it runs, fails, and the promise rejects.
  - `always` and `offlineFirst`: the mutation goes to `error` at once and the promise rejects, so the existing error path shows the message.
  - **Key finding:** calling `observer.reset()` while a mutation is paused sets the UI back to idle, but the mutation stays in the cache as `pending/paused`. It still ran when the connection returned (ran=1).
  - **Consequence:** making a paused "Saving…" button or dialog cancellable by resetting it would show "cancelled" while the write still goes through later. I found no public API to cancel a single paused mutation.

#### 2. Other libraries (default behaviour offline)
- **SWR `useSWRMutation`:** the docs say nothing about offline, pausing or retries. `trigger` simply fails and calls `onError` or throws.
- **RTK Query:** `setupListeners` uses `online`/`offline` events only for `refetchOnReconnect`. The docs say nothing about pausing or queuing mutations.
- **Apollo Client:** `RetryLink` ("retry operations that fail due to network errors") is opt-in, imported separately. Offline queues are third-party (apollo-link-offline).
- **Relay:** not verified. That it has no built-in offline queue comes from my memory only.
- **Summary:** among the five libraries, TanStack is the only one whose default pauses a write offline. The others fail fast.

#### 3. UX practice
- **GOV.UK "There is a problem with the service" pattern:**
  - one generic page for all unexpected problems;
  - "try again later";
  - no jargon and no red text;
  - say what happened to the user's answers ("We have not saved your answers…").
  - It does not ask for the cause to be named. Its open research questions include whether users understand whether the problem affects only them.
- **Primer Saving pattern:** "If there is an error saving the data, the user's data should be preserved in the form and they should be given feedback about the failure." InlineMessage when there is no redirect; no toast on github.com.
- **Primer Degraded experiences:** "Never disable an interactive control that is non-functional due to availability issues." "Don't try to conceal or downplay that something is wrong." For a CLI: "If a command fails, immediately return an error message."
- **web.dev Offline UX guidelines (Kurtuldu and Steiner, 2016):**
  - tell the user the app state and what they can still do;
  - queue tasks to sync later, which is aimed at offline-capable apps;
  - "The word 'offline' often isn't clear enough", so use words about the action.
  - Its example disables Buy while offline.
- **Material:** M1 "Offline states" marks features that do not work offline with a "cloud off" icon and the label "No internet". The M2 page did not render. Snackbar for offline status appears in Android docs (search summary only).
- **NN/g:** I found only general advice in search summaries ("save state", "show clear indicators of sync status", detect going offline and notify). No NN/g article on writes that fail offline turned up.
- **Real products:**
  - Gmail Offline (opt-in, Chrome only) puts mail in an Outbox and sends it on reconnect (Google support page).
  - Linear queues writes in IndexedDB and syncs them later. This is from third-party analyses, not Linear's own docs.
  - GitHub and Jira behaviour: not found.

#### 4. Cancellable vs fail fast, specific vs generic message
- **Fail fast:** supported by Primer's CLI rule ("immediately return an error"), the defaults of SWR, RTK Query and Apollo, and TanStack's `always` mode.
- **Queue:** supported by web.dev, Gmail Offline and Linear. All of these are offline-capable apps that show queue or sync status.
- **Cancelling:** I found no source that recommends a cancellable pending write. My test shows that cancelling a paused TanStack mutation in the UI does not cancel the write.
- **Specific vs generic message:**
  - WCAG 3.3.1 defines an "input error" as "information provided by the user that is not accepted". A network failure is arguably outside it; the Understanding page neither includes nor excludes it.
  - GOV.UK uses one generic message.
  - Material ("No internet") and web.dev favour naming the connectivity state, in words about the action.
  - **This is a disagreement.** No source contradicts a specific message when the cause is known for certain (a browser `offline` event). With lie-fi the cause is not known.

#### Disagreements
- Queue vs fail: they split along offline-capable vs not offline-capable.
- Generic (GOV.UK) vs specific (Material, web.dev) message.
- Disable controls while offline (web.dev example) vs never disable (Primer).

#### Seen only as search summaries
NN/g snippets, TanStack issues #8999, #11642, #5847 and PR #11788, Android snackbar docs, Linear's sync engine, and Gmail details beyond the support-page summary.

#### Not reached
Carbon, Polaris, Atlassian and Fluent guidance on offline; Baymard; actual GitHub and Jira behaviour (no hands-on test); Relay docs; the M2 Material page; studies with data.


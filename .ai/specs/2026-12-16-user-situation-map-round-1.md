# User situation map, round 1: what the application does after an action

|  |  |
|---|---|
| Status | `approved` |
| Created | 2026-12-16 |
| Plan task | [`S1-22`](../../docs/plan/implementation-plan.md#stage-1--mvp) (migration to the situation map, round 1) |
| System specification sections | §2.2, §7.4, §8.2, §8.6, §13.3, §14, §18.2, §18.5, §18.9 |
| Related issues / PRs | #783 (audit, decisions [7769828871](https://github.com/trybun/trybun/issues/783#issuecomment-7769828871)); #782 (Rule 12 for user situations); #719 (steps 4b2b, 4b2c and 4c are replaced by this specification); #780, #781; ADR 0025, ADR 0026, ADR 0027; [ADR 0028](../../docs/adr/0028-kinds-of-removal.md), [ADR 0029](../../docs/adr/0029-save-on-selection-without-undo.md) and [ADR 0030](../../docs/adr/0030-feedback-and-focus-after-an-action.md) (proposed here) |

## Context

Rule 12 asks for one pattern per user situation and "Decide for the whole system" (§2.14, #782). The audit #783 read every user action of the web application on `main` (89f26844): 70 actions. It found that the same situation is answered in different ways in different places:

- **Feedback after an action:** success is shown by a toast, an inline message, nothing, or only an announcement, and this differs within one situation. Errors appear as a toast that closes after 5 s, as a `FormError`, or not at all.
- **Removing:** four patterns for one situation. An organization member gets Undo. A project member gets a confirmation. A domain gets neither. Archiving is called irreversible but has Undo.
- **Focus after an action:** the description and comment editors, a deleted comment and **Archive** likely drop the focus to `<body>`. Cancel of an attachment's deletion goes to the heading.
- **Fields that save on selection:** type, priority, assignee and status offer Undo; visibility and the project role do not.

The rules split these situations themselves:
- ADR 0027 was being applied case by case.
- Rule 2 and ADR 0025 do not say which removal counts as reversible.
- No rule covers focus after an inline editor or a navigation.
- No rule covers errors in a confirmation.

The research behind the decisions (Primer, GitLab Pajamas, Carbon, SLDS, Material 3, MoJ, GOV.UK, WAI-ARIA APG, NN/g, Raskin, Plane) is in the [research note](research/2026-12-16-user-situation-map-round-1.md), with quotes, URLs and the disagreements between sources, and is summed up in the three ADRs this specification proposes. Every place to migrate is listed in the [migration list](#appendix-migration-list) below and in task S1-22 of the implementation plan.

## Goals

- One pattern for each of the four cross-cutting questions (A–D), approved as a whole before implementation, with exceptions only for a property of the place (Rule 12).
- A map of user situations in §18 that every later change is checked against (Definition of Done, item 12).
- Every place found by the audit migrated by one plan task with a deadline (S1-22), each place listed below.

## Non-goals

- The other cross-cutting questions of #783 are round 2:
  - E: forms (including the `disabled` of a button whose form is not filled in, such as Add of an organization's project before a project is chosen);
  - F: errors of reads (with the live regions of `ErrorText`, the rate-limit alert and the invitation page's message);
  - G: loading and empty states (with the live regions of `StatusText`, `LoadingStatus`, `LoadMore`, the invitation preview line, the mention suggestions' count, the status and empty text of a combobox's list and the tour tips);
  - H: page structure;
  - I: presenting data;
  - J: wording.
- The command palette and keyboard shortcuts (S2-05).

## Proposed change

### A. Feedback after an action

| Situation | Success | Failure | Pending |
|---|---|---|---|
| A1. The result shows on the focused control (a choice that saves on selection, D) | nothing: the trigger keeps the focus and names the new value | the saved value again, with an inline error under the control, linked to it, said with `announce()` and cleared at its next change | the new value at once; the change is queued (ADR 0029); never `disabled`; a spinner on the trigger only after about 1 s |
| A2. The result shows in place, away from the focus: a row added in place, or removed after a confirmation; a comment added or deleted; a sharing request decided; Unarchive (its banner leaves); an account deactivated or reactivated; the Administrator role granted | nothing visible; `announceChange()` says it | at the control; in a dialog, inside it | pending `Button` / pending confirmation |
| A3. The result does not show and the page stays: Save of a settings form; Copy; a `done` that waits for the requester's confirmation | an inline message at the control (`SavedMessage`, "Copied", an explanation under Status), said once | at the control | pending `Button` |
| A4. An inline editor saved (title, description, comment) | the updated content; `announceChange()` ("Description saved") | the editor stays, with a `FormError` | pending Save |
| A5. A record created and opened | the new page, focus on its `h1`; no toast | a `FormError` in the form or dialog | pending until the page has left |
| A6. A record deleted, leaving the page | a banner on the arrival page, which takes the focus (GOV.UK notification banner) | in the dialog, which stays open | pending until the page has left |
| A7. A notice replaces the control (the resolution answer, setup) | the notice, which takes the focus | at the control | pending `Button` |
| A8. A failure with no place on the page: an Undo; Sign out and the language of the account menu | – | an error toast that is **not timed** | – |
| A9. An Undo performed | the restored state; `announceChange()` with "… restored" ("Domain acme.com restored") | as A8 | Undo closes its toast at once (ADR 0025) |

- **Toasts remain only for Undo, for A8 and for one recorded exception:** the result of a bulk change keeps its toast, because the bar that made it leaves with the selection. The toast says how many tickets were changed and, where some now wait for the requester's confirmation, how many, in the plural form of the sentence under Status (question 11).
- **No toast is timed, and one toast shows at a time.** Every toast stays until it is closed or the next toast of any kind replaces it, the rule ADR 0025 gave the Undo toast (WCAG 2.2.1; a screen reader's browse mode cannot pause a timer). Both rules live in one place, the toaster of `@trybun/ui` (open question 13).
- **Every confirmation dialog stays open on a failure**, with its error inside: a slot of `ConfirmDialog` that takes the focus. A confirmation whose action can no longer be done (an invitation that is no longer pending) says why and offers only Close.
- **Pending is never `disabled`** (§18.5). A control that another pending action makes unavailable – the other rows' Remove, the other answer of a pair, the account actions menu – takes no press but keeps the focus: `aria-disabled` through Base UI's `focusableWhenDisabled`, which ignores Enter and Space, as Show more does while its list is read again (ADR 0023). With `keepFocusInList`, the next row's Remove takes the focus when a row leaves, so it must stay focusable.
- **One API says a change shown in place:** `announceChange()`. The raw `announce()` calls of the ticket view use it. `announce()` stays for the inline error of a control (A1), for a pending message, for the status of a place said with its visible text (item 47), for a warning that appears after a choice (item 51), for the error of an attachment row (item 12c) and for the drag announcements other than the drop (pick up, move, cancel).
- **A B1 removal says its outcome by the title of its Undo toast** (the toast region is read). It does not also call `announceChange()`.
- **A later change ends the Undo of an earlier one**, as the next toast does (ADR 0025). This happens in one place: every successful mutation that a person's change makes (marked by `meta`) ends it in the `onSuccess` of the query client's `MutationCache`, which TanStack Query runs before the mutation's own `onSuccess`. A B1 removal adds its own Undo toast after that. The three ad hoc ways of #781 – `closeUndoToast()` in `announceChange()`, in `useSavedMessage` and in the ticket mutations – are replaced by it.
- **A focused button that only changes its label** (Assign to me ↔ Unassign me) says its outcome with `announceChange()`, as the changed name of a focused button is not announced reliably (ADR 0027).
- **One live region:** the polite `Announcer`. Errors use it too; an error in a form or a dialog takes the focus, which is announced anyway. The extra regions of the upload status of `AttachmentList`, the bulk selection count and the help search count say their text through `announce()`, taken from the visible text, when the person's own action in that place caused it – with the keyboard, the pointer, a drop or a paste – including its later results, and never when someone or something else changed it; the resolution page loses its own `role="status"` (A7). The toast viewport and Next.js's route announcer are library regions and stay.
- **A drop on the Kanban board** (§8.2, S1-14) is A2: a card dropped on `done` that waits for the requester's confirmation lands in its Waiting for requester column, and `announceChange()` says where it went and why, in the words of the explanation under Status (A3). There is no toast, and the drag library says nothing of its own (open question 17).

### B. Removing and destroying

Undo replaces a confirmation only where the inverse action restores everything. Rule 2's example "no confirmation dialogs for reversible actions (offer Undo instead)" is refined to say this ([ADR 0028](../../docs/adr/0028-kinds-of-removal.md)).

| Kind | Feedback | Opener and confirm style | Applies to |
|---|---|---|---|
| B1. The inverse restores everything | Undo, no confirmation | default | a domain of an organization; revoking the Administrator role |
| B2. Reversible, but something is lost that the inverse cannot restore | a confirmation that names the loss | opener: neutral in a row or a menu (a menu item `destructive`), `danger` in the Danger zone; confirm: `destructive` (question 23) | a project member (their open tickets are unassigned, §7.4); an organization member with an e-mail address (they lose access to the organization's tickets and stop watching them, §7.3); an organization's project (the organization's members lose access to its tickets, §7.3); deactivating an account; revoking an invitation; Copy new link (resending an invitation: the old link stops working); archiving a project or an organization (pending invitations are revoked, §7.4) |
| B3. Irreversible | a confirmation | as B2 | a comment; an attachment; a redaction; an organization member without an e-mail address, who cannot be added back |
| B4. Irreversible, and it removes what is inside | a confirmation with the typed identifier | as B2 | a project (its key); an organization (its name) |

- B1 was checked against §7.3 and §7.4:
  - a domain: "adding or removing a domain later never moves existing users", and an invitation keeps the organization it matched;
  - the Administrator role: a person cannot revoke their own role, and the last Administrator cannot lose it (`409 user.last_administrator`), so the action is not offered then; Grant restores it in full.
- The confirm button names the verb and the object: "Delete comment", "Remove member", "Revoke invitation", "Deactivate account", "Archive project", "Redact comment", "Discard changes". Cancel is "Cancel", except in a confirmation that discards typed text, where it is "Keep editing": there "Cancel" could mean either answer (question 24, Polaris, GitLab).
- The Danger zone holds the actions with consequences for everyone using the record. It is no longer described as "actions that cannot be undone" (§18.2, `DangerAction`).
- **Unarchive** stands in the banner of the archived record, for projects and organizations alike (open question 6). A failed Unarchive shows its error in the banner.
- Removing a draft attachment of an unsent form is part of editing the text, like deleting typed characters: neither Undo nor a confirmation.

### C. Where the focus goes after an action

The focus goes where the person continues, never to `<body>`.

| Event | Focus |
|---|---|
| A dialog cancelled (Cancel, Escape) | the control that opened it, always |
| A dialog that adds, done (Add member, Invite) | the control that opened it |
| A confirmation done, opener still on the page | the opener |
| A confirmation done, its row removed | the next row, else the previous one, else the list's heading (`keepFocusInList`, #779) |
| A confirmation whose outcome lives in another control | that control (`successFocus` of `ConfirmDialog`, replacing the local `focusAfter` of the sharing dialogs) |
| A row removed without a dialog (a B1 removal) | `keepFocusInList`, as above |
| An inline add form, done (a domain; an organization member by e-mail) | stays in the form's field, ready for the next one (open question 3) |
| A choice saved on selection | stays on its trigger |
| An inline editor saved, cancelled or closed with Escape | its Edit button (for a comment, its ⋯ menu trigger) |
| A control replaced by its counterpart | the counterpart: Archive confirmed → Unarchive in the banner; Assign to me ↔ Unassign me |
| A banner that leaves (Unarchive in the banner) | the page's `h1` |
| A notice replaces the control | the notice |
| A navigation after an action | the new page's `h1` (one shared helper); with an arrival banner (A6), the banner |
| Undo, Close or Escape of a toast, from the keyboard | where it was before F6 (ADR 0025; one toast shows at a time, question 13) |
| A pending control | keeps the focus (never `disabled`) |

### D. Changes that save on selection

[ADR 0029](../../docs/adr/0029-save-on-selection-without-undo.md):

- **The control is its own way back**, so it has no Undo and no confirmation. This covers a ticket's type, priority, assignee, status and visibility, the portal's visibility, a project member's role, Hide events and the language of the account menu.
- **Two recorded exceptions keep a confirmation**, each with its property:
  - **Share with all customers** widens who can see data. Approving a sharing request widens it the same way, so it stays confirmed too.
  - **Demoting the last Project manager** removes the project's last manager (§7.4 asks for a warning). Its confirmation is not destructive (default style), is pending on its own, keeps its error inside, and returns the focus to the role's trigger.
- A status that asks for more in a dialog (`rejected` asks for the reason, `duplicate` for the original ticket) is a dialog, not a choice that saves on selection.
- **This supersedes** the part of ADR 0025 and §8.6 that gives Undo to type, priority, assignee and status, and the parts of ADR 0026 on Undo and on the error toast of a change. Undo toasts stay for B1 removals.
- **Concurrent changes are queued on every record** (ADR 0026, widened): a second choice of a project role waits instead of being dropped.
- Pending, failure and success follow A1, with one recorded exception: the language of the account menu fails as A8 (an untimed error toast), because the menu closes on selection and the page is drawn again in the chosen language, so no control is left to hold an inline error.

### Where the decisions land

The repository's process puts the ADRs in this specification pull request and the changes of the system specification in the implementation pull requests:
- §2.8 makes the merge of a specification the acceptance of "the ADRs it introduces";
- `.ai/specs/README.md` (Flow, step 4) and §2.8 have the implementation pull request update `docs/spec/`;
- the tab-title specification did the same: ADR 0015 was proposed with it (bc837218), and §13.4 and §18.5 were changed by its implementation (2886e079).

So:
- **This pull request** proposes ADRs 0028, 0029 and 0030 (status `proposed`), marks the parts of ADRs 0025, 0026 and 0027 they supersede, and holds the full map above for approval (decision step 1 of #783). It also adds task S1-22.
- **Implementation PR 1** copies the whole map into §18.2 (rows) and §18.5 (rules) and marks every replaced rule there as deprecated, naming S1-22 (Rule 12). It sets the three ADRs to `accepted`, in their files and in the index. Each later PR removes the deprecation marks of the places it migrates.
- Decision step 2 of #783 had archiving confirmed in #781. Archiving moves to PR 3 instead, with the other kinds of removal, so that one PR gives every B2 confirmation its wording, on the error slot of PR 2. The `announceChange()` of #781 in `use-unarchive.ts` stays right for Unarchive in the banner; only its use as the Undo of archiving goes, with that Undo.

### Implementation

Six pull requests, in this order, each with its items of the [migration list](#appendix-migration-list). Each updates its rows of the system specification as the table below says, removes its deprecation marks in §18, and updates the user documentation. QA includes a screen-reader check of every focus and announcement row it touches.

1. **#781 aligned with the map, and the map in §18:** items 18, 19, 12a, 38, 39, 40, 41, 45, 48, 49, 53, 54, 55 and the `successFocus` of item 33.
2. **`ConfirmDialog`:** items 13, 24, 25, 33, 57–63.
3. **Kinds of removal:** items 43, 50, 20, 21, 16 (moot), 31, 51, 44, 22, 23, 26, 27.
4. **Focus and navigation:** items 2, 3, 8, 9, 28, 29, 30, 32, 34, 46.
5. **Changes that save on selection:** items 35, 36, 37, 15, 12b.
6. **The rest of A:** items 1, 4, 5, 6, 7, 10, 11, 12c, 52, 14, 17, 47, 56.

The last PR also moves this specification to `.ai/specs/implemented/` with the status `implemented`, updates the links to it from ADRs 0025–0030, and marks S1-22 as done.

## Changes to the system specification

| Section | Change | Lands in |
|---|---|---|
| §2.2 | The Undo example: Undo replaces a confirmation only where the inverse restores everything; a change that loses what its inverse cannot restore is confirmed, naming the loss | PR 3 |
| §7.4 (line 146) | A resend or revoke of an invitation that is no longer pending (`invitation.not_pending`, or a `404`) keeps the confirmation open with the message inside and only Close; the list behind it no longer shows the invitation | PR 2 |
| §7.4 | Removing a project member and archiving name their losses in the confirmation; an organization member is removed after a confirmation (naming the loss, or B3 without an e-mail address); an organization's project is removed after a confirmation naming the members' loss; an organization is deleted after its typed name; Unarchive is in the banner of both records | PR 3 |
| §8.2 (line 47) | A card dropped on `done` that waits for the requester's confirmation lands in Waiting for requester, and the move and its reason are announced; no toast | PR 1 (so that S1-14 builds the board this way) |
| §13.3 (line 85) | A draft that is gone while its form is open keeps its row in the list of drafts with the error "File {name} is no longer available" and Remove; its references are removed from the text; no toast. A file refused or failed on upload gets a row with its error | PR 6 |
| §8.6 (line 93) | A new ticket opens in the view with the focus on its `h1`; no toast | PR 4 |
| §8.6 (line 98) | "Immediate saving with undo" becomes saving on selection without Undo: choosing the previous value is the way back; Share with all customers stays confirmed | PR 5 |
| §14 (line 28) | Drag and drop: a library that says nothing of its own, so that the application says every drag announcement – pick up, move, drop, cancel – through the one `Announcer`, the drop with `announceChange()` – Atlassian pragmatic-drag-and-drop, or `@dnd-kit/react` without its Accessibility plugin, chosen by S1-14; the column a card lands in is known in the browser at the drop (open question 17) | PR 1 (before S1-14) |
| §18.2 | New rows: the map of user situations (A1–A9, the bulk exception, B1–B4, the focus table, D with its two exceptions), with the replaced rows marked deprecated until S1-22 is done | PR 1 |
| §18.2 (line 89) | The `ConfirmDialog` row: "a confirmation of a change that cannot be undone with Undo" becomes "a confirmation of a change of kind B2–B4, or of a recorded exception", with the error slot and `successFocus` | PR 2 |
| §18.2 (line 90) | The `DangerAction` row: "actions with consequences for everyone using the record" | PR 3 |
| §18.5 | The feedback, focus and pending rules of "Changing data" replaced by references to the map; the siblings of a pending action `aria-disabled`, never `disabled`; one way to end a stale Undo; no timed toast | PR 1 (rules); each later PR removes the deprecation marks of its places |
| §18.9 (line 394) | The reference implementation "a change saved on selection with **Undo**" becomes "a change saved on selection, queued, with an inline error" | PR 5 |
| ADRs | 0028 (B), 0029 (D) and 0030 (A and C) proposed here; set to `accepted` | PR 1 |

New or changed glossary terms (code identifier, EN/PL labels):

- None. The kinds of removal (B1–B4) and the situations (A1–A9) are names of the pattern catalogue (§18), not terms of the product; they have no code identifier and no label in the interface.

## Open questions

The research found no source that settles questions 1–6; each answer rests on own reasoning. The maintainer accepted all six proposed answers (2026-12-16, question dialog). Questions 13–17 came up in the second review; they were researched (research note §12) and accepted by the maintainer the same day. Questions 7–12 came up in the review of this specification. A second search checked the proposed answers (research note §11); none was contradicted, and two were refined (questions 8 and 12). The maintainer accepted all six answers, as refined (2026-12-16, question dialog). The reason given in the announcement of question 11 rests on own reasoning.

1. **The bulk change result.** Decision Q3 of #719 kept a toast, because the bar leaves with the selection. Under A the result does not show, but the control that made it leaves. — **Answer (maintainer, accepted):** the toast stays as a recorded exception: the place is gone, and that is a property of the place. It says how many tickets were changed and, where some now wait for the requester's confirmation, how many. Like every toast, it is not timed (question 9).
2. **The pending state of a choice that saves on selection:** a spinner on the trigger only after about 1 s (NN/g's 1-second limit). — **Answer (maintainer, accepted):** yes.
3. **Focus after an inline add** (domain, organization member). Heydon: stay in the form; Primer: the new item. — **Answer (maintainer, accepted):** stay in the form, because adding several in a row is the common task. The new row is said with `announceChange()`.
4. **The wording after Undo:** "… restored" (e.g. "Domain acme.com restored"). — **Answer (maintainer, accepted):** yes, one catalogue pattern.
5. **Errors in the one polite live region**, rather than a polite and an assertive region (Soueidan). — **Answer (maintainer, accepted):** polite only; an error in a form or dialog takes the focus, which is announced anyway.
6. **Unarchive** in the banner for both records. Today the organization has it in its banner, the project in the Danger zone. — **Answer (maintainer, accepted):** in the banner for both, as the place where the read-only state shows.
7. **The controls next to a pending action.** §18.5 has the others of a list or a pair `disabled` while one runs. `keepFocusInList` can move the focus to the next row's Remove at that moment, and a `disabled` control drops the focus to `<body>` (HTML focus fixup; tested in Chromium and WebKit). — **Answer (maintainer, accepted):** they take no press but keep the focus (`aria-disabled` through Base UI's `focusableWhenDisabled`, which ignores Enter and Space; without spinner or message. A menu trigger, which has no such prop, renders `Button` with it, as the account actions trigger does), as Show more does while its list is read again (ADR 0023).
8. **Ending a stale Undo.** #781 ends it in three places. — **Answer (maintainer, accepted):** in one place, the `onSuccess` of the `MutationCache`, which TanStack Query 5 runs before the mutation's own callbacks and before those of `mutate()` (read in `@tanstack/query-core` 5.108.1, `mutation.ts`). It acts only on the mutations that a person's change makes, marked by `meta` (TkDodo's scoping of global callbacks), so a write in the background does not end an Undo. Every change is made through a mutation (§18.5).
9. **Whether the bulk toast is timed.** — **Answer (maintainer, accepted):** no toast is timed, for the drivers of ADR 0025 and WCAG 2.2.1. This is stricter than most libraries, which time an informational toast at 4–10 s; after the map only Undo, A8 errors and the bulk result have toasts, and none of them is shown elsewhere. The bulk result is not shown elsewhere, so a timer would make it disappear while it is read.
10. **Where the focus goes after a deletion that leaves the page (A6):** the arrival page's `h1` or its banner? — **Answer (maintainer, accepted):** the banner. GOV.UK's notification banner, used after an action on the next page, takes the focus on load; here through `moveFocusTo` (ADR 0024) instead of `role="alert"`, keeping one live region (question 5). Primer and USWDS announce such a banner without moving the focus; this disagreement is recorded. The QA of PR 4 checks with a screen reader how the banner and Next.js's route announcement are read together.
11. **The Kanban drop on `done` (§8.2)**, which today explains the wait for the requester in a toast. The board has no control at which an inline explanation could stand. — **Answer (maintainer, accepted):** A2. The card shows where it went, and `announceChange()` says the move and its reason, as the board's drag announcements say a move (Atlassian, dnd-kit, hello-pangea announce where an item really landed). Giving the reason is own reasoning: no source was found for a drop redirected by a rule. The sentence is the one under Status (A3, item 6), from one translation entry (`status.confirmationRequested`). S1-14 builds the board this way; no exception is needed.
12. **The extra live regions** (the upload status of `AttachmentList`, the bulk selection count, the help search count). — **Answer (maintainer, accepted):** each says its text through `announce()` of the one `Announcer` (question 5); the visible text stays where it is. The announced text is taken from the visible element (Primer's `announceFromElement`), so the words are the same. It is announced when the person's own action in that place caused it, including its later results (question 14, which replaced the condition "while the focus is in the place"), and a repeated identical text is still said. The toast viewport and Next.js's route announcer are regions of the libraries and stay. The other regions – the loading statuses (`StatusText`, `LoadMore`), read errors (`ErrorText`), the mention suggestions' count, the tour tips, the invitation page's message and preview line (`invitation-message.tsx:16`, `invitation-preview-line.tsx:45`), the rate-limit alert (`rate-limited-alert.tsx:34`), `LoadingStatus` and the status and empty text of a combobox's list (`ComboboxStatus`, `ComboboxEmpty`, `packages/ui/src/components/combobox.tsx:183, 198`) – are other situations, decided in round 2.
13. **Several toasts without a timer** (review of afaa81e6, finding 11). The toaster closes only an Undo when a new toast comes; others stack (Base UI `limit` 3), and past the limit the older ones are hidden and cannot be reached. — **Answer (maintainer, accepted):** one toast at a time; every new toast of any kind closes the current one, the rule ADR 0025 gave Undo (Material, MDC-Android; Atlassian, Carbon, Fluent and React Spectrum stack, with timers). An error with no place that comes while an Undo shows closes it; every change with Undo has a way back without it (ADR 0025).
14. **When a status of a place is said** (finding 9). An upload's later states come after the focus has left, and the attachment lists read again in the background say the status of others' files. — **Answer (maintainer, accepted):** when the person's own action in that place caused it – keyboard, pointer, drop or paste – including its later results; never when someone or something else changed it (Uppy, WordPress, ARIA25; the focus condition of React Aria and GOV.UK autocomplete guards only an immediate answer). The wording is own reasoning.
15. **Failures of attachment uploads** (finding 7). No row exists today for a refused or failed file, and a draft no longer available leaves the form; all show a toast. — **Answer (maintainer, accepted):** a row in the list of drafts with the error, Remove, and Try again for a failure that may pass; the draft no longer available keeps its row with that error (Carbon file uploader, react-dropzone, Uppy, Ant; GitHub, GitLab and GOV.UK show one message at the control but have no list of files). §13.3 changes.
16. **The live role of `Alert`** (finding 3). — **Answer (maintainer, accepted):** removed. A banner is said by the focus; the one warning that appears after a choice (Share with all customers) says its text through `announce()` (GOV.UK, Primer Banner and Atlassian section message have no live role; O'Hara: a region inserted with its content is announced least reliably).
17. **The drag library of the board** (finding 6). `@dnd-kit/core` 6.3.1, named in §14, always renders an assertive region of its own and says by default the column a card was dropped over. — **Answer (maintainer, accepted):** the library says nothing of its own and the one sentence goes through `announceChange()`; §14 names Atlassian pragmatic-drag-and-drop (no region of its own) or `@dnd-kit/react` without its Accessibility plugin, and S1-14 chooses between them (`@hello-pangea/dnd` also always renders a region).

18. **The error of a control outside a form** (gap found when PR 1 was proposed). No shared part existed; Rule 6 asks for one. — **Answer (maintainer, accepted, 2026-12-16):** `ControlError` and `useControlError()` of `@trybun/ui`: the error icon and the text under the control, linked by `aria-describedby` only while it shows (WAI-ARIA allows neither `aria-invalid` nor `aria-errormessage` on a button; VoiceOver with Safari does not support `aria-errormessage`; React Aria links its Select trigger the same way), no live role, said once with `announce()`, the focus left on the control, cleared at the next attempt. `FieldError` gets the same icon, so the error at a field and at a control look alike. `SignOutButton` and the failed redirect of an invitation's offer, which show the same situation with `ErrorText` (`role="alert"`), are added to PR 6 (item 56).
19. **Which mutations are a person's change** (gap). — **Answer (maintainer, accepted):** every write a person starts, their own settings included, is marked `meta: { personChange: true }`; the progress of a tour, a draft upload and the removal of a draft are not (a background write; a part of composing). A change ends the Undo of every change that started before it – also of one still running when it started – and never the Undo of a change that started after it (refined after the review of #781, which found that the first wording, "the Undo that showed when the change started", left the Undo of a change still running), and the lint requires `meta` on every `useMutation` (Material: an action snackbar stays "until the user performs another action"; TkDodo's scoping of global callbacks).
20. **The focus at the edges of an inline add** (gap). — **Answer (maintainer, accepted):** at the limit (50 domains, 100 projects of an organization) a text stands in for the form and takes the focus after the addition that reached it; a confirmed move of a member gives the focus to the e-mail field, Cancel and Escape to the opener – `successFocus` of `ConfirmDialog` (item 33) is brought forward to PR 1. The addition of an organization's project gives the focus back to its picker, as the other inline adds do.
21. **`ConfirmDialog` of design-system step 5 in this map's PR 2** (found when PR 2 was proposed: both change the same component and its consumers). — **Answer (maintainer, accepted, 2026-12-17):** PR 2 also moves `ConfirmDialog` onto Base UI `AlertDialog` (`role="alertdialog"`, initial focus on Cancel, no closing by an outside press) and checks #388, as the design-system specification decided (its question 13); `Timestamp` (#616, points 1–2) stays a step of its own (5b).
22. **Closing a confirmation while its change is sent** (the research for PR 2 found the libraries split: Primer, Ant Design, MUI Toolpad and Spectrum keep Cancel working, Carbon disables Cancel but not Escape; no source says what Cancel means for the request). — **Answer (maintainer, accepted):** the confirmation waits for the end of its request: Cancel takes no press but keeps the focus (`aria-disabled`, as the controls next to a pending action, §18.5), and Escape and an outside press are ignored, so a failure always has the dialog to show it in. The same holds for the dialogs with a form.
23. **The style of the control that opens a B2–B4 confirmation** (the research for PR 2 found no system that fills a repeated row action with red: GitLab Pajamas asks for the default variant in a list and `danger` only for the final confirmation, Primer keeps routine deletions inline or in a menu and high-impact ones in a Danger zone, Carbon uses a lower emphasis when the action is one of several; GOV.UK and Atlassian keep every opener neutral). — **Answer (maintainer, accepted):** an opener in a row or a menu is neutral (a menu item is `destructive`, as Deactivate today); an opener in the Danger zone uses a new `danger` variant of `Button` – red text and border on the neutral background, filled on hover (Primer's danger); the confirm button is `destructive`. This replaces "B2–B4 openers destructive" of the earlier list (C9).
24. **The labels of the confirmations left out of C8** – discarding typed text (a new or edited comment, a description, a new ticket) and redacting a comment. — **Answer (maintainer, accepted):** "Discard changes" with "Keep editing" in all four, a recorded exception to "Cancel" where Cancel could mean either answer (Polaris, GitLab); "Redact comment".
25. **The error of a form or a dialog** – `FormError` was the only error without the icon that question 18 gave `FieldError` and `ControlError` (the research found an icon on the form-level error in Primer, Carbon, Spectrum, Fluent, Shopify and Atlassian, none in GOV.UK; WCAG 1.4.1 does not require one). — **Answer (maintainer, accepted):** `FormError` uses the same error line (the icon and the text) and keeps taking the focus; no box, as a form or a dialog shows one error, not a summary.
26. **A refusal no retry can overcome, in any confirmation** (the review of #785 found the refusal of a sharing request a colleague decided first lost with its row in Pending sharing approvals, and retries offered that can only fail). — **Answer (maintainer, accepted, 2026-12-17):** one rule for every confirmation and every dialog that decides with a form: a refusal because the thing is gone (`404`, `organization.member_not_found`), already decided (`invitation.not_pending`, `ticket.sharing_not_pending`) or archived meanwhile (`project.archived`, `organization.archived`) says why inside and offers only Close; while the dialog is open, the page is not read again after such a refusal, and it is read again when the dialog closes (`isNoLongerPossible`, `refreshUnlessConfirming`, `useHeldRefresh`). Own reasoning: the rule of §7.4 for invitations, made general.
27. **The close button in the corner of a confirmation** (research note §14). — **Answer (maintainer, accepted):** a confirmation has none; it closes through its answers or Escape (APG Alert Dialog, Fluent 2, Spectrum, Material; Primer, Carbon, Atlassian and Polaris keep it – a disagreement recorded). Dialogs with a form keep it.
28. **A change made without a connection** (the review of #785: TanStack Query's default network mode pauses a change offline, which left a dialog that cannot be closed, and a pending button, waiting for the network; research note §14). — **Answer (maintainer, accepted):** a change is sent at once also offline (`networkMode: 'always'` for mutations), and a request that never reached Trybun is a refusal shown where the change was made, with "Trybun could not be reached. Check your connection and try again." (`NetworkError`, `errors.client.network`). Reads keep pausing offline, as `QueryErrorRetry` shows.
29. **How the arrival of a navigation after an action is carried** (proposal of PR 4: the banner after a deletion that leaves the page, A6, and the focus on the new page's `h1` after a creation, A5; Next.js has no mechanism for either). — **Answer (maintainer, accepted, 2026-12-18):** one shared arrival, a one-time record in `sessionStorage` for the target pathname, read once by one component of each shell, as GitLab's `visitUrlWithAlerts` keeps its alerts; it outlives the full page load that `router.push` becomes after a deploy (Next 16.4.6 `fetch-server-response`), and it is gone on reload, Back and in a new tab, as the flash of Rails, Django and Remix and GOV.UK's green banner ("remove … when the user moves to a new page"). A record for another pathname is dropped. The heading is awaited past a loading skeleton. Next's route announcer still says the title before the focus moves; the order is checked in the QA with a screen reader. Rejected: memory only (lost on that full page load), a query parameter (shown again on Back and reload, stale in a shared link), history state (no API in the App Router, shown again on Back), a cookie or server session (a server path the client mutations do not have; the wrong tab under parallel requests).
30. **The look of the arrival banner** (no `success` variant in `Alert`). — **Answer (maintainer, accepted, 2026-12-18):** a new `success` variant of `Alert`, the subtle fill of its status like the others, with a check icon, as GOV.UK's green banner after an action, Primer's and Polaris's success banners and GitLab's success alert. Rejected: `info` (does not say the action succeeded), `default` (easy to miss).
31. **Where the focus goes when the last row of a list without a heading leaves** (the review of #787: the files of a form below its editor kept the focus in the list, and their last one sent it to the heading of the page). — **Answer (maintainer, accepted, 2026-12-18):** to the field the files belong to: `keepFocusInList` takes `onEmpty` for a list that belongs to a field, and each form gives its editor; the next and previous rows stay as for every list (React Aria, Roselli). Rejected: the drafts as before the PR (the focus on `<body>`, a known gap left to PR 6).
32. **When the arrival banner leaves** (the review of #787: switching Active and Archived keeps the pathname). — **Answer (maintainer, accepted, 2026-12-18):** with every change of the address, its query included – a new request in the flash of Rails, Django and Remix, a new page for GOV.UK; the banner of a past action never stands over another view. `Arrival` reads the query in `Suspense`.
33. **The navigation after accepting an invitation** (the review of #787: `continue-acceptance.tsx` loads the landing page in full, with no arrival). — **Answer (maintainer, accepted, 2026-12-18):** an entry into the application, decided in round 2 of the map with signing in and the first run; nothing changes in round 1.

## Acceptance criteria

Process:
- [ ] ADRs 0028, 0029 and 0030 are in `docs/adr/` and in its index, with status `proposed`; ADRs 0025, 0026 and 0027 name the parts they supersede.
- [ ] Task S1-22 is in the implementation plan, lists every item of the migration list by PR, and names its deadline (group 7 of Stage 1).
- [ ] After PR 1, §18.2 and §18.5 hold the map, the replaced rules are marked deprecated with a reference to S1-22, and ADRs 0028–0030 are `accepted`.
- [ ] After PR 6, no deprecation mark of this map is left in §18, S1-22 is done, and this specification is in `implemented/`.

Per pull request, each item of the migration list behaves as its row of the map says:
- [ ] **PR 1:** removing a domain and revoking the Administrator role show an Undo toast and no confirmation; their Undo says "… restored"; an inline add keeps the focus in its field; no `disabled` on the account actions trigger or on the siblings of a pending removal; a later change ends a previous Undo through one mechanism, tested once; a mutation without the person's-change `meta` leaves the Undo open; the cache's callback runs before a B1 removal adds its own toast; Enter and Space on an `aria-disabled` sibling do nothing and the focus stays. §8.2 describes the Kanban drop of question 11 and §14 a drag library that says nothing of its own; granting the Administrator role is said with `announceChange()`.
- [ ] **PR 2:** every confirmation is an `alertdialog` with the focus first on Cancel, stays open on a failure with the error inside, which takes the focus, and cannot be closed while its request is sent; Cancel and Escape return to the opener; confirm buttons name the verb and the object, and a discard confirmation offers "Keep editing"; openers in rows and menus are neutral, those of the Danger zone `danger`, confirm buttons of B2–B4 `destructive`; `FormError` shows the error icon.
- [ ] **PR 3:** each removal shows the kind of the B table: an organization member and an organization's project are confirmed with the loss named, a member without an e-mail address with a B3 confirmation, archiving with the revoked invitations named and no Undo; deleting an organization needs its typed name; Unarchive is in the banner of both records; `Alert` has no live role, and the warning of Share with all customers is said once when it appears; Rule 2's example is refined.
- [ ] **PR 4:** no action of the focus table leaves the focus on `<body>` (component and E2E tests); after a creation the new page's `h1` has the focus and no toast shows; after a deletion the arrival banner has the focus.
- [ ] **PR 5:** no choice that saves on selection offers Undo; a second choice of a role waits for the first; a spinner shows on a trigger only after about 1 s; a failure shows an inline error at the control; Hide events is never `disabled`; demoting the last Project manager asks in a default-style confirmation that is pending on its own.
- [ ] **PR 6:** no success toast except Undo and the bulk result; no toast is timed; Copy and the requested confirmation of a `done` say their outcome inline; the bulk pickers are never `disabled`, and bulk reject stays pending with its error inside; the resolution answer and setup show a notice that takes the focus; no live region is left except the `Announcer`, the library regions named in question 12 and the regions left to round 2; one toast shows at a time; each status of a place is said when the person's own action caused it, also later (an upload checked after the focus left), never for another person's change, and a repeated identical count is said again; a refused or failed file and a draft no longer available show a row with the error and Remove, and a failure that may pass offers Try again.

For every pull request:
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tours updated where relevant (Rules 3, 4).

## Appendix: migration list

The places are on `origin/main` at cc5d9c85. #781 will move some lines of the files it changes; its own changes (the settings "Saved", `announceChange()` for the administration lists) are not repeated here. Audit ids (C1, T13, O4…) are those of #783. Paths are under `apps/web/src/features/` unless they start with `apps/`, `packages/` or `docs/`. Items 1–37 are the list of the research; items 38–56 were added by the reviews and the decisions of 2026-12-16 (there is no item 42). Each item belongs to one PR; an item split between PRs has a letter.

### PR 1 – #781 aligned with the map, and the map in §18

- **18.** Removing a domain (O4): Undo (B1) – `organizations/components/organization-domains.tsx:74–81`.
- **19.** Revoking the Administrator role: confirmation → Undo (B1) – `users/components/account-actions.tsx:27–28, 91, 113`; granting it: the success toast → `announceChange()` (A2) – `users/components/account-actions.tsx:50`.
- **12a.** Failures in the administration, toast → at the place: removing a domain, at its row (`organizations/components/organization-domains.tsx:81`); adding a domain or an organization member, which are forms → their `FormError` (`organizations/components/organization-domains.tsx:50`, `organizations/components/organization-members.tsx:73`); adding an organization's project (`organizations/components/organization-projects.tsx:51, 76`); the direct actions of the account actions menu, U1, at its trigger (`users/components/account-actions.tsx:54`).
- **38.** Never `disabled`: the account actions trigger – `users/components/account-actions.tsx:83`.
- **39.** The siblings of a pending removal `aria-disabled` (question 7) – `organizations/components/organization-domains.tsx:108, 155`, `organizations/components/organization-projects.tsx:105`, `organizations/components/organization-members.tsx:201`, `organizations/components/organization-projects.tsx:170` (the `removeProject.isPending` part).
- **40.** "… restored" after Undo (open question 4): the Undo of a domain and of the Administrator role.
- **41.** One way to end a stale Undo (question 8): the `onSuccess` of the `MutationCache` in `apps/web/src/lib/query-client`; the calls of `closeUndoToast()` that #781 adds in `packages/ui/src/components/toast.tsx` (`announceChange`), `apps/web/src/lib/forms/use-saved-message.ts` and `tickets/mutations.ts` go.
- **45.** An inline add keeps the focus in its field (open question 3): a domain (`organizations/components/organization-domains.tsx:58`), an organization member by e-mail (`organizations/components/organization-members.tsx:79`).
- **49.** The map into §18.2 and §18.5, with the replaced rules marked deprecated (S1-22); ADRs 0028–0030 `accepted`. The amendment of ADR 0027 that #781 proposes (when "Saved" goes) refines a part that ADR 0030 keeps, and stays.
- **48.** The Kanban drop on `done` (questions 11 and 17): §8.2 line 47 and §14 line 28; S1-14 builds it so.

- **53.** `ControlError` and `useControlError()` in `@trybun/ui`, with the error icon in `FieldError` too (question 18).
- **54.** The focus after an inline add of an organization's project goes back to its picker, or to the text that stands in for it; at the limit of 100 projects a text replaces the picker (question 20) – `organizations/components/organization-projects.tsx`.
- **55.** At the limit of 50 domains a text replaces the add form and takes the focus after the last addition (question 20) – `organizations/components/organization-domains.tsx`.
- **33 (part).** `successFocus` of `ConfirmDialog`, used by the confirmed move of an organization member (question 20) – `packages/ui/src/components/confirm-dialog.tsx`, `organizations/components/organization-members.tsx`; the rest of item 33 stays in PR 2.

### PR 2 – `ConfirmDialog`

- **13.** Failures in confirmations (C10): an error slot (`FormError`, takes the focus); every consumer stays open on a failure (the `onError` of each) – `users/components/account-actions.tsx:53`, `organizations/components/organization-members.tsx:232`, `attachments/components/ticket-attachments.tsx:46–47`, `comments/components/comment-item.tsx:174`, `invitations/components/pending-invitation-list.tsx:92, 98–103` (with the §7.4 change of line 146), `projects/components/project-members.tsx:72` (the removal), the deletions of a project and an organization (`projects/components/project-danger-zone.tsx:48, 127`, `organizations/components/organization-danger-zone.tsx:31, 85`); `ShareDialog` of `tickets/components/sharing-dialogs.tsx` moves onto `ConfirmDialog` (D5).
- **24.** Confirm labels of verb and object (C8): "Delete" → "Delete comment", "Delete attachment"; "Remove" → "Remove member"; "Revoke" → "Revoke invitation"; "Deactivate" → "Deactivate account"; "Move" → "Move member".
- **25.** Opener styles (C9, question 23): openers in a row or a menu neutral, a menu item `destructive`; the openers of the Danger zone (Archive, Delete project, Delete organization) the new `danger` variant of `Button`; the confirm buttons of B2–B4 `destructive` (also Create new link of an invitation, B2).
- **57.** `ConfirmDialog` on Base UI `AlertDialog` (question 21): `role="alertdialog"`, initial focus on Cancel, no closing by an outside press; #388 checked.
- **58.** No closing while pending (question 22): Cancel `aria-disabled`, Escape and an outside press ignored until the request ends – in `ConfirmDialog` and in the dialogs with a form (`ShareDialog`, `RefuseSharingDialog`, the reject, duplicate and redaction dialogs, the dialogs that create or add).
- **59.** Labels (question 24): the four discard confirmations "Discard changes" / "Keep editing"; the redaction "Redact comment".
- **60.** `FormError` with the error line of question 18 (question 25), in its 20 places.
- **61.** A refusal no retry can overcome (question 26): only Close and the page read again on Close, in every confirmation and in the dialogs that decide with a form (refuse sharing, reject, mark as a duplicate, redaction); the result of a bulk change cannot be closed while its retry is sent.
- **62.** No close button in the corner of a confirmation (question 27).
- **63.** Changes sent at once offline, with the message of a failed connection (question 28) – `lib/query-client/query-client-config.ts`, `lib/api-client/browser-api-client.ts`.
- **33.** `ConfirmDialog` focus (F6, R4): Cancel and Escape always to the opener; `successFocus` for the confirmation; the local `focusAfter` of `tickets/components/sharing-dialogs.tsx:33–41` goes.

### PR 3 – Kinds of removal

- **43.** An organization member with an e-mail address (O9, O10): Undo → a B2 confirmation naming the loss of access to the organization's tickets and of watching them, with its error inside – `organizations/components/organization-members.tsx:107–123`; the user documentation `docs/user/en/administrator/how-to/manage-organizations.md:33, 40` and its Polish page.
- **50.** An organization's project (O6): a B2 confirmation naming the members' loss of access to its tickets, with its error inside – `organizations/components/organization-projects.tsx:107–112`.
- **20.** An organization member without an e-mail address: a B3 confirmation – `organizations/components/organization-members.tsx:114–115`.
- **21.** Archiving a project or an organization (J9, O11): Undo → a B2 confirmation naming the revoked invitations and the read-only state – `projects/components/project-danger-zone.tsx:58–66`, `organizations/components/organization-danger-zone.tsx:38–43`; the user documentation `docs/user/en/administrator/how-to/create-archive-and-delete-a-project.md:23` and `manage-organizations.md`, with their Polish pages.
- **16.** The Undo of an organization's archive (O12, `organizations/components/use-unarchive.ts:26`): moot, as archiving has no Undo after item 21.
- **31.** After Archive is confirmed, the focus goes to Unarchive in the banner (F4).
- **51.** `Alert` loses its `role="status"` (open question 16): a banner is said by the focus that moves into it, and the warning of Share with all customers, which appears after that choice, says its visible text through `announce()` – `packages/ui/src/components/alert.tsx:31`, `tickets/components/visibility-choice.tsx:52`; the static warning of `tickets/components/redaction-dialog.tsx:124` needs nothing.
- **44.** The project's Unarchive moves from the Danger zone to the banner (open question 6) – `projects/components/project-danger-zone.tsx:83–96` → `projects/components/project-settings.tsx:70–74`; a failed Unarchive shows its error in the banner of both records (`organizations/components/use-unarchive.ts:31`, `projects/components/project-danger-zone.tsx:48`).
- **22.** Removing a project member (J5): the confirmation names the unassignment of open tickets; the opener, in a row, stays neutral and the confirm button is `destructive` (question 23, done in PR 2).
- **23.** Deleting an organization (O14): the typed name (C7).
- **26.** The wording of `DangerAction` and of its §18.2 row (R1, C4).
- **27.** Rule 2's example in §2.2 (R2, C5).

### PR 4 – Focus and navigation

- **2.** An inline edit saved, said with `announceChange()` (T13, T14, C2) – `tickets/components/ticket-title.tsx:98`, `tickets/components/ticket-description.tsx:166`, `comments/components/comment-edit-form.tsx:68`.
- **3.** A comment deleted, said with `announceChange()` (C3) – `comments/components/comment-item.tsx:170`.
- **8.** A creation (P1, N1, J1, O1): no success toast (`tickets/components/new-ticket-form.tsx:67`, `tickets/components/team-ticket-form.tsx:157`; §8.6 line 93); the new page's `h1` takes the focus.
- **9.** A deletion that leaves the page (J12, O14): the success toast (the `onSuccess` of each) → a banner on the arrival page that takes the focus – `projects/components/project-danger-zone.tsx:127–129`, `organizations/components/organization-danger-zone.tsx:85–87`.
- **28.** Attachments (F1): no `finalFocus` to the heading and no permanent `tabIndex` – `attachments/components/ticket-attachments.tsx:61, 110`; `AttachmentList` uses `useKeepFocusInList`.
- **29.** The timeline (F3): `keepFocusInList` for comments – `comments/components/timeline-list.tsx:67`.
- **30.** Inline editors (F2): the focus back to Edit, or to the comment's ⋯ menu trigger – `tickets/components/ticket-description.tsx:105–109`, `comments/components/comment-edit-form.tsx:69, 116`, `comments/components/comment-item.tsx:103`.
- **32.** A navigation (F7): the new page's `h1` through one shared helper after J1, O1, J12, O14, P1, N1.
- **34.** The last-row logic of the project invitations through the shared helper (F5) – `projects/components/project-invitations.tsx:36–52`.
- **46.** A dialog that adds returns the focus to its opener – `projects/components/add-member-dialog.tsx:148, 208`, `invitations/components/invite-dialog.tsx:68`.

### PR 5 – Changes that save on selection

- **35.** Undo removed from type, priority, assignee and status – `tickets/components/ticket-field-panel.tsx:77–81, 107–111`, `tickets/components/assignee-control.tsx:75–88`, `tickets/components/status-control.tsx:103–118`, `tickets/components/use-field-change.ts` (with its `announce()` of line 40); §8.6 line 98; §18.9 line 394; the user documentation (`docs/user/en/team/reference/ticket-view.md` and its Polish page).
- **36.** The role queued instead of dropping a second choice (J3) – `projects/components/project-members.tsx:79`.
- **37.** A spinner on every save-on-selection trigger only after about 1 s (open question 2).
- **15.** Demoting the last Project manager (J4): the recorded exception to D, a default-style confirmation with its own pending and its error inside (pending and the error inside done in PR 2, through `LazyConfirmDialog`) – `projects/components/project-members.tsx:205–216`; Hide events (T19) never `disabled` – `tickets/components/activity-timeline.tsx:56`.
- **12b.** Failures of choices that save on selection, toast → inline at the control: the ticket fields (`tickets/components/use-ticket-change-error.ts:17`), the visibility (`tickets/components/visibility-control.tsx:53`), the portal's visibility (`tickets/components/portal-visibility.tsx:36`), the role (`projects/components/project-members.tsx:72, 75`), Hide events (`tickets/components/activity-timeline.tsx:61`).

### PR 6 – The rest of A

- **1.** A comment added, said with `announceChange()` (C1) – `comments/components/comment-form.tsx:130`.
- **4.** Raw `announce()` → `announceChange()` – `tickets/components/visibility-control.tsx:79`, `tickets/components/portal-visibility.tsx:38`, `tickets/components/ticket-list.tsx:180, 190`.
- **5.** Copy inline (T15, I5): "Copied" at the button, said once; a failure at the button – `tickets/components/team-ticket-view.tsx:111–117`, `invitations/components/invitation-link.tsx:21–23`.
- **6.** A `done` that waits for the requester's confirmation (T6): the info toast → an explanation under Status – `tickets/components/status-control.tsx:100`.
- **7.** Bulk changes (T16–T18): the pickers never `disabled` (`tickets/components/ticket-bulk-action-bar.tsx:144, 163, 175`); bulk reject stays pending until the request ends, with its error inside (`tickets/components/ticket-bulk-action-bar.tsx:204`, `tickets/components/bulk-reject-dialog.tsx:95`); a request refused as a whole shows its error at the bar (`tickets/components/ticket-list.tsx:334`); the result toast stays as the exception, untimed (`tickets/components/ticket-list.tsx:355`).
- **10.** The resolution answer (P3, P4): a notice replaces the buttons and takes the focus; a failure at the buttons; its own `role="status"` goes; the other answer `aria-disabled` while one is sent – `tickets/components/resolution-confirmation-panel.tsx:22–26, 44, 54`, `tickets/components/resolution-confirmation.tsx:70, 80`.
- **11.** Setup (X1): the `SetupMessage` notice takes the focus – `setup/components/administrator-form.tsx:80`.
- **12c.** Upload failures of attachments (open question 15): the error toast → a row in the list of drafts with the error, Remove, and Try again for a failure that may pass; a file over the size or count limit gets such a row too, and a draft that is no longer available keeps its row with that error; the error is said through `announce()`, as a later result of the person's own upload (question 14) – `attachments/use-attachment-drafts.ts:107, 126, 142, 185`, `packages/ui/src/components/attachment-list.tsx`, §13.3.
- **52.** The toaster shows one toast at a time and none is timed (open question 13): every new toast closes the current and pending ones, not only an Undo – `packages/ui/src/components/toast.tsx:73–82` and its `ToastProvider` (`timeout` 0).
- **14.** Failures with no place keep an untimed toast (A8): the Undo failures, Sign out (`app-shell/components/user-menu.tsx:52–53, 87`), the language (`app-shell/components/user-menu.tsx:100`, silent today).
- **17.** One shared error helper for A8 instead of the copies of `showError` (Rule 6), for what remains of them after items 12a–12c and 13.
- **56.** The failure of `SignOutButton` and of the redirect of an invitation's offer: `ErrorText` (`role="alert"`) → `ControlError` (question 18) – `sessions/components/sign-out-button.tsx:43`, `invitations/components/invitation-offer.tsx:143`.
- **47.** The extra live regions through `announce()` of their visible text, when the person's own action in their place caused it, including its later results (questions 12 and 14); the attachment lists of a ticket and of its comments, read again in the background, no longer say the status of files others uploaded – `packages/ui/src/components/attachment-list.tsx:136`, `tickets/components/ticket-bulk-action-bar.tsx:134`, `help/components/help-search.tsx:44`.

## Changelog

- 2026-12-16 – Created as a draft from the decisions of round 1 on #783 (A, B, C and D-B accepted by the maintainer); six open questions resting on own reasoning.
- 2026-12-16 – The maintainer accepted the proposed answers to all six questions: the bulk toast as a recorded exception, the focus staying in an inline add form, Unarchive in the banner of both records, the spinner after about 1 s, "… restored" after Undo, and one polite live region for errors.
- 2026-12-16 – Reworked after the review of #784 and the maintainer's decisions of the same day: removing an organization member and an organization's project are B2; demoting the last Project manager is a recorded exception to D. Added ADRs 0028–0030 (proposed), the research note, task S1-22 with the migration list by PR, the missing rows (A9, the focus after an inline add, a dialog that adds, a B1 removal, a banner that leaves, a choice, an Undo), questions 7–12 with proposed answers, the sections each PR changes (§8.6 instead of §8.5; §7.4, §8.2, §18.2 and §18.9 added; §13.4 and §18.6 dropped) and checkable criteria per PR.
- 2026-12-16 – Questions 7–12 checked by a second search (research note §11) and accepted by the maintainer: `aria-disabled` for the controls next to a pending action, the stale Undo ended in `MutationCache.onSuccess` scoped by `meta`, no toast timed, the focus on the arrival banner, the Kanban drop as A2 with its reason, and the extra regions through `announce()` of their visible text while the focus is in their place.
- 2026-12-16 – Second review (afaa81e6) addressed: ADR 0030 carries questions 8 and 11; the language of the account menu fails as A8, a recorded exception within D; Grant of the Administrator role in A2; §8.2 and the Kanban item moved to PR 1; criteria for the refinements; live regions left to round 2 named. Questions 13–17 accepted by the maintainer: one toast at a time, a status said for the person's own action and its later results, upload failures in rows (§13.3), `Alert` without a live role, a drag library that says nothing of its own (§14).
- 2026-12-16 – Third review (ca65dcf4) addressed: S1-14 requires S1-22 PR 1 and names the shared translation entry; the drop said with `announceChange()` and the other drag announcements with `announce()`; the combobox status regions left to round 2; the full research reports in the research note (Appendices A and B); the focus after a toast, the section lists, the item numbering, criteria and user-documentation paths aligned.
- 2026-12-16 – Approved by the maintainer (merge at their word in the session): status `approved`.
- 2026-12-16 – Implementation PR 1 (#781): questions 18–20 accepted by the maintainer (`ControlError` with the icon in `FieldError` too; the `meta` of a person's change; the focus at the limit and after a confirmed move); items 53–56 added, item 39 completed, `successFocus` of item 33 brought forward to PR 1. Research: `research-pr1-gaps.md` of the session (summarised in the answers).
- 2026-12-17 – S1-22 PR 2 proposed: questions 21–25 researched (research note §13) and accepted by the maintainer – `ConfirmDialog` of design-system step 5 joins PR 2, no closing while pending, neutral openers in rows and `danger` in the Danger zone (replacing "B2–B4 openers destructive"), "Discard changes" / "Keep editing" and "Redact comment", `FormError` with the error icon; items 57–60.
- 2026-12-17 – Review of #785 (comment 7808579017): questions 26–28 researched (research note §14, Appendix D) and accepted by the maintainer – one rule for a refusal no retry can overcome, no close button in the corner of a confirmation, changes sent at once offline with the message of a failed connection; items 61–63.
- 2026-12-18 – S1-22 PR 3 proposed and accepted by the maintainer: the texts naming each loss (in Polish first), "Remove access" (pl "Odbierz dostęp") as the confirm button of an organization's project, as "Delete project" (pl "Usuń projekt") names the deletion of a project; `ArchivedBanner` of `@trybun/ui` as the one banner of an archived record, with `UnarchiveAction` of `features/app-shell`.
- 2026-12-18 – Review of #786: the maintainer chose one Polish name for the Danger zone, "Strefa zagrożenia" (the organization's page said "Strefa niebezpieczna", WCAG 3.2.4); the confirmation of archiving gives the focus to Unarchive through `successFocus` alone, as it closes only after the archived record is read again; in the portal, the warning of All customers is said with the outcome of the choice, in one message.
- 2026-12-18 – QA of #786: the error of Unarchive under the button of the archived banner had 1.28:1 on the solid warning fill (1.68:1 dark; WCAG 1.4.3). The maintainer chose the subtle fill for every status `Alert`, everywhere: the tint, border and icon of its status with the text of the page, as Primer, Polaris, Atlassian's section message, Fluent, USWDS and Bootstrap show a message in the page; a solid fill stays for buttons and badges. Rejected: a solid fill with the error in the colour of the fill (an error that no longer looks like one, and inverse colours for every control inside), the error below the banner (away from its control, against `ControlError`), a solid title strip as in Polaris (made for messages of a whole page).
- 2026-12-18 – Review of the subtle alert in #786: the `secondary` Unarchive vanished on the tint (1.00:1 light, 1.08:1 dark), so the maintainer chose the bordered `outline` button for an action in a status `Alert`, the neutral action of the system as on the page and in the form of an internal note, as Primer and Polaris put a bordered button in a banner. Rejected: the primary button (Teal is the main action of a page, and Unarchive is rare and changes the state of the record), a bordered `secondary` variant for alerts only (one place only).
- 2026-12-18 – S1-22 PR 4 proposed: questions 29 (the arrival through `sessionStorage`) and 30 (`Alert` `success`) answered by the maintainer.
- 2026-12-18 – S1-22 PR 4 implemented: `setArrival()` and `Arrival` of the shell for the six navigations after an action, the page's heading marked by `PageHeader` (`data-page-heading`), `Alert` `success`; the inline editors give the focus back through `useFocusWhenShown` and say their save (A4); a comment deleted is said (A2); the attachments and the timeline keep the focus through `keepFocusInList`; the project invitations' own last-row focus removed; the add dialogs' return to their opener covered by tests.
- 2026-12-18 – Review of #787: questions 31–33 answered by the maintainer; the heading of an arrival kept through Strict Mode's second effect, never taken back from a person who moved the focus while the page loaded; the banner a region named by its text; an unchanged comment closes without a request or a message, as the title.
- 2026-12-19 – S1-22 PR 5 proposed and accepted by the maintainer, then implemented: no Undo on the choices that save on selection; the error of a refused choice under its control (`useTicketChoiceError`, `ControlError`) in place of the error toast; `PendingSpinner` `delayed`, shown after about 1 s by CSS (`--animate-pending-reveal`), on `SelectTrigger`, `ComboboxInput`, the bottom-sheet buttons, the visibility choice and Hide events; the role of a member queued per member and the account's settings queued (`scope`); Hide events never `disabled`; the demotion of the last Project manager in the row of its role, giving the focus back to the select; the Undo toast tests moved to a B1 removal (a domain).

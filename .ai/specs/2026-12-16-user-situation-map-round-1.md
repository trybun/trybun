# User situation map, round 1: what the application does after an action

|  |  |
|---|---|
| Status | `draft` |
| Created | 2026-12-16 |
| Plan task | – |
| System specification sections | §2.2, §7.4, §8.5, §13.4, §18.2, §18.5, §18.6 |
| Related issues / PRs | #783 (audit, decisions [7769828871](https://github.com/trybun/trybun/issues/783#issuecomment-7769828871)); #782 (Rule 12 for user situations); #719 (steps 4b2b, 4b2c and 4c are replaced by this specification); #780, #781; ADR 0025, ADR 0026, ADR 0027 |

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

The research, with quotes, URLs and the full 37-item migration list, is summarised in the decisions on #783 and kept with the session.

## Goals

- One pattern for each of the four cross-cutting questions (A–D), approved as a whole before implementation, with exceptions only for a property of the place (Rule 12).
- A map of user situations in §18 that every later change is checked against (Definition of Done, item 12).
- Every place found by the audit migrated, with each place listed in a task below.

## Non-goals

- The other cross-cutting questions of #783 are round 2:
  - E: forms;
  - F: errors of reads;
  - G: loading and empty states;
  - H: page structure;
  - I: presenting data;
  - J: wording.
- The command palette and keyboard shortcuts (S2-05).

## Proposed change

### A. Feedback after an action

| Situation | Success | Failure | Pending |
|---|---|---|---|
| A1. The result shows on the focused control (a choice that saves on selection) | nothing | an inline error at the field, said with `announce()`, cleared by its next change | the new value at once; the change is queued (ADR 0026) |
| A2. The result shows in place, away from the focus (a row added or removed, a state changed, a comment added, a request decided) | nothing visible; `announceChange()` says it | at the control; in a dialog, inside it | pending `Button` / pending confirmation |
| A3. The result does not show and the page stays (Save of a settings form, Copy, a requested confirmation) | an inline message at the control (`SavedMessage`), said once | at the control | pending `Button` |
| A4. An inline editor saved (title, description, comment) | the updated content; `announceChange()` | the editor stays, with a `FormError` | pending Save |
| A5. A record created and opened | the new page, focus on its `h1`; no toast | a `FormError` in the form or dialog | pending until the page has left |
| A6. A record deleted, leaving the page | a banner on the arrival page | in the dialog, which stays open | pending until the page has left |
| A7. A notice replaces the control (the resolution answer, setup) | the notice, which takes the focus | at the control | pending `Button` |
| A8. A failure with no place (an Undo, the account menu) | – | an error toast that is **not timed** | – |

- **Toasts are left only for Undo and for A8.** One recorded exception: the result of a bulk change keeps its toast, as the bar that made it leaves with the selection (open question 1).
- **Every confirmation dialog stays open on a failure**, with its error inside: a slot of `ConfirmDialog` that takes the focus.
- **Pending is never `disabled`** (§18.5). The bulk pickers and the Hide events switch follow it.
- **One API says a change shown in place:** `announceChange()`. It also ends a stale Undo toast (ADR 0025). The raw `announce()` calls of the ticket view use it.

### B. Removing and destroying

Undo replaces a confirmation only where the inverse action restores everything. Rule 2's example "no confirmation dialogs for reversible actions (offer Undo instead)" is refined to say this.

| Kind | Feedback | Opener and confirm style | Applies to |
|---|---|---|---|
| B1. The inverse restores everything | Undo, no confirmation | default | an organization member with an e-mail address; a domain; an organization's project; revoking the Administrator role |
| B2. Reversible, but something is lost that the inverse cannot restore | a confirmation that names the loss | destructive | a project member (their open tickets are unassigned, §7.4); deactivating an account; revoking an invitation; a new link; archiving a project or an organization (pending invitations are revoked, §7.4) |
| B3. Irreversible | a confirmation | destructive | a comment; an attachment; a redaction; an organization member without an e-mail address, who cannot be added back |
| B4. Irreversible, and it removes what is inside | a confirmation with the typed identifier | destructive | a project (its key); an organization (its name) |

- The confirm button names the verb and the object: "Delete comment", "Remove member", "Revoke invitation", "Deactivate account".
- The Danger zone holds the actions with consequences for everyone using the record. It is no longer described as "actions that cannot be undone" (§18.2, `DangerAction`).

### C. Where the focus goes after an action

The focus goes where the person continues, never to `<body>`.

| Event | Focus |
|---|---|
| A dialog cancelled (Cancel, Escape) | the control that opened it, always |
| A confirmation done, opener still on the page | the opener |
| A confirmation done, its row removed | the next row, else the previous one, else the list's heading (`keepFocusInList`, #779) |
| A confirmation whose outcome lives in another control | that control (`successFocus` of `ConfirmDialog`, replacing the local `focusAfter` of the sharing dialogs) |
| An inline editor saved, cancelled or closed with Escape | its Edit button |
| A control replaced by its counterpart | the counterpart, in both directions (Archive ↔ Unarchive) |
| A notice replaces the control | the notice |
| A navigation after an action | the new page's `h1` (one shared helper) |

### D. Changes that save on selection

- **The control is its own way back**, so it has no Undo and no confirmation.
- **The one exception is a change that widens who can see data:** Share with all customers keeps its confirmation.
- **This supersedes the part of ADR 0025 and §8.5** that gives Undo to type, priority, assignee and status. Undo toasts stay for B1 removals.
- **Concurrent changes are queued on every record** (ADR 0026): a second choice of a project role waits instead of being dropped.

### Implementation

Six pull requests, each with its places from the migration list. Each updates its rows of §18 and the user documentation. QA includes a screen-reader check of every focus and announcement row.

1. **#781 aligned with the map:** settings "Saved" (A3); `announceChange()` for the administration lists (A2); Undo for removing a domain, an organization's project and the Administrator role (B1).
2. **`ConfirmDialog`:**
   - an error slot, and staying open on a failure;
   - Cancel and Escape to the opener;
   - `successFocus`;
   - confirm labels of verb and object;
   - opener styles;
   - the sharing dialogs on `ConfirmDialog`.
3. **Kinds of removal:**
   - archiving confirmed, naming the loss;
   - an organization member without an e-mail address confirmed;
   - deleting an organization with its typed name;
   - the project member dialog naming the unassignment;
   - the wording of the Danger zone;
   - Rule 2.
4. **Focus:**
   - inline editors;
   - comments in the timeline (`keepFocusInList`);
   - attachments (no `finalFocus` to the heading, no permanent `tabIndex`);
   - Archive → Unarchive;
   - the `h1` after a navigation;
   - the last-row logic of the project invitations through the shared helper.
5. **Changes that save on selection:**
   - Undo removed from type, priority, assignee and status;
   - the role queued;
   - Hide events never `disabled`;
   - the ADR, §8.5 and the user documentation.
6. **The rest of A:**
   - comments said;
   - one `announceChange()` API;
   - no toast after a creation (the `h1` of the new page);
   - the arrival banner after a deletion;
   - the resolution answer and setup as a notice that takes the focus;
   - Copy inline;
   - the bulk result (question 1);
   - inline failures of the controls in the page;
   - untimed error toasts for A8;
   - one shared error helper (13 copies of `showError`).

## Changes to the system specification

| Section | Change |
|---|---|
| §2.2 | The Undo example: Undo replaces a confirmation only where the inverse restores everything; a change that loses what its inverse cannot restore is confirmed, naming the loss |
| §7.4 | Removing a project member and archiving name their losses in the confirmation; an organization member without an e-mail address is removed after a confirmation; an organization is deleted after its typed name |
| §8.5 | Fields that save on selection: no Undo; Share with all customers stays confirmed |
| §18.2 | New rows: the map of user situations (A1–A8, B1–B4, the focus table); the Danger zone wording |
| §18.5 | The feedback, focus and pending rules replaced by references to the map |
| ADRs | A new ADR for B (kinds of removal); a new ADR for D, superseding the Undo part of ADR 0025; ADR 0027 amended (only Undo and A8 keep toasts) |

## Open questions

The research found no source that settles these; each answer rests on own reasoning. The maintainer accepted all six proposed answers (2026-12-16, question dialog).

1. **The bulk change result.** Decision Q3 of #719 kept a toast, because the bar leaves with the selection. Under A the result does not show, but the control that made it leaves. — **Answer (maintainer, accepted):** the toast stays as a recorded exception: the place is gone, and that is a property of the place. Its count and its note on the requester's confirmation are said once.
2. **The pending state of a choice that saves on selection:** a spinner on the trigger only after about 1 s (NN/g's 1-second limit). — **Answer (maintainer, accepted):** yes.
3. **Focus after an inline add** (domain, organization member). Heydon: stay in the form; Primer: the new item. — **Answer (maintainer, accepted):** stay in the form, because adding several in a row is the common task. The new row is said with `announceChange()`.
4. **The wording after Undo:** "… restored" (e.g. "Domain acme.com restored"). — **Answer (maintainer, accepted):** yes, one catalogue pattern.
5. **Errors in the one polite live region**, rather than a polite and an assertive region (Soueidan). — **Answer (maintainer, accepted):** polite only; an error in a form or dialog takes the focus, which is announced anyway.
6. **Unarchive** in the banner for both records. Today the organization has it in its banner, the project in the Danger zone. — **Answer (maintainer, accepted):** in the banner for both, as the place where the read-only state shows.

## Acceptance criteria

- [ ] Every situation of the 70 actions of #783 behaves as its row of the map says, or as an exception recorded next to it.
- [ ] No success toast except Undo and the exceptions recorded in §18.
- [ ] Every confirmation stays open on a failure, with the error inside taking the focus.
- [ ] No action leaves the focus on `<body>`. This is checked by component and E2E tests, and by a screen reader in QA.
- [ ] No pending control is `disabled`.
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tours updated where relevant (Rules 3, 4).

## Changelog

- 2026-12-16 – Created as a draft from the decisions of round 1 on #783 (A, B, C and D-B accepted by the maintainer); six open questions resting on own reasoning.
- 2026-12-16 – The maintainer accepted the proposed answers to all six questions: the bulk toast as a recorded exception, the focus staying in an inline add form, Unarchive in the banner of both records, the spinner after about 1 s, "… restored" after Undo, and one polite live region for errors.

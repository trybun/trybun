# 0030 – Feedback and focus after an action follow what the person can see

- Status: accepted
- Date: 2026-12-16
- Deciders: the maintainer (`@dtk7c2`), who chose rules A and C on 2026-12-16 ([decisions on #783](https://github.com/trybun/trybun/issues/783#issuecomment-7769828871)) and accepted the answers to the open questions of the [change specification](../../.ai/specs/2026-12-16-user-situation-map-round-1.md) (the bulk toast as an exception, the focus staying in an inline add form, "… restored", one polite live region; on the same day questions 7–12: `aria-disabled` next to a pending action, the stale Undo ended in one place scoped by `meta`, no toast timed, the focus on the arrival banner, the Kanban drop announced with its reason, the extra regions through `announce()`; and questions 13–17: one toast at a time, a status said for the person's own action, upload failures in rows, `Alert` without a live role, a drag library that says nothing of its own)
- Specification: [§8.2](../spec/08-team-views.md#82-kanban-board), [§13.3](../spec/13-non-functional.md#133-attachments), [§14.2](../spec/14-architecture.md#142-technology-stack), [§8.6](../spec/08-team-views.md#86-team-ticket-view), [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #783 (questions A and C), #719, #775
- Supersedes in part:
  - [ADR 0027](0027-success-messages-only-where-the-outcome-is-not-visible.md) – the toasts it keeps for "an outcome that is not visible in place (… a deletion that leaves the page)", for "information (a requested confirmation)" and for "errors", and its steps 4b2b to 4c of #719, which the migration task replaces. Its rule – no visible message where the outcome is visible in place – stands;
  - [ADR 0025](0025-undo-toast-stays-until-acted-on.md) – "Toasts without an action keep closing after 5 s".

## Context and problem statement

ADR 0027 decided when a success message is shown, but not:

- where a failure is shown;
- what a confirmation does when its change fails;
- what follows a navigation, an inline editor or a notice;
- where the focus goes in these cases.

The audit #783 found:

- errors as toasts that close after 5 s, as `FormError`, or not at all;
- confirmations that close on a failure in some places and stay open in others;
- the focus falling to `<body>` after the description and comment editors, a deleted comment, Archive, and every navigation after an action.

## Decision drivers

- **Primer, Notification messaging:** no extra message when "the success of the action [is] evident on the page", but "state must be conveyed to screen reader users". A message near the Save button when the page stays, and a banner after a redirect.
- **Primer Delete and Create:** "Always announce the result to screen readers through a live region." After a deletion that fails, "keep the dialog open and show a Banner … inside it".
- **Primer Edit:** "Show the updated content as the confirmation"; do not "rely on the editor closing as the only signal".
- **GitLab, Saving and feedback:** confirm "in the least disruptive way"; a toast "must not carry actions".
- **Carbon:** toasts suit "system-generated messages that do not correspond to a specific section of the UI". A modal stays open when its data could not be submitted.
- **NN/g:** "Display the error message close to the error's source". A toast that fades after 5 s made a user miss an error (Flaherty, 2024).
- **WCAG 2.2.1** and the drivers of ADR 0025: a timer that a screen reader's browse mode cannot pause.
- **WAI-ARIA APG, Dialog:** when a dialog closes, the focus returns to the element that opened it, unless that element is gone or the work flow continues elsewhere.
- **Primer, Focus management:** "focus is never lost".
- **GOV.UK, Notification banner:** after an action on the next page, "focus shifts to the notification banner on page load".
- **Counter-position:** Shopify, SAP Fiori, Fluent 2, Atlassian and Spectrum use toasts by default.

## Considered options

1. **By what the person can see.** Success by place; failure at the place of the action; a toast only for Undo, for a failure without a place, and for the bulk result.
2. **Toasts for every outcome and failure**, the state before #719, already rejected by ADR 0027.
3. **ADR 0027 as it is, case by case.** Failures and confirmations stay decided per place; this is the source of the splits the audit found.

## Decision outcome

Option 1, chosen by the maintainer. The map of user situations in the [change specification](../../.ai/specs/2026-12-16-user-situation-map-round-1.md) (A1–A9 and the focus table) is the decision in full. In short:

- **Success:**
  - a result on the focused control → nothing;
  - a result in place, away from the focus → said with `announceChange()`;
  - a result that does not show, with the page staying → an inline message at the control, said once;
  - an inline editor saved → the updated content, said with `announceChange()`;
  - a record created → its page, with the focus on the `h1`;
  - a record deleted → a banner on the arrival page that takes the focus;
  - a notice that replaces the control → the notice, which takes the focus;
  - a card dropped on `done` that waits for the requester's confirmation → its Waiting for requester column, and `announceChange()` says the move and its reason in the words of the explanation under Status; the drag library says nothing of its own.
- **Failure:** at the place of the action. A form shows a `FormError`. Every dialog, confirmations included, stays open with the error inside, and the error takes the focus. A control in the page shows an inline error, said with `announce()`.
- **Toasts** remain only for:
  - Undo (ADR 0025);
  - a failure with no place on the page;
  - the result of a bulk change, whose bar leaves with the selection (a recorded exception for that property).

  No toast is timed, and one shows at a time: each stays until it is closed or the next toast of any kind replaces it, a rule kept in one place, the toaster.
- **Pending** is never shown by `disabled`. A control that another pending action makes unavailable takes no press but keeps the focus (`aria-disabled` through Base UI's `focusableWhenDisabled`, which ignores Enter and Space, as Show more does while its list is read again, ADR 0023).
- **One live region:** the polite `Announcer`, errors included. An error in a form or a dialog takes the focus, which is announced anyway. A status shown in a place (an upload, a selection count, a search count) is said through `announce()` with its visible text when the person's own action in that place caused it – with the keyboard, the pointer, a drop or a paste – including its later results, and never when someone or something else changed it (Primer `announceFromElement`; Uppy and WordPress for later results of an upload). The toast viewport and Next.js's route announcer are library regions and stay.
- **Ending a stale Undo:** a later change ends the Undo of an earlier one, as the next toast does (ADR 0025). Every successful mutation that a person's change makes (marked by `meta`) ends it, in the `onSuccess` of the query client's `MutationCache`, before its own feedback: the Undo of every change that started before it – also of one still running when it started –, never the Undo of a change that started after it; a write in the background does not.
- **Focus:** where the person continues, never `<body>`. The table of the specification names each event: a dialog cancelled → its opener; a row removed → the next row (`keepFocusInList`); an inline editor closed → its Edit button; a control replaced → its counterpart; a navigation → the new page's `h1`.

### Consequences

- The remaining toasts all mean something the page cannot show, and none disappears while it is read.
- Every action has a defined place for its failure. A confirmation component carries an error slot.
- QA of each step includes a screen-reader check of its focus and announcement rows.
- The migration is listed in the specification and in task S1-22 of the implementation plan.

## Pros and cons of the other options

- **2: toasts for everything.**
  - Good, because it is uniform.
  - Bad, because the toast is far from the place, duplicates what the page shows, and closes before it is read (NN/g, Primer).
- **3: case by case.**
  - Good, because it needs no migration.
  - Bad, because the same situation behaves differently in different places (Rule 12).

## Amendment 1 – dialogs that send a change (S1-22 PR 2)

- Status: accepted
- Date: 2026-12-17
- Deciders: the maintainer, who accepted questions 21–28 of the [specification of the map](../../.ai/specs/2026-12-16-user-situation-map-round-1.md) on 2026-12-17, on the research of its [note, §13–§14](../../.ai/specs/research/2026-12-16-user-situation-map-round-1.md), and accepted this amendment after the QA of #785 on 2026-12-17

**Decision.**

- A confirmation is an `alertdialog` with the focus first on Cancel, no closing by an outside press and no close button in its corner (APG Alert Dialog, Fluent 2, Spectrum, Material; Primer, Carbon, Atlassian and Polaris keep the corner button).
- **No dialog can be closed while its change is sent.** Cancel and the close button take no press but keep the focus, and Escape and an outside press are ignored. A refusal therefore always has the dialog to show it in.
  - The libraries differ here: Primer, Ant Design, MUI Toolpad and Spectrum keep Cancel working, Carbon disables it.
  - A Cancel would mislead, as it cannot stop a request already sent.
- **A refusal no retry can overcome** offers only Close: the thing is gone, already decided or archived meanwhile. The page is read again when the dialog closes, not while it shows the refusal.
- **A change is sent at once, also offline.** A request that never reached Trybun is a refusal with the message of a failed connection.
  - TanStack Query's default would pause the change until the network returns, and nothing on the page could stop it then.
  - SWR, RTK Query and Apollo fail at once by default.

## Amendment 2 – one message once the focus has settled (#809)

- Status: accepted
- Date: 2026-12-22
- Deciders: the maintainer, who tested eleven variants with a screen reader and accepted the rule on 2026-12-22 ([the tests and the proposal](https://github.com/trybun/trybun/issues/809#issuecomment-7956397786))

**Problem.** `announce()` wrote each message at once. A message written just before the focus moved was not heard, and a second message dropped the first, also 150 ms later. The focus moves after most changes. With #801 the end of a file's check goes through `announce()` too, and it can come while the comment of the file is sent.

**Decision.**

- `announce()` writes once 150 ms have passed without another message and without a move of the focus, and no popup of Base UI is closing (`data-ending-style`): a dialog gives the focus back only after its animation, at about 155 ms in Chromium (review of #810). The messages of that time are joined into one, in their order, and a text announced twice is said once, where it came last.
- `announce()` returns a function that withdraws a message still waiting. A message whose state ends first is withdrawn: that of a pending action, so only its outcome is said; the empty text of a list that has changed again; an error that was cleared; the warning of a choice left again. The outcome of a change is never withdrawn.
- The rule is in `announce()` alone. No caller waits by itself.

**Basis.** Fluent UI joins the messages of one moment; Angular CDK waits 100 ms before it writes; MDN advises joining messages for `ariaNotify()`. WebKit bug 222190 and WordPress/gutenberg#80036 describe the loss during a focus change. Joining and waiting for the focus together is our own rule, from the test: only one joined message after the focus move was heard whole.

**Rejected.**

- A gap between the messages (Primer, 150 ms): the first was still lost.
- A log that keeps every message (React Aria, CKEditor): it leaves the order and the loss to the queue of the screen reader, which WAI-ARIA does not specify; it was tested only with the focus moving after it.
- An assertive message: it interrupts and may clear others, against the one polite region above.
- A delay in single places: the same situation occurs wherever a change moves the focus.

**Limits.** One screen reader was tested. A message that comes later than 150 ms, while the earlier one is still being read, may still cut it off. Regions of their own do not follow the rule: the toast viewport and Next.js's route announcer, the statuses left to round 2 of the map (`LoadMore`, `StatusText`), and the states of `AttachmentList` until #801.

# 0023 – Show more keeps its label and its alert while it reads a page

- Status: accepted
- Date: 2026-12-14
- Deciders: the maintainer (`@dtk7c2`), who chose the options on 2026-12-14 ([decisions of step 4 of #719](https://github.com/trybun/trybun/issues/719#issuecomment-7697517766), on the [inventory and research](https://github.com/trybun/trybun/issues/719#issuecomment-7697517372)), and accepted this record after the QA of #753 on 2026-12-14
- Specification: [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application) ("The end of a paged list")
- Issues: #719 (step 4a1)
- Builds on: [ADR 0018](0018-dimming-of-buttons-that-take-no-press.md), [ADR 0019](0019-feedback-of-try-again.md)

## Context and problem statement

**Show more** (`LoadMore` of `@trybun/ui`, through `QueryLoadMore`) was the last button whose label
changed while its action ran: it said "Loading…" while it read the next page, an exception that
§18.2 named until step 4 of #719. Every other pending button keeps its label and shows a spinner
(`Button` with `pending`, Primer's loading Button, §18.5).

Above it, the alert of a failed later page was taken away while the page was read again, so that
a second failure would be announced as a new alert. **Try again** (`QueryErrorRetry`) does the
opposite since ADR 0019: its alert stays, and a repeated failure is said again through
`announce()`. Two patterns for one situation, which ADR 0019 left to this step (Rule 12).

A pending `Button` says its `pendingMessage` through the announcer of the page. **Show more**
already has its own polite status, which says "Loading…" during the read and what came after it;
the two live regions would speak at once.

## Decision drivers

- §18.5 "A pending action": the label stays, a spinner, `aria-disabled`, the focus kept, 80 %
  (ADR 0018). The changed name of a focused button is not announced reliably (Primer, Base UI).
- WCAG 2.2: 4.1.3 (Status Messages) – one message for one change, never two live regions at once.
- Rule 6 and Rule 12: one pending button and one way to say a failure again.
- TanStack Query, "Infinite Queries": a read of the list in the background is not a read of the
  button; a click then would cancel it.

## Considered options

**The message of the pending button.**

1. `pendingMessage: string | null` – `null` says that the place announces the action itself; every
   other caller still has to give a message.
2. `pendingMessage` optional – the simplest, but a pending button could be silent by mistake.
3. `LoadMore` draws its own spinner – no change to `Button`, but a copy of its pending state
   (Rule 6).

**When the spinner shows.**

1. While the button's own page is read, and until its press is decided (a read that another read
   of the list cancelled is decided when that read has ended).
2. Also while the list is read again in the background.

## Decision outcome

Option 1 for both, chosen by the maintainer:

- **Show more** is a pending `Button` with `pendingMessage={null}` while its page is read – a wait
  for the network included – and until its press is decided: the label stays ("Show more", or its
  noun), a spinner stands before it and turns only without reduced motion, it is `aria-disabled`,
  keeps the focus and takes no press. The announcer of the page says nothing; the polite status of
  `LoadMore` says "Loading…", or that loading resumes with the connection, as before.
- A read of the list in the background only makes the button take no press and dims it
  (`isBusy`), without the spinner: no read of the button is under way.
- The alert of a later page stays while the page is read again. A read that fails again with the
  same text leaves the alert as it was, which assistive technologies do not announce again, so its
  text – heading and paragraphs as sentences – is said through `announce()`; an alert whose text
  changed announces itself. The rule is one module of `features/app-shell` (`alertText`,
  `sayAgainIfUnchanged`), shared with `QueryErrorRetry`.
- A press has failed again when its read has ended – the promise of the press, which also waits for
  the network and for the render of its outcome – with another error than the one shown at the
  press. A read that another read of the list cancelled ends with the same error, which TanStack
  Query puts back, and says nothing; a read so fast that no render showed it under way is said all
  the same (#677); a read in the background is never said again (review of #753).
- `LoadMore` no longer reports the read of a press (`onReadingChange`): no place needs it.
- The §18.2 exception for **Show more** is gone: no pending button changes its label.

### Consequences

- Every pending button of the application looks and behaves the same; `Button` keeps a required
  message, with `null` as the explicit choice of a place that speaks for itself.
- The alert above **Show more** no longer disappears and reappears at each retry; a sighted person
  sees the error and the spinner together, as with **Try again**.
- Tests find **Show more** by its label in every state and check `data-pending` for the read.
- Whether a screen reader says the repeated text depends on the announcer; it is checked by hand in
  the QA of the step, as for ADR 0019.

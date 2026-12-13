# 0020 – A list whose read again fails keeps its records and says it may be out of date

- Status: accepted
- Date: 2026-12-13
- Deciders: the maintainer (`@dtk7c2`), who chose the option on 2026-12-13 ([decisions of step 3b of #719](https://github.com/trybun/trybun/issues/719#issuecomment-7672047508), on the [inventory and research](https://github.com/trybun/trybun/issues/719#issuecomment-7671882927)), and accepted this record after the QA of #747 on 2026-12-13
- Specification: [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application) ("Errors", "The end of a paged list")
- Issues: #620, #719 (step 3b)
- Builds on: [ADR 0019](0019-feedback-of-try-again.md)

## Context and problem statement

TanStack Query reads a list again in the background – when the person comes back to the tab,
after a change elsewhere – and keeps the records it has when that read fails (`isRefetchError`;
`data` is "the last successfully resolved data"). Until now a list read page by page showed that
error as the alert above **Show more**, which reads a later page, not the loaded ones again. A
list without **Show more** – read to its end, or showing its first page only, as the tickets of
the person on the home of a project (`MyTicketsList` with `limit`) – showed the alert with no way
on at all (#620), and the alert interrupted the person for a read they had not started.

How should a list say that a read again of its records has failed?

## Decision drivers

- WCAG 2.2: 4.1.3 (Status Messages), 2.2.4 (Interruptions), 2.4.3 (Focus Order).
- WAI-ARIA APG, alert: frequent interruptions inhibit usability.
- ADR 0019: one **Try again** with its pending button, its repeated announcement and its focus
  move; Rule 12: one pattern for every list.

## Considered options

1. **Keep the records; a persistent line above them – "The list could not be refreshed. It may
   be out of date." – with Try again, said politely once.** Design systems place the message of
   a failure in context and keep it until it is resolved, with a way on (Carbon notifications,
   Primer degraded experiences: "Don't try to conceal or downplay that something is wrong");
   data libraries keep the data and show both (SWR, Apollo `errorPolicy: 'all'`).
2. **The alert as before, with Try again.** It has a way on, but is announced at once with every
   failed read in the background, on every return to the tab.
3. **Nothing; the next read in the background tries again.** TkDodo (TanStack Query) allows a
   background failure to be "silently ignored"; the data may then be out of date without a sign.
4. **A toast.** TkDodo and SWR show one from a global `onError`; NN/g, Atlassian, Polaris and
   Adrian Roselli advise against toasts for errors, which go before they are read and have no
   place for a way on.

## Decision outcome

Option 1, chosen by the maintainer:

- `InfiniteListState` shows, while `isRefetchError`, `QueryErrorRetry` with `isStale` above the
  records: the line (with the wait of `Retry-After` for a refusal) and **Try again**
  (`refetch()`); the records stay. The alert above **Show more** is for a later page only
  (`isFetchNextPageError`). TanStack Query tells the two apart by the read under way
  (`fetchMeta`), so the kind of the last failure is taken only while no read runs and kept during
  one: a return to the tab after a failed **Show more** keeps its alert until that read has
  ended (review of #747).
- The invitations of an account, read once for a page of accounts, show the same line above the
  invitations still shown, in place of the alert below them.
- The line is no alert and no live region: the announcer of the page says it once, when it
  appears. A read in the background that fails again says nothing, and makes the button no
  pending one – only a press does, which may restart that read; a press that fails again is said
  again (ADR 0019), also with another text, which no live region would say.
- A **Try again** that succeeds takes the line away and moves the focus from the button to the
  first record, else to the empty state (ADR 0019).
- A section hidden while its list is empty shows its heading for such a failure too, with the
  line and its empty text (`useSectionShown`), so an empty list that may no longer be empty says
  so. Once shown, such a section stays, also after its last item was deleted, with its empty text
  and the focus on its heading.
- The redaction of a comment needs every earlier version, so **Redact** stays unavailable while
  the versions could not be refreshed; the line says why, and **Try again** reads them again.

### Consequences

- Every list read page by page has a way on after any failed read, also without **Show more**.
- A failed read in the background no longer interrupts; the person learns of it once.
- The tests seed a failed later page with its direction (`seedFailedLaterPage`) and a failed read
  again without it (`seedFailedRefetch`), as the two are shown in different places.
- Whether a screen reader says the line once when it appears is checked by hand with NVDA or
  VoiceOver in the QA of the step.

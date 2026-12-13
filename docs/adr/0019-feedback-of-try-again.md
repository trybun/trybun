# 0019 – Try again keeps its alert, shows it is under way and moves the focus when it succeeds

- Status: accepted
- Date: 2026-12-12
- Deciders: the maintainer (`@dtk7c2`), who chose the options on 2026-12-12 ([decisions of step 3a of #719](https://github.com/trybun/trybun/issues/719#issuecomment-7660945091), on the [research](https://github.com/trybun/trybun/issues/719#issuecomment-7660839502)), and accepted this record after the QA of #746 on 2026-12-13
- Specification: [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application) ("Errors", "The states of a paged list")
- Issues: #608, #719 (step 3a)

## Context and problem statement

**Try again** (`QueryErrorRetry`) reads a failed query again where a reload of the page would drop
what the place holds: the options of a picker, a dialog, a selection. Until now the pattern said
"the alert is gone while it reads again, so a second failure is announced again". In practice:

- The alert went, and the button stayed as it was – no sign that the press worked, on a slow
  network nothing at all (#608).
- Every further press called `refetch()` again, which cancels the read under way and starts it
  anew (`cancelRefetch: true` by default).
- TanStack Query clears the error of a query without data as soon as it is read again: `status`
  goes back to `'pending'` (`fetchState` of `query-core` 5.108). A place that rendered its error
  while `isError` lost the alert *and* the button at the press, the focus with them.
- A read that succeeded removed the button that had the focus: the focus dropped to the document,
  or in a dialog to its popup.
- The first page of a paged list showed its error without any way on except **Reload page** for
  a refusal, which drops the filters and the search around the list.

How should **Try again** show that it works, say a second failure, and leave the focus when it
succeeds?

## Decision drivers

- WCAG 2.2: 4.1.3 (Status Messages), 2.4.3 (Focus Order), 3.2.2 (On Input).
- §18.5 "A pending action": the label stays, the button keeps the focus and takes no press.
- Rule 12: one pattern for every place that reads a failed query again, the first page of a
  list included.

## Considered options

**A second failure.** The alert that stays has the same text, which screen readers do not announce
again (MDN, alert role; w3c/aria#671 closed without a normative answer in 2026).

1. Say the text of the alert again through the announcer of the page (`announce()`, which repeats
   an identical message with a no-break space, as `speak()` of WordPress and Primer's
   `live-region-element`).
2. The same, and change the visible text ("Still couldn't load…", NHS App). It needs a second text
   for every error, and repeats itself at the third failure.
3. Insert the alert anew. The sources disagree (MDN against APG and TetraLogical).

**A success.**

1. Every place names what takes the focus: the first record of a list (as after **Show more**),
   the list, or its empty state; the input of a picker; the field a dialog has read (Primer
   Loading, GitLab Pajamas).
2. Always a heading or container with `tabindex="-1"` (Heydon Pickering, Adrian Roselli): the same
   everywhere, but a picker and a dialog need one step more to the field.

**The first page of a list.** **Try again** (`QueryErrorRetry`), or **Reload page** as before.

## Decision outcome

Option 1 for both, and **Try again** for the first page of a list, chosen by the maintainer:

- `QueryErrorRetry` keeps its alert while the query is read again; its button is a pending
  `Button` ("Trying again…", or that loading resumes with the connection while the browser is
  offline), so a second press never restarts the read.
- `useQueryRetry` of `features/app-shell` keeps the last error of the query of one key while that
  query is read again, against the clearing of TanStack Query; it goes in the render that brings
  the data or the next error. A new search or filter shows its own state.
- A read that fails again says the text of the alert through `announce()`.
- A read that succeeds moves the focus from the button, when it had it, to what the place names
  (`successFocus`). A press counts until its read has ended, also a read so fast that no render
  showed it under way (as `LoadMore`, #677). A place that goes without a read – a dialog that
  closes – moves no focus.
- `InfiniteListState` of `features/app-shell` gives every list read page by page its loading,
  its first-page error with **Try again**, its empty state and its end with `QueryLoadMore`;
  what stands around the list – a heading, its actions, its filters – stays.
- The alert of a later page above **Show more** (`QueryLoadMore`) keeps its behaviour until step 4
  of #719 changes its button; that step is the task that ends the two behaviours (Rule 12). Six
  lists move to `InfiniteListState` in step 3b, with #620 and #626, which decide how they look while
  they load: the attachments of a ticket and the pending invitations of a project, which hide while
  empty or loading; the timeline of a ticket and the revisions and redaction dialogs of a comment,
  blank while they load; the organizations of a project, two queries in one list (#626). Until
  then their first page offers **Reload page**, or only its alert.

### Consequences

- Every **Try again** says that it works and keeps the focus; a repeated press does nothing.
- The first page of a list never offers **Reload page** any more, once step 3b has moved the six
  lists above.
- A place that shows `QueryErrorRetry` renders it from `useQueryRetry`, not from `isError`, and
  names `successFocus`.
- Whether a screen reader says the repeated text depends on the announcer; it is checked by hand
  with NVDA or VoiceOver in the QA of the step.

# 0026 – The changes of a ticket are queued, and no field waits

- Status: accepted
- Superseded in part, once accepted, by the ADRs proposed with the [situation map, round 1](../../.ai/specs/2026-12-16-user-situation-map-round-1.md): the parts on Undo and the error toast of a change by [0029](0029-save-on-selection-without-undo.md), which keeps the queue and widens it to every record
- Date: 2026-12-15
- Deciders: the maintainer (`@dtk7c2`), who chose option 1 and its plan on 2026-12-15 ([decisions on #775](https://github.com/trybun/trybun/issues/775), on the research posted there), and accepted this record after the QA of #777 on 2026-12-15
- Specification: [§17.2](../spec/17-conventions.md), [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #775 (case 1), #719 (step 4b2, which depends on it)

## Context and problem statement

Every change of a ticket sends `If-Match` with the version the person has seen (§17.2). So that a second change made before the first returns would not be refused with `412` against the person's own change, every field of the ticket view was `disabled` while any change of the ticket was pending (`useIsTicketChanging`).

A focused element that becomes `disabled` loses the focus to the viewport (HTML Standard, "focus fixup"). This was measured on 2026-12-15:
- after a choice in a picker, the focus returned to the trigger;
- 9–15 ms later the trigger was disabled, and the focus fell to `<body>`.

It happened on desktop (Chromium), phone, and tablet (WebKit). A keyboard or screen-reader user lost their place after every change, and the success toast was their only feedback. Step 4b2 of #719 removes that toast where the change is visible in place, so it needs the focus to stay on the field.

How do the changes of a ticket keep their versions in order without taking the focus away?

## Decision drivers

- WCAG 2.4.3 and the practice of keeping the focus on the control that was used.
- The established pattern for busy controls:
  - React Aria `isPending` ("Pending buttons remain focusable, but are otherwise disabled"), Atlassian, Primer and Polaris keep the control focusable.
  - GOV.UK and Adrian Roselli never disable it; they ignore or queue the input.
- Established issue trackers do not lock the panel while a property saves:
  - Plane updates optimistically and sends its changes in parallel;
  - Linear keeps a client-side transaction queue with rollback.
- §17.2: a change of someone else is still a conflict (`412`).
- Base UI 1.9: `Select` and `Combobox` triggers have no `focusableWhenDisabled` (mui/base-ui#5139, open). The Button's `focusableWhenDisabled` has an open key-handling bug (mui/base-ui#6353, #776).

## Considered options

1. **Queue the changes of a ticket; no field waits.**
2. **`readOnly` while a change is pending** (the trigger keeps the focus; `aria-readonly`).
3. **Keep `disabled` and give the focus back after the save.**

## Decision outcome

Option 1, as `useTicketChange` of `features/tickets/mutations.ts` implements it:

- **One queue per ticket.** The changes of one ticket run one after another (TanStack Query `scope` `tickets.change.<id>`). Every field stays enabled, and the chosen value shows at once:
  - status, type, priority and the visibilities from the `variables` of their own mutation. There is one mutation per field (one action per mutation, §18.5), so a change of another field never hides it;
  - the assignee with the name of the chosen person.

  So the focus returns to the trigger, and the trigger already names the new value.
- **Undo returns to the value shown when the choice was made**, a pending choice included. It never returns to an older value of the cache, which would undo two changes at once (review of #777). The same value decides whether a status change has Undo.
- **A queued change waits for the whole previous change.** That includes reading the lists and the timeline again after it (`onSuccess`), so a quick series of changes is sent a little later, one after another.
- **The version a change sends.** It is the version the person saw when they made the change, carried forward only through their own changes that ended before it (`ticket-change-chain.ts`: sent → returned). A change of someone else in between is not part of the chain, so the server still refuses it with `412`.
- **A refused change drops the changes queued behind it** (`DroppedTicketChange`), as React's `useActionState` drops its queue on an error. The refused change shows its message and the ticket is read again. The dropped ones say nothing, and a dropped form save keeps the typed text for another try.
- **One outcome per call.** Each call has its own outcome (`mutateAsync`), because TanStack Query calls the callbacks of `mutate()` only for the last call of an observer. An Undo toast or an error of an earlier change is therefore never lost. `useShowTicketChangeError` shows the error toast of a change.
- **`useIsTicketChanging` is removed.** **Save** of the title and the description no longer waits for another change either.

### Consequences

- The focus stays on the field that was used. A screen reader reads the trigger with its new value.
- Several quick changes are sent in order, each with the right version. Before, the person had to wait for each one.
- A change made after a refused one is not sent. The person sees the refusal and the server's state, and can choose again.

## Pros and cons of the other options

- **2: `readOnly`.**
  - Good, because the focus stays.
  - Bad, because no desktop screen reader announces read-only on a combobox (Roselli, 2022 and 2024), so a "Saving…" message would be needed.
  - Bad, because ARIA defines read-only as a lasting state.
  - Bad, because the sheet's button would need `focusableWhenDisabled`, with mui/base-ui#6353.
- **3: give the focus back after the save.**
  - Bad, because the focus still passes through `<body>`, where a screen reader may announce the page.
  - Bad, because a second change still has to wait.

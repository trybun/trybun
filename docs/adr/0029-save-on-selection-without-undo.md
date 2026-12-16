# 0029 – A choice that saves on selection is its own way back, and every record queues its changes

- Status: proposed
- Date: 2026-12-16
- Deciders: the maintainer (`@dtk7c2`), who chose D-B on 2026-12-16 ([decisions on #783](https://github.com/trybun/trybun/issues/783#issuecomment-7769828871)), accepted the spinner after about 1 s, and kept the warning before demoting the last Project manager as a recorded exception (decisions in the session, recorded in the [change specification](../../.ai/specs/2026-12-16-user-situation-map-round-1.md))
- Specification: [§7.4](../spec/07-users-organizations-permissions.md#74-accounts-and-authentication), [§8.6](../spec/08-team-views.md#86-team-ticket-view), [§18.5](../spec/18-code-patterns.md#185-web-application), [§18.9](../spec/18-code-patterns.md#189-enforcement-and-changes)
- Issues: #783 (question D), #775, #719
- Supersedes in part:
  - [ADR 0025](0025-undo-toast-stays-until-acted-on.md) – the Undo of a ticket's type, priority, assignee and status;
  - [ADR 0026](0026-ticket-changes-are-queued-not-held.md) – "Undo returns to the value shown when the choice was made", "the same value decides whether a status change has Undo", and the error toast of a change (`useShowTicketChangeError`). Its queue stands and is widened from the ticket to every record.

## Context and problem statement

The controls that save on selection behaved in two ways (#783):

- a ticket's type, priority, assignee and status offered Undo in a toast, with six written exceptions in §8.6;
- the ticket's visibility, the portal's visibility, a project member's role and the Hide events switch had none.

The role also dropped a second choice made while the first was saved, and Hide events was `disabled` while pending, so the focus fell to `<body>`. A failed choice showed an error toast that closed after 5 s.

Does a choice that saves on selection offer Undo, and how does it behave while it saves and when it fails?

## Decision drivers

- **Primer Saving:** automatic saving for "imperative controls" – toggle switches, segmented controls, single-select dropdowns: "the station starts playing as soon as you select it". Undo is named only for "risky changes".
- **Primer Edit:** "Save on selection only for imperative controls, where choosing is itself the action."
- **NN/g, Toggle-Switch Guidelines:** "Toggle switches should take immediate effect".
- **GitLab Instant feedback:** an assignee change shows at once, with a spinner for the background save, and no Undo.
- **Plane:** a property change is silent on success and has no Undo.
- **For Undo of a choice:** Material 3 ("To allow users to amend choices, display an 'Undo' action") and Linear (undo as a command, Cmd+Z, not a toast).
- **Rule 12:** six exceptions for one pattern mean the pattern itself is changed.
- **NN/g, Response times:** about 1 s is the limit for an uninterrupted flow of thought; under it, no special feedback is needed.
- **GitLab:** "Auto-saving shouldn't be applied to data that might have … privacy impacts, example: … changing the confidentiality of an issue."

## Considered options

1. **D-B: the control is its own way back.** No Undo and no confirmation for a choice that saves on selection.
2. **D-A: Undo for every such choice.** It needs the six exceptions of §8.6 again, and it adds an Undo toast after every choice where ADR 0027 removed the success toast.
3. **D-C: Undo only where a choice has effects the field does not show.** The criterion differs per field, which is the split the audit found.

## Decision outcome

Option 1, chosen by the maintainer:

- **No Undo and no confirmation.** Choosing the previous value in the same control is the way back. This covers a ticket's type, priority, assignee, status and visibility, the portal's visibility, a project member's role, Hide events and the language in the account menu.
- **Two recorded exceptions keep a confirmation, each for a property of the place:**
  - **Share with all customers** widens who can see data;
  - **demoting the last Project manager** removes the project's last manager (§7.4 asks for a warning). Its confirmation is not destructive (default style), is pending on its own, and keeps its error inside.

  A choice that opens a dialog of its own – the status `rejected` asks for the reason and `duplicate` for the original ticket – is a dialog, not a choice that saves on selection. Approving a sharing request widens who sees the ticket, so it stays confirmed for the same property as Share with all customers.
- **Pending.** The chosen value shows at once. The control is never `disabled`, and a spinner appears on its trigger only after about 1 s.
- **Queue.** Every record whose controls save on selection queues its changes, as ADR 0026 does for a ticket: one mutation `scope` per record, each change with the version the person saw, carried forward through their own changes. A second choice of a role waits for the first instead of being dropped.
- **Failure.** The control shows the saved value again, with an inline error under it, linked to the control and said once with `announce()`. The error clears at the next change of the control. There is no error toast.
- **Success.** The trigger keeps the focus and names the new value; nothing else is shown or said (ADR 0027). An outcome that differs from the choice is explained at the control: a `done` that waits for the requester's confirmation says so under Status.
- **Undo toasts stay** for the B1 removals of [ADR 0028](0028-kinds-of-removal.md).

### Consequences

- §8.6 loses "Immediate saving with undo" and its six exceptions. The reference implementation "a change saved on selection with Undo" (§18.9) becomes one without Undo.
- A person who chose a wrong value chooses again. A keyboard Undo of one's last change, as in Linear, would be a command of the command palette (§8.4); it is not proposed until that palette exists.
- The role and Hide events follow the same pending, queue and failure rules as the ticket fields. The language of the account menu follows them except for its failure, which is an untimed error toast (A8 of ADR 0030): the menu closes on selection and the page is drawn again, so no control is left to hold an inline error.
- The migration is listed in the specification and in task S1-22 of the implementation plan.

## Pros and cons of the other options

- **D-A: Undo for every choice.**
  - Good, because Rule 2's example reads that way, and Material 3 and Linear offer it.
  - Bad, because it needs per-field exceptions again, and its toast returns where the outcome is already visible.
- **D-C: Undo where effects are hidden.**
  - Good, because it targets the risky choices.
  - Bad, because an e-mail already sent is not undone by Undo, and the criterion differs per field.

# 0025 – The Undo toast stays until the person acts on it

- Status: accepted
- Superseded in part, once accepted, by the ADRs proposed with the [situation map, round 1](../../.ai/specs/2026-12-16-user-situation-map-round-1.md): the Undo of archiving and of removing an organization member by [0028](0028-kinds-of-removal.md); the Undo of a ticket's type, priority, assignee and status by [0029](0029-save-on-selection-without-undo.md); "Toasts without an action keep closing after 5 s" by [0030](0030-feedback-and-focus-after-an-action.md)
- Date: 2026-12-14
- Deciders: the maintainer (`@dtk7c2`), who chose the options on 2026-12-14 ([decisions of step 4b of #719](https://github.com/trybun/trybun/issues/719#issuecomment-7714229232), on the [inventory](https://github.com/trybun/trybun/issues/719#issuecomment-7697517372) and the research summed up in that comment; every new toast closes the Undo toast, [decision 7715199761](https://github.com/trybun/trybun/issues/719#issuecomment-7715199761)), and accepted this record after the QA of #769 on 2026-12-14
- Specification: [§8.6](../spec/08-team-views.md), [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #719 (step 4b)
- Changes: the 10 s Undo toast proposed by the [design system patterns specification](../../.ai/specs/2026-12-09-design-system-patterns.md) (question 11)

## Context and problem statement

Five reversible changes confirm themselves with a toast that offers **Undo** (Rule 2): a ticket's
type, priority and assignee, a ticket's status, the archiving of a project, the archiving of an
organization and the removal of a member from an organization. Each wrote its own toast, with its
own copy of the label, and each closed after Base UI's default of 5 s.

The patterns specification proposed one helper with a 10 s timeout that pauses on hover, keyboard
focus and window blur, as in Base UI's own Undo example. The research of step 4b found that most
design systems do it differently, and that the pause does not do what it seems to.

## Decision drivers

- WCAG 2.2 2.2.1 (Timing Adjustable). Every one of the five changes can also be undone without a
  timer: choose the previous value, **Unarchive**, or add the person again. The Understanding
  document exempts content with "an alternative that does not rely on a timer", so a timed toast
  would formally pass. Stricter readings (Adrian Roselli; the reporter of base-ui#4253) hold that a
  person must be able to adjust the time.
- A screen reader's browse mode fires no focus or hover events (Scott O'Hara). A pause on hover or
  focus may therefore never start for a person who reads towards the toast. No study gives a number
  of seconds that is long enough.
- A live region reads the text of a toast, never that the toast holds a button (O'Hara).
- Rule 6 and Rule 12: one way to offer Undo, with one label.

## Considered options

1. **The toast stays until Undo, Close or Escape**, or until the next toast replaces it.
   Material 3 ("Snackbars with actions should remain on the screen until the user takes an
   action… or dismisses it", quoted in Flutter PR #173084), Jetpack Compose (`SnackbarHost`: an
   action label makes the duration `Indefinite`, read in source), Flutter 3.38, Carbon
   ("Actionable notifications persist until a user dismisses them"), React Spectrum, Atomic A11y and
   Chrome's guidance.
2. **10 s with the pause**: Base UI's example (raised from 5 s in base-ui#4253, which is still open),
   Polaris (at least 10 s with an action, and the same action elsewhere on the page) and Shopify App
   Home (5–11 s). The pause has the browse-mode gap described above.
3. **A longer timer (20–30 s)**: still a timer, with the same gap, and no source for the number.
4. **Persistent only for screen-reader users**: Flutter's old behaviour, which Flutter dropped. A web
   page cannot detect a screen reader.
5. **A setting for the duration of toasts** (Roselli, O'Hara): no design system ships one, no person
   has asked for it, and it does not close the browse-mode gap.

GOV.UK has no toast component; its notification banner page notes that people often miss such
messages. This supports keeping every undo reachable without a timer, which Trybun does.

## Decision outcome

Option 1, chosen by the maintainer:

- `undoToast({ title, description?, onUndo })` of `@trybun/ui` adds a success toast with
  `timeout: 0`. It stays until Undo, Close (or Escape while it has focus), or until the next toast
  of any kind closes it. A later change – also another way back, such as **Unarchive** in a banner –
  would otherwise leave a stale Undo on the screen, which the E2E of the organizations found. This is
  Material's rule for a snackbar without a timer: it shows "until it's either dismissed or another
  snackbar is shown" (MDC Android `Snackbar.md`; `SnackbarManager` dismisses the current one,
  `DISMISS_EVENT_CONSECUTIVE`), and GNOME Nautilus dismisses a previous undo toast for the same
  reason (MR 1182). Queuing new toasts behind it (Compose, Flutter) would hold every later message
  back, and stacking (Radix, Sonner, Carbon) would keep the stale Undo.
  Toasts without an action keep closing after 5 s.
- The toaster gives an undo toast its label, `ui.toast.undo` ("Cofnij" / "Undo"), and a visually
  hidden hint that the button is in the notifications, reached with F6. The region of the toasts is
  named in the language of the page ("Powiadomienia" / "Notifications") instead of Base UI's English
  default.
- Focus never moves to the toast (MUI #22354, Base UI, Radix; Carbon moves it). F6 reaches the
  region. After Undo, Close or Escape pressed from the keyboard, focus moves to the next toast
  still open, or, when none is left, returns to where it was before F6 (Base UI's
  `handleFocusManagement`).
- Undo closes the toast at once and is disabled while the toast leaves, as before. No
  `actionProps` remain outside `@trybun/ui`, and the four copies of the label in the features are
  gone.
- An undo toast stays when the person moves to another page, as every toast already does; an undo
  refused there (`412`, `403`, `422`) shows its message.

### Consequences

- An undo toast stays on the screen until the person closes it. On phones it sits at the top below
  the header, over the page, and is dismissed by Close or a swipe.
- Undo no longer disappears while a person reads, types or uses a screen reader's browse mode;
  it goes with the next message, so a stale Undo never stays. An Undo refused because someone else
  changed the record meanwhile still shows its message (`412`).
- The user documentation says that the message offers **Undo** until it is closed.
- How a screen reader reads the hint is checked by hand in the QA of the step, when one is
  available.

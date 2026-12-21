# 0018 – Buttons that take no press are dimmed to 80 %

- Status: accepted
- Date: 2026-12-11
- Deciders: the maintainer (`@dtk7c2`), who chose 80 % for every such button on 2026-12-11 ([decisions on the review of #741](https://github.com/trybun/trybun/pull/741#issuecomment-7616312456)), and accepted this record after the QA of #741 on 2026-12-11
- Specification: [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application) ("A pending action", "The end of a paged list"), [§13.4](../spec/13-non-functional.md)
- Pull request: [#741](https://github.com/trybun/trybun/pull/741)

## Context and problem statement

Some buttons keep the focus but take no press. They are `aria-disabled`, not `disabled`, because a disabled button loses the focus to the document (HTML Standard). Two kinds exist:

- **Show more** while its page is read, or while its list is read in the background (`LoadMore`, §18.5);
- since #741, every **pending** `Button` – an action under way, such as "Saving…".

Show more was dimmed to 65 %. The rule said its label then keeps a contrast of 4.5:1: 5.17:1 was measured for the outline button on the light theme. The specification of #719 extended the 65 % to every pending button.

The review of #741 (6296212600) found that the 4.5:1 holds only for buttons without a fill. Calculated with the WCAG formula on the tokens of `globals.css`, the label over the button blended with the page at 65 % has:

| Variant | Light | Dark |
|---|---|---|
| default | 3.33 | 4.41 |
| destructive | 3.83 | 3.41 |
| secondary | 4.81 | 6.37 |
| outline, ghost | 5.17 | 7.07 |
| link | 3.33 | 5.19 |

The model gives the 5.17:1 measured for the outline button, so it is checked against the browser.

The review also found that `pointer-events: none`, which Show more used and the first version of the pending button copied, lets a click fall through to the element below. A double click on a pending **Save** then moves the focus to the dialog's popup or to `<body>` (Chromium, WebKit).

How should a button that takes no press look, so that it says so and its label stays readable?

## Decision drivers

- WCAG 2.2: 1.4.3 (Contrast). WCAG has not decided whether a focusable control that takes no press is "inactive" (w3c/wcag#5053), so its label keeps 4.5:1.
- §18.5: "a button that takes no press must not look as if it did".
- WCAG 2.4.3 (Focus Order) and 2.4.7 (Focus Visible): the focus stays on the button.
- Rule 12: one look for one state.

## Considered options

1. **80 % for every `aria-disabled` button.** The lowest contrast is 4.59:1 (destructive, dark); 4.68:1 for default and link, light.
2. **No dimming for a pending button**, as Primer's loading Button by default: its CSS excludes `[data-loading]` from the disabled look, behind a feature flag. The spinner and `aria-disabled` carry the state. A pending button then looks as if it took a press, against §18.5, and Show more keeps another look.
3. **65 % only for buttons without a fill**, none for filled ones. The same state gets two looks.
4. **Keep 65 % and record an exception.** The label stays under 4.5:1.

## Decision outcome

Option 1, chosen by the maintainer:

- `Button` of `@trybun/ui` dims every `aria-disabled="true"` button to 80 % (`aria-disabled:opacity-80`).
- Such a button shows no hover and no press (`not-aria-disabled:hover:`, `not-aria-disabled:active:`).
- `LoadMore` drops its own `opacity-65` and `pointer-events-none`.
- Nothing uses `pointer-events: none`. Base UI cancels the press of a `disabled` + `focusableWhenDisabled` button: the click, its keys and the implicit submission of its form by Enter. The pointer still reaches the button, so a click leaves the focus on it.
- A `disabled` button keeps its 50 %: it takes no focus, and WCAG exempts inactive controls.

### Consequences

- Pending buttons and Show more look the same and stay readable in every variant and theme.
- A pending button is a little less dimmed than Show more was. The spinner says that it is under way.
- Contrast changes of the tokens of a filled variant must keep the label at 4.5:1 at 80 %. The story tests check the opacity. axe cannot check it, as it skips `aria-disabled` elements.

## Amendment 1 (2026-12-21): a select trigger that takes no choice

S1-22 PR 6d made the pickers of the bulk bar `aria-disabled` while a bulk change is sent, so they keep the focus. Dimmed to 80 % as a whole, the muted placeholder that names such a picker ("Status") falls to 4.04:1 on the light theme. The maintainer chose, in the session of 2026-12-21, to dim only what is not text:

- `SelectTrigger` of `@trybun/ui` with `aria-disabled="true"` takes its border from `--input-unavailable` – `--input` mixed at 80 % with the background, 2.87:1 light and 3.42:1 dark, as the border of a bordered button at 80 % – and dims its chevron to 80 %, with no hover;
- its text keeps its colour, so a muted placeholder keeps the 4.5:1 of `--muted-foreground` (6.49:1 light).

Rejected: 90 % for the whole trigger (a second level of dimming beside the 80 % of buttons), and 80 % with the placeholder raised to the foreground colour (the name of an unavailable field would stand out more than on an available one). The story `Select/Unavailable` checks the colours.

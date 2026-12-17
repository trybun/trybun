# 0027 – A success message only where the outcome is not visible

- Status: accepted
- Superseded in part by the ADRs accepted with the [situation map, round 1](../../.ai/specs/2026-12-16-user-situation-map-round-1.md): the toasts kept for a deletion that leaves the page, for information and for errors, and the steps 4b2b to 4c, by [0030](0030-feedback-and-focus-after-an-action.md)
- Date: 2026-12-15
- Deciders: the maintainer (`@dtk7c2`), who chose the options of step 4b2 on 2026-12-15 ([decisions on #719](https://github.com/trybun/trybun/issues/719), Q1–Q5, on the [research](https://github.com/trybun/trybun/issues/719#issuecomment-7733205053)) and accepted the plan of step 4b2a, and accepted this record after the QA of #780 on 2026-12-15
- Specification: [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #719 (step 4b2), #775

## Context and problem statement

About two thirds of the 36 success toasts of the web application confirmed a change that was already visible in place: a picker showing its new value, a row added to or gone from a list, a saved form. §18.5 said: "Nothing is announced when the action ends: its outcome – a toast … – is the message." The measurements of #775 showed that the toast was often the only feedback, because the focus fell to `<body>`; #777 and #779 fixed that.

When is a success message shown, and how does a screen-reader user learn the outcome?

## Decision drivers

- **Primer** (Create, Delete, Edit and Copy patterns, and the success-messaging flowchart):
  - "Is the success of the action evident on the page? If yes, Additional visual messaging not needed, but state must be conveyed to screen reader users."
  - Delete: "Always announce the result to screen readers through a live region."
- **Material 3 (web):** a snackbar only together with inline feedback, or with an action.
- **SLDS 2:** "Don't use toasts for situations where feedback isn't critical or can be delivered inline."
- **Material 2:** "Not all actions warrant a confirmation or an acknowledgment."
- **Plane:** property changes are silent on success.
- **WCAG 4.1.3 Understanding:** "The purpose of this success criterion is not to force authors to generate new status messages."
- **Counter-position:** Shopify, SAP Fiori, Fluent 2, Atlassian and Spectrum use toasts by default, without addressing a result that is already visible.

## Considered options

1. **No visible message where the outcome is visible in place.** The state reaches screen readers through the focus or `announce()`.
2. **Keep the toasts.**
3. **No message anywhere.**

## Decision outcome

Option 1 (Q1 of 4b2):

- **A field that saves on selection** keeps the focus on its trigger, which names the new value (#777). There is no toast and no announcement.
- **A control that leaves with its outcome** gives the focus to the place that shows it, and the outcome is said with `announce()`:
  - a decided sharing request → the visibility field, or its value for a person without `set_visibility`;
  - a decided request in Pending sharing approvals leaves the view with its row → the same action of the next request, else the page's heading (`keepFocusInList` in `TableBody` and the ticket cards; the maintainer's decision on the review of #780);
  - a removed row → `keepFocusInList`, #779.
- **An outcome shown away from the focus is said.** A portal choice of All customers only asks the team, and its waiting text appears away from the chosen option (the maintainer's decision on the review of #780).
- **A cancelled dialog** (Cancel, Escape) gives the focus back to the control that opened it.
- **A focused button that only changes its label** (Assign to me) says its outcome with `announce()`.
- **A toast stays** for:
  - Undo (ADR 0025);
  - an outcome that is not visible in place (a bulk change, Q3; a deletion that leaves the page);
  - information (a requested confirmation);
  - errors.
- **Steps:**
  - 4b2a-1, the ticket view;
  - 4b2a-2, the administration lists and the settings forms, with an inline "Saved";
  - 4b2b, an inline Copy;
  - 4b2c, created tickets and the portal's resolution answer.

### Consequences

- Fewer toasts. A toast now means something the page does not show.
- Every change still reaches a screen reader, through the focused control or the announcer of the page. QA of each step includes a screen-reader check.

## Pros and cons of the other options

- **2: keep the toasts.** Bad, because they duplicate what the page shows, and they were the only feedback where the focus was lost.
- **3: no message anywhere.** Bad, because a screen-reader user would miss an outcome that moves no focus (WCAG 4.1.3 where the change happens away from the focus).

## Amendment 1 – the inline "Saved" of the settings forms (step 4b2a-2)

- Status: accepted
- Date: 2026-12-16
- Deciders: the maintainer, who accepted the design on 2026-12-16 ([#719](https://github.com/trybun/trybun/issues/719#issuecomment-7766110139)), and accepted this amendment after the QA of #781 on 2026-12-17

**Correction.** The plan of 4b2a named Primer's Saving pattern for a message "cleared by the next edit". Primer's Saving pattern (`content/ui-patterns/saving.mdx`, last changed 2024-07-11) says only to use an InlineMessage when the page stays and a Banner after a redirect; it says nothing about when the message goes. Clearing it on the next change comes from WordPress Gutenberg's `PostSavedState`, which shows "Saved" only while there are no unsaved edits, and from our own reasoning.

**Decision.**

- **`SavedMessage` of `@trybun/ui`:**
  - a check (`aria-hidden`) and "Saved", both in `--success-text`, at body size, as the success variant of Primer's InlineMessage; `--success-text` keeps 4.5:1 on every surface in both themes, `--success` does not (4.42:1 on `--muted`);
  - plain text, not a live region: a region rendered with its text is not announced reliably (ARIA22; O'Hara, Roselli). It says its message once, when it appears, through `announce()`; a later message – the same text in a new language – only shows;
  - after Save in `FormActions` of `@trybun/ui`: in one row from `md`, under the full-width Save on a phone (own reasoning).
- **Save keeps its label and the focus.** No "Save" → "Saved" (Material 3, Carbon, Gutenberg), as the changed name of a focused button is not announced reliably (Primer's Button), the reason the pending Button keeps its label.
- **Lifetime, through `useSavedMessage` of `lib/forms`:**
  - shown until the first change of a value, also one changed back, or until a new save starts;
  - a refusal shows the error of the form, which takes the focus, never together with "Saved";
  - never on a timer (Carbon's 1.5 s and GitLab's "brief" were rejected: Roselli, Silver, WCAG 2.2.1).
- **The form stays mounted across its save:** keyed on the record's `id`, not its version, with new values from the server through `values` of `useForm` (`resetOptions: { keepDirtyValues: true }`, as React Hook Form documents for server data). A form keyed on the version was replaced by the refetch of its own save, with the message and the focus (review of #781). A reset by new values is no change of the person's and keeps the message; a value changed while the save was sent shows no "Saved".
- **Save without changes** stays enabled (Primer, GOV.UK; Plane and Polaris disable it) and confirms the saved values without a request (own reasoning: silence reads as a failure).
- **A change confirmed without a toast ends the undo toast**, as the toast it replaces did (ADR 0025, one Undo at a time, and Unarchive in a banner must not leave the Undo of Archive stale). How it ends is decided by [ADR 0030](0030-feedback-and-focus-after-an-action.md): in one place, the mutation cache of the query client, for every change of the person – a saved form and every change of a ticket in the view included; `announceChange()` only says the message.
- **The administration lists** say an added row ("acme.com added", "Ada is already a member", "Access granted to Anna"), a removed one, an unarchived organization or project and a changed account state with `announceChange()`, with no toast. A removal with Undo keeps its `undoToast`.


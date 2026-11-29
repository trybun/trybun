# 0016 – Form errors read through focus, not live regions

- Status: accepted
- Date: 2026-11-29
- Deciders: the maintainer (`@dtk7c2`), who accepted the recommendation of [#591](https://github.com/trybun/trybun/issues/591) on 2026-11-29 and confirmed it with VoiceOver on a tablet the same day (the QA of [#593](https://github.com/trybun/trybun/pull/593))
- Specification: [§13.4](../spec/13-non-functional.md), [§18.5](../spec/18-code-patterns.md#185-web-application) (forms)
- Pull request: [#593](https://github.com/trybun/trybun/pull/593)

## Context and problem statement

The form pattern of §18.5 showed errors through `FieldError` of `@trybun/ui`. It came from shadcn/ui with `role="alert"`, both for the error of a field and for the error of a whole form (a refusal of the API after a submit). The errors had three problems:

- A filled `role="alert"` inserted into the page may not be announced. MDN says it "generally does not lead to an announcement", while Chromium's own tests and JAWS say it is.
- A field error that is both a live region and the control's `aria-describedby` is read twice by JAWS with Chrome (Adrian Roselli, 2023). An assertive message also cuts off the name of the next field.
- A refusal of the API for one field never moved focus, because React Hook Form focuses only after its own validation.

How does a person using a screen reader hear each form error once, reliably?

## Decision drivers

- WCAG 2.2: 3.3.1 (Error Identification) and 4.1.3 (Status Messages). A message that takes focus needs no live region.
- Rule 1: the practice of established design systems.
- Rule 12: one pattern for every form.

## Considered options

1. **Focus only.** The form focuses the first invalid control, whose error is linked by `aria-describedby`; the error of the whole form takes focus itself. Used by Primer ("Live regions should not be used for form validation. Always use focus management"), Base UI `Form` and Deque, and by GOV.UK, Primer and Polaris for field errors.
2. **Focus and `role="alert"`.** Used by the GOV.UK error summary, Adobe Spectrum `InlineAlert` and the W3C WAI forms tutorial.
3. **A live region present before the message.** Used by WCAG technique ARIA19 and Atlassian's `@atlaskit/form`.
4. **Keep the inserted `role="alert"`** (the code before this change).

## Decision outcome

Option 1. It is the one practice that never reads an error twice, and it leaves the person at the error, ready to correct it:

- **`FieldError`** has no live region. In a `Field`, Base UI links it to the control. Outside a `Field` (a `FieldSet` of choices), it gets an `id` that its group names in `aria-describedby`.
- **Every control a form validates gets `field.ref`**: inputs, select triggers, comboboxes, the Markdown editor and the assignee picker. React Hook Form's own validation can then focus it.
- **A refusal of the API for a field** is set with `setError(field, error, { shouldFocus })` on its first refused field.
- **The error of a whole form** is the new `FormError` of `@trybun/ui`:
  - `tabIndex={-1}`;
  - it focuses itself when it appears or its text changes;
  - it has a focus ring for keyboard users (`focus-visible`), as on the GOV.UK error summary;
  - a form clears it before a new submit, so a repeated refusal is focused again.

### Consequences

- Each form error is read once, with the name of its field, and the keyboard continues from where the error is.
- A control that takes focus away from an editor must keep the editor's keys working: the inline title editor handles Escape on its form, not on its input.
- A change of this pattern is checked with a real screen reader. Headless Linux offers only Orca with Firefox, which is not representative. The QA of #593 passed with VoiceOver on a tablet: a field error from the browser and from the server, the error of a whole form (also repeated), the inline title and a select.

## Pros and cons of the other options

- **2: focus and `role="alert"`.** Good, because GOV.UK uses it. Bad, because practitioners on WebAIM and W3C WAI-IG report double reading, and GOV.UK has open issues about announcements that differ between screen readers (#2059, #2055).
- **3: a pre-rendered live region.** Good, because it is reliable for status messages. Bad, because the message passes and is gone, and focus stays on the submit button, away from the error.
- **4: the inserted `role="alert"`.** Bad, because of the unreliable announcement, the double reading and the silent refusals of the API described above.

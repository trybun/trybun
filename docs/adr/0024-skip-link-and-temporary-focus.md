# 0024 – The skip link focuses the main content for a moment, and no container keeps a tabindex

- Status: proposed
- Date: 2026-12-14
- Deciders: the maintainer (`@dtk7c2`), who chose the option on 2026-12-14 in the session after the QA of #757 (issue #762)
- Specification: [§13.4](../spec/13-non-functional.md#134-accessibility), [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #762, #66 (S0-08, where the permanent tabindex came from)

## Context and problem statement

The application shell rendered `<main id="main" tabIndex={-1}>` permanently, as the target of its
skip link. A mouse click anywhere in the content then focused `<main>` itself, and Chromium starts
the next Tab or Shift+Tab from the focused element, not from the click: Shift+Tab went to the side
navigation, Tab to the first control of the page (found in the maintainer's QA of #757, reproduced
in the app and on a static page in Chromium 159; WebKit keeps the point of the click). A person who
uses the mouse and the keyboard together loses their place.

`moveFocusTo` of `@trybun/ui` already gave a text the focus for a script only, until the focus left
it – the `setFocus` of GOV.UK Frontend – but nothing used it for the skip link.

## Decision drivers

- WCAG 2.2: 2.4.1 Bypass Blocks, 2.4.3 Focus Order.
- The HTML Standard moves the sequential focus navigation starting point to the target of a fragment
  navigation (Chrome 50 and later; Chromium 37721 fixed in 2017), so the keyboard needs no tabindex.
- VoiceOver on macOS read on from the target only when it had the focus (GOV.UK Frontend PR #2450,
  issue #2187, with a table of screen readers); WebKit bugs 335634 and 278103 are still open.
- §18.5: a text takes the focus for the script only, and only until the focus leaves it.

## Considered options

1. **Remove the tabindex only** (Carbon, Primer, WebAIM): no script; VoiceOver may not read on from
   the target.
2. **GOV.UK Frontend**: the skip link's click calls `setFocus`, which adds `tabindex="-1"` and takes
   it away on blur (`govuk_elements` PR #534 reverted a permanent one in 2017 for this very effect).
   Leaves the gap in Chromium for a click in the content right after the skip link, before the focus
   has left the main content (tested).
3. **As 2, and the tabindex also goes on the first `pointerdown`** anywhere, before the click that
   would focus the element.
4. **The `h1` as the target** (Cam Coulter 2024, axesslab): skips what stands above the heading, and
   a page with a skeleton (ADR 0022) or a notice may have none; a permanent tabindex on it keeps the
   effect.
5. **Add the tabindex, focus, remove at once**: the focus falls back to the body at once (focus
   fixup in both engines), so nothing is announced.

## Decision outcome

Option 3, chosen by the maintainer:

- `<main>` has no `tabIndex`. The skip link is `SkipLink` of `@trybun/ui`: a fragment link – it
  works before hydration, and the browser moves the start of the keyboard navigation – whose click
  also calls `moveFocusTo` on the target, without `preventDefault`.
- `moveFocusTo` takes the temporary `tabindex` away when the focus leaves the element **or on the
  first `pointerdown`** anywhere (a capture listener on the document). The second condition is the
  project's own refinement of GOV.UK's `setFocus`: no source was found for it; it is backed by tests
  in Chromium and WebKit (a static page, then `move-focus.spec.ts` and `e2e/app-shell.spec.ts`).
- No landmark or container carries a permanent `tabindex`. Small focus targets that keep one (the
  heading of the attachments as the final focus of a dialog, `FormError`) are left: a click on them
  starts the keyboard inside them either way.

### Consequences

- A click in the content leaves the keyboard at the click in every engine; the skip link still
  gives screen readers a focused target for a moment.
- Every other caller of `moveFocusTo` (the first record after **Show more**, the targets of **Try
  again**) also loses the temporary tabindex on a press of the pointer, which changes nothing for a
  click inside a small target.
- Not checked here: screen readers and Firefox (the QA of the pull request); iOS VoiceOver cannot
  follow in-page links in WebKit (bug 295549) whatever the application does.

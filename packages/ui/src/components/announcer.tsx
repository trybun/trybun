import { ANNOUNCER_SLOT } from '@trybun/ui/lib/announce';

/**
 * The one polite live region of the page, rendered by the root layout from the page load, so that
 * it exists before its text changes (ARIA19) – also on pages without the application shell and
 * inside a modal dialog, as Base UI keeps every element with `aria-live` out of the `aria-hidden`
 * it gives the rest of the page. Its text comes only from `announce()`, written into the DOM: it
 * has no children for React to render. `aria-live` is explicit, not `role="status"`, as Primer's
 * Button guidance and `@wordpress/a11y` give it; `aria-atomic` makes a screen reader read the
 * whole message.
 */
function Announcer() {
  return (
    <div data-slot={ANNOUNCER_SLOT} aria-live="polite" aria-atomic="true" className="sr-only" />
  );
}

export { Announcer };

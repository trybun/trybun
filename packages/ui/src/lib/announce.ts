/** The `data-slot` of the live region that `Announcer` renders once for the whole page. */
export const ANNOUNCER_SLOT = 'announcer';

const NO_BREAK_SPACE = '\u00A0';

/**
 * Says `message` to a screen reader through the polite live region of the page (`Announcer`), as
 * `speak()` of `@wordpress/a11y` does: the region is emptied and the message written into the DOM
 * at once, without a delay, and a message equal to the one the region holds gets a no-break
 * space, as Safari with VoiceOver does not announce a repeated, identical text. The text stays
 * until the next message: no moment is known to be after the announcement, so no timer empties
 * it (as the status of `LoadMore`, §18.5). Without the region – a test that renders no root
 * layout – nothing is said.
 */
export function announce(message: string): void {
  const region = document.querySelector<HTMLElement>(`[data-slot="${ANNOUNCER_SLOT}"]`);
  if (region === null) {
    return;
  }
  const text = region.textContent === message ? `${message}${NO_BREAK_SPACE}` : message;
  region.textContent = '';
  region.textContent = text;
}

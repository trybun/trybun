/** The `data-slot` of the live region that `Announcer` renders once for the whole page. */
export const ANNOUNCER_SLOT = 'announcer';

/**
 * How long nothing new is announced and the focus stays before the region is written. Tested with
 * a screen reader (#809): a message written just before the focus moves is lost, and so is one
 * that a second message replaces 150 ms later; one message written 150 ms after the focus moved is
 * said.
 */
const QUIET_MS = 150;

/**
 * A popup of Base UI while it closes. Its animation outlasts the wait on a slow device, and only
 * after it does the focus return to the control that opened the popup.
 */
const CLOSING_POPUP = '[data-ending-style]';

const NO_BREAK_SPACE = '\u00A0';

interface WaitingMessage {
  message: string | (() => string);
  region: HTMLElement;
}

let waiting: WaitingMessage[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Says `message` to a screen reader through the polite live region of the page (`Announcer`), once
 * 150 ms have passed without another message and without a move of the focus, whose reading would
 * drop it, and no dialog or menu is closing, which gives the focus back at its end. The messages
 * of that time are joined into one, in their order, as Fluent UI's announcer does: the region
 * holds one message, and a second one written after it would drop the first (#809). The returned
 * function withdraws the message while it still waits, e.g. the "Saving…" of an action that has
 * ended; later it does nothing. A message given as a function is read when it is written, and
 * says nothing when it is empty by then (`announceFromElement`).
 *
 * The region is emptied and the message written into the DOM at once, as `speak()` of
 * `@wordpress/a11y` does, and a message equal to the one the region holds gets a no-break space,
 * as Safari with VoiceOver does not announce a repeated, identical text. The text stays until the
 * next message: no moment is known to be after the announcement, so no timer empties it (as the
 * status of `LoadMore`, §18.5). Without the region – a test that renders no root layout – nothing
 * is said.
 */
export function announce(message: string | (() => string)): () => void {
  const region = document.querySelector<HTMLElement>(`[data-slot="${ANNOUNCER_SLOT}"]`);
  if (region === null) {
    return () => {};
  }
  const entry = { message, region };
  waiting.push(entry);
  document.addEventListener('focusin', waitForQuiet);
  waitForQuiet();
  return () => {
    waiting = waiting.filter((other) => other !== entry);
  };
}

function waitForQuiet() {
  clearTimeout(timer);
  timer = setTimeout(sayWaiting, QUIET_MS);
}

function sayWaiting() {
  if (document.querySelector(CLOSING_POPUP) !== null) {
    waitForQuiet();
    return;
  }
  document.removeEventListener('focusin', waitForQuiet);
  // A region that has left takes its messages with it.
  const messages = waiting.filter(({ region }) => region.isConnected);
  waiting = [];
  const region = messages.at(-1)?.region;
  const message = joined(
    messages
      .map((entry) => (typeof entry.message === 'function' ? entry.message() : entry.message))
      .filter((text) => text !== ''),
  );
  if (region === undefined || message === '') {
    return;
  }
  const text = region.textContent === message ? `${message}${NO_BREAK_SPACE}` : message;
  region.textContent = '';
  region.textContent = text;
}

/** `text` as a sentence, so that a screen reader pauses before the text that follows it. */
export function asSentence(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

/** The texts as one message; a text announced twice is said once, where it came last. */
function joined(texts: string[]): string {
  const different = texts.filter((text, index) => texts.lastIndexOf(text) === index);
  return [...different.slice(0, -1).map(asSentence), ...different.slice(-1)].join(' ');
}

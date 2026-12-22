import { announce, asSentence } from '@trybun/ui/lib/announce';

/**
 * An alert that stays while its read runs again and then fails again with the same text is left as
 * it was, which assistive technologies do not announce again (MDN, alert role; w3c/aria#671), so
 * its text is said once more through the announcer of the page; an alert whose text changed
 * announces itself, so nothing is said twice. **Try again** (`QueryErrorRetry`, ADR 0019) and
 * **Show more** (`QueryLoadMore`, ADR 0023) follow this one rule; each decides by itself when its
 * read has failed again.
 */

/**
 * The text of an alert as a screen reader says it: its heading and paragraphs as sentences, so a
 * refusal is never "Too many requestsYou have sent…". `fallback` is the text of the place when the
 * alert is not rendered.
 */
export function alertText(alert: HTMLElement | null, fallback: string): string {
  if (alert === null) {
    return fallback;
  }
  const blocks = [...alert.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, p')]
    .map((block) => block.textContent?.trim() ?? '')
    .filter((text) => text !== '');
  return blocks.length === 0 ? (alert.textContent ?? fallback) : blocks.map(asSentence).join(' ');
}

/**
 * Says `text` again when a read that failed again left it as it was before the read (`before`).
 * Returns the function that withdraws it while it waits (`announce()`).
 */
export function sayAgainIfUnchanged(
  text: string,
  before: string | null | undefined,
): (() => void) | undefined {
  return text === before ? announce(text) : undefined;
}

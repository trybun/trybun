/**
 * The text of an alert as a screen reader says it: its heading and paragraphs as sentences, so a
 * refusal is never "Too many requestsYou have sent…". The places that say an unchanged alert again
 * through `announce()` – `QueryErrorRetry` and `QueryLoadMore` – read it with this (ADR 0019,
 * ADR 0023).
 */
export function spokenText(alert: HTMLElement | null): string | undefined {
  if (alert === null) {
    return undefined;
  }
  const blocks = [...alert.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, p')]
    .map((block) => block.textContent?.trim() ?? '')
    .filter((text) => text !== '');
  return blocks.length === 0
    ? (alert.textContent ?? undefined)
    : blocks.map((text) => (/[.!?…]$/.test(text) ? text : `${text}.`)).join(' ');
}

import { announce } from '@trybun/ui/lib/announce';

/**
 * Says the visible text of `element` through the one live region of the page (`Announcer`), as
 * Primer's `announceFromElement` does: the status of a place – the count of a selection or of
 * search results – keeps the words it shows, and its element is no live region of its own (§18
 * situation map, item 47). The caller says it only when the person's own action in that place
 * changed it, never for a change made by someone or something else (question 14). A missing
 * element or an empty text says nothing. The returned function withdraws the text while it waits,
 * for a status that changes again (`announce()`).
 */
export function announceFromElement(element: Element | null): () => void {
  const text = element?.textContent?.trim() ?? '';
  return text === '' ? () => {} : announce(text);
}

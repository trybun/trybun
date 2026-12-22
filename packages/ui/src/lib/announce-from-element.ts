import { announce } from '@trybun/ui/lib/announce';

/**
 * Says the visible text of `element` through the one live region of the page (`Announcer`), as
 * Primer's `announceFromElement` does: the status of a place – the count of a selection or of
 * search results – keeps the words it shows, and its element is no live region of its own (§18
 * situation map, item 47). The text is read when it is said, so a status that has changed again by
 * then says its current words once, and one that has left the page says nothing. The caller asks
 * for it only when the person's own action in that place changed it, never for a change made by
 * someone or something else (question 14). A missing element or an empty text says nothing. The
 * returned function withdraws it while it waits (`announce()`).
 */
export function announceFromElement(element: Element | null): () => void {
  return announce(() => (element?.isConnected ? (element.textContent ?? '').trim() : ''));
}

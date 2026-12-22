import { announce } from '@trybun/ui/lib/announce';
import { useEffect, useRef } from 'react';

/**
 * Says `text` – the heading of a list's empty state – through the announcer of the page when a
 * change of the list (`listKey`: its filters, its search, its view) leaves it empty (WCAG 4.1.3,
 * #719 step 3c, ADR 0021). `Empty` is no live region, and a status of its own would say nothing
 * when one empty list follows another with the same text, as the server renders each new address
 * with its data and the text never changes; the announcer repeats an identical message. The list
 * as the page loads it is not announced: nothing changed. A further change of the list withdraws a
 * text that is not said yet: it may no longer be empty.
 */
export function useEmptyAnnouncement(isEmpty: boolean, listKey: string, text: string) {
  const latestText = useRef(text);
  const isFirst = useRef(true);
  useEffect(() => {
    latestText.current = text;
  });
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return undefined;
    }
    return isEmpty ? announce(latestText.current) : undefined;
  }, [isEmpty, listKey]);
}

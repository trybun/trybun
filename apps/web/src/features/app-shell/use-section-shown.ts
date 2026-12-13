import { useState } from 'react';

/**
 * Whether a section that is hidden while its list is empty – the attachments of a ticket, the
 * pending invitations of a project – is shown (#719 step 3b decisions 7672047508). With the data the
 * server prefetched it is there at once with items or not at all. While the browser reads it – the
 * prefetch failed – or a read of it has failed, also a read again of an empty list that may no
 * longer be empty, it is shown, with its loading status or its error. Once shown it stays, an
 * empty result – also after its last item was deleted – with its empty text: the focus of a
 * successful **Try again** or of a closed confirmation has a place, the layout keeps it, and a
 * screen reader that heard the loading status hears the outcome (WCAG 2.2 4.1.3 "Removal of status
 * text", 2.4.3; #719 step 3b decisions 7672270130 and the review of #747).
 */
export function useSectionShown(
  query: { data: unknown; isError: boolean },
  itemCount: number,
): boolean {
  const isShown = query.data === undefined || query.isError || itemCount > 0;
  const [hasBeenShown, setHasBeenShown] = useState(isShown);
  if (isShown && !hasBeenShown) {
    setHasBeenShown(true);
  }
  return isShown || hasBeenShown;
}

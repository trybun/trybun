import { useState } from 'react';

/**
 * Whether a section that is hidden while its list is empty – the attachments of a ticket, the
 * pending invitations of a project – is shown (#719 step 3b decisions 7672047508). With the data the
 * server prefetched it is there at once with items or not at all. While the browser reads it – the
 * prefetch failed – or a read of it has failed, also a read again of an empty list that may no
 * longer be empty, it is shown, with its loading status or its error, and it stays once shown, an
 * empty result with its empty text: a successful **Try again** moves the focus there, the layout
 * keeps its place, and a screen reader that heard the loading status hears the outcome
 * (WCAG 2.2 4.1.3 "Removal of status text", 2.4.3).
 */
export function useSectionShown(
  query: { data: unknown; isError: boolean },
  itemCount: number,
): boolean {
  const isUnsettled = query.data === undefined || query.isError;
  const [hasBeenUnsettled, setHasBeenUnsettled] = useState(isUnsettled);
  if (isUnsettled && !hasBeenUnsettled) {
    setHasBeenUnsettled(true);
  }
  return isUnsettled || hasBeenUnsettled || itemCount > 0;
}

/** The attribute `LoadMore` finds the records of a list by. */
export const LOAD_MORE_ITEM_ATTRIBUTE = 'data-load-more-item';

/**
 * Marks the element of a record that takes the focus when the record is the first of a new page of
 * `LoadMore`: the link of the record, else its control (a checkbox), else the text that names it
 * (the title of a row, the row header of a table) – never the whole row, which has no name of its
 * own. `id` is the ID of the record. A record rendered twice, as a card and as a table row, is
 * marked in both. A list inside an item of another paged list marks nothing, or its records would
 * count as theirs. No client module: a Server Component marks its records too.
 */
export function loadMoreItem(id: string) {
  return { [LOAD_MORE_ITEM_ATTRIBUTE]: id };
}

/** The marked elements of `list` that are shown, in document order. */
export function shownItems(list: HTMLElement | null | undefined): HTMLElement[] {
  if (list === null || list === undefined) {
    return [];
  }
  return [...list.querySelectorAll<HTMLElement>(`[${LOAD_MORE_ITEM_ATTRIBUTE}]`)].filter(
    // A list rendered twice – a table for wide screens, cards for phones – shows one of them.
    (item) => item.getClientRects().length > 0,
  );
}

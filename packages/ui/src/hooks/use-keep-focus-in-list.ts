'use client';

import { keepFocusInList } from '@trybun/ui/lib/keep-focus-in-list';
import { useEffect, type RefObject } from 'react';

/**
 * Keeps the focus in the list of `ref` – a `ul` of cards, a `tbody` of rows – when the row that
 * holds it is removed (`keepFocusInList`, §18.5, #775). The element must stay the same while the
 * component is mounted.
 */
export function useKeepFocusInList(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => (ref.current === null ? undefined : keepFocusInList(ref.current)), [ref]);
}

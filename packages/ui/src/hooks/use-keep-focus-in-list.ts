'use client';

import { keepFocusInList } from '@trybun/ui/lib/keep-focus-in-list';
import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * Keeps the focus in the list of `ref` – a `ul` of cards, a `tbody` of rows – when the row that
 * holds it is removed (`keepFocusInList`, §18.5, #775). The element must stay the same while the
 * component is mounted. `onEmpty` moves the focus when the last row leaves, for a list that
 * belongs to a field (`keepFocusInList`).
 */
export function useKeepFocusInList(ref: RefObject<HTMLElement | null>, onEmpty?: () => void): void {
  const hasEmptyTarget = onEmpty !== undefined;
  const focusEmpty = useEffectEvent(() => onEmpty?.());
  useEffect(
    () =>
      ref.current === null
        ? undefined
        : keepFocusInList(ref.current, hasEmptyTarget ? { onEmpty: focusEmpty } : {}),
    [ref, hasEmptyTarget],
  );
}

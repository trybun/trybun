'use client';

import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { useState } from 'react';

/**
 * Moves the focus to an element once it is on the page after an action asked for it – the picker
 * of an inline add form that goes on, the text that stands in for the form at its limit, or the
 * field of a form shown again after its reset, so that the field is read with what the reset
 * changed (§18 situation map, the focus table): `request()` after the action, `target` as the `ref`
 * of the element. The element may appear only after the page has read its data again; the focus
 * goes to it then, once, through `moveFocusTo`, which makes a text focusable for the moment
 * (ADR 0024).
 */
export function useFocusWhenShown<Shown extends HTMLElement>() {
  const [isRequested, setIsRequested] = useState(false);
  return {
    request: () => setIsRequested(true),
    target: (element: Shown | null) => {
      if (element !== null && isRequested) {
        moveFocusTo(element);
        setIsRequested(false);
      }
    },
  };
}

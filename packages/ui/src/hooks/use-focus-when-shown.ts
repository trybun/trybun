'use client';

import { moveFocusTo, releaseMovedFocus } from '@trybun/ui/lib/move-focus';
import { useState } from 'react';

/**
 * Moves the focus to an element once it is on the page after an action asked for it – the picker
 * of an inline add form that goes on, the text that stands in for the form at its limit, a notice
 * that replaces the control that sent it (A7: the resolution answer, the setup form), or the
 * field of the new form that follows a sent one, so that the field is read with what the new form
 * starts with (§18 situation map, the focus table): `request()` after the action, `target` as the `ref`
 * of the element. The element may appear only after the page has read its data again; the focus
 * goes to it then, once, through `moveFocusTo`, which makes a text focusable for the moment
 * (ADR 0024). A component that gives a focus handle as its `ref` instead of an element (the
 * Markdown editor, #790) is asked through the handle's own `focus()`.
 */
export function useFocusWhenShown<Shown extends HTMLElement | { focus: () => void }>() {
  const [isRequested, setIsRequested] = useState(false);
  return {
    request: () => setIsRequested(true),
    target: (element: Shown | null) => {
      if (element !== null && isRequested) {
        if (element instanceof HTMLElement) {
          moveFocusTo(element);
        } else {
          releaseMovedFocus();
          element.focus();
        }
        setIsRequested(false);
      }
    },
  };
}

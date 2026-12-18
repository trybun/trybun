'use client';

import { type RefObject, useRef } from 'react';

/**
 * Where the focus goes after a dialog's change succeeded, when the outcome lives in another
 * control than the opener (§18 situation map, the focus table): an element, or a function that
 * gives one – or moves the focus itself and gives `false`, e.g. to a text that is not focusable by
 * itself (`moveFocusTo`).
 */
export type SuccessFocus = RefObject<HTMLElement | null> | (() => HTMLElement | false | null);

/**
 * The focus of a dialog after its change: `succeeded()` when the change is done, before the dialog
 * closes; `target()` in its `finalFocus` gives the place of `successFocus` then, and `null` after
 * Cancel, Escape, a failure or when that place has left the page – the caller's default.
 */
export function useSuccessFocus(successFocus: SuccessFocus | undefined) {
  const hasSucceeded = useRef(false);
  return {
    succeeded: () => {
      hasSucceeded.current = true;
    },
    target: (): HTMLElement | false | null => {
      if (!hasSucceeded.current || successFocus === undefined) {
        return null;
      }
      const success = typeof successFocus === 'function' ? successFocus() : successFocus.current;
      return success === false || success?.isConnected === true ? success : null;
    },
  };
}

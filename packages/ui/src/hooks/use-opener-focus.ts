'use client';

import { useLayoutEffect, useRef } from 'react';

/**
 * The `finalFocus` of a dialog opened while it is rendered (#775, #719 step 4b2a): the control that
 * had the focus when the dialog opened takes it back; when that control has left the page – its
 * row was removed, its request decided – the dialog leaves the focus to the page (`false`), where
 * a list (`keepFocusInList`) or the caller places it, instead of Base UI's fallback to an older
 * element. Without a known opener, Base UI's default (`true`).
 */
export function useOpenerFocus(): () => HTMLElement | boolean {
  const opener = useRef<HTMLElement | null>(null);
  // Read before Base UI moves the focus into the dialog, which it does after the layout effects.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) {
      opener.current = active;
    }
  }, []);
  return () => {
    const control = opener.current;
    if (control === null) {
      return true;
    }
    return control.isConnected ? control : false;
  };
}

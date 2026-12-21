'use client';

import { useControlError } from '@trybun/ui/components/control-error';
import { useRef, useState } from 'react';

/** The confirmation of the last copy: its message, and the press it confirms. */
interface Copied {
  message: string;
  /** Counts the presses, so that a copy again shows – and says – its message anew. */
  press: number;
}

/**
 * A Copy button's copy to the clipboard (§18 situation map, A3; S1-22 PR 6c): `copy()` on its
 * press. A copy that succeeded shows `copiedMessage` at the button (`SavedMessage`, keyed on
 * `copied.press`), said once; it stays until the next press or until the place leaves – no timer,
 * as no message of the system disappears by itself (WCAG 2.2.1), unlike the copy buttons that
 * revert after a few seconds (Primer, GOV.UK; a recorded difference of the change
 * specification). A copy that the browser refuses shows `failedMessage` under the button
 * (`ControlError`), which says how to copy by hand. The focus stays on the button.
 */
export function useCopy({
  copiedMessage,
  failedMessage,
}: {
  copiedMessage: string;
  failedMessage: string;
}) {
  const error = useControlError();
  const presses = useRef(0);
  const [copied, setCopied] = useState<Copied | null>(null);

  const copy = (text: string) => {
    presses.current += 1;
    const press = presses.current;
    error.clear();
    setCopied(null);
    return navigator.clipboard.writeText(text).then(
      () => setCopied({ message: copiedMessage, press }),
      () => error.show(failedMessage),
    );
  };

  return { copy, copied, describedBy: error.describedBy, errorProps: error.props };
}

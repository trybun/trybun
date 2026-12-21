'use client';

import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { SavedMessage } from '@trybun/ui/components/saved-message';
import { useRef, useState } from 'react';

/**
 * A Copy button's copy to the clipboard (§18 situation map, A3; S1-22 PR 6c): `copy()` on its
 * press, `describedBy` on the button, and `CopyFeedback` with `feedback` where the outcome shows.
 * A copy that succeeded shows `copiedMessage` at the button (`SavedMessage`), said once per press;
 * it stays until the next press or until the place leaves – no timer, as no message of the system
 * disappears by itself (WCAG 2.2.1), unlike the copy buttons that revert after a few seconds
 * (Primer, GOV.UK; a recorded difference of the change specification). A copy that the browser
 * refuses shows `failedMessage` under the button (`ControlError`), which says how to copy by hand.
 * Only the outcome of the latest press shows: a slower earlier write is ignored. The focus stays on
 * the button. The messages are read at each render, so a later language shows, as
 * `SavedMessage`'s does.
 */
function useCopy({
  copiedMessage,
  failedMessage,
}: {
  copiedMessage: string;
  failedMessage: string;
}) {
  const error = useControlError();
  const presses = useRef(0);
  // The press whose copy succeeded, which keys its message so that a copy again says it anew.
  const [copiedPress, setCopiedPress] = useState<number | null>(null);

  const copy = (text: string) => {
    presses.current += 1;
    const press = presses.current;
    error.clear();
    setCopiedPress(null);
    return navigator.clipboard.writeText(text).then(
      () => {
        if (press === presses.current) {
          setCopiedPress(press);
        }
      },
      () => {
        if (press === presses.current) {
          error.show(failedMessage);
        }
      },
    );
  };

  return {
    copy,
    describedBy: error.describedBy,
    feedback: { copiedPress, copiedMessage, error: error.props },
  };
}

/**
 * The outcome of `useCopy` at its button: "Copied" beside it, or the refusal under it.
 * `errorClassName` places the error line, e.g. on its own row of a wrapping flex row.
 */
function CopyFeedback({
  copiedPress,
  copiedMessage,
  error,
  errorClassName,
}: ReturnType<typeof useCopy>['feedback'] & { errorClassName?: string }) {
  return (
    <>
      {copiedPress !== null && <SavedMessage key={copiedPress} message={copiedMessage} />}
      <ControlError {...error} className={errorClassName} />
    </>
  );
}

export { CopyFeedback, useCopy };

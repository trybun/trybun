'use client';

import { ErrorLineContent, errorLineClass } from '@trybun/ui/components/error-line';
import { announce } from '@trybun/ui/lib/announce';
import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';

/** What `ControlError` shows: the message of the last failure, or nothing. */
interface ControlErrorState {
  id: string;
  message: string | null;
  /** Counts the failures, so a failure with the same text appears – and is said – anew. */
  failure: number;
}

/**
 * The error of one control outside a form – a Remove of a row, an Add, the trigger of a menu of
 * actions (§18 situation map, A1 and A2; ADR 0030): shown after a failed attempt and cleared when
 * the next attempt starts. `describedBy` goes to the control's `aria-describedby` while the error
 * shows; a button allows neither `aria-invalid` nor `aria-errormessage` (WAI-ARIA 1.2), and React
 * Aria links its Select trigger the same way.
 */
function useControlError() {
  const id = useId();
  const failures = useRef(0);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState(0);

  const show = (text: string) => {
    failures.current += 1;
    setFailure(failures.current);
    setMessage(text);
  };
  const clear = () => setMessage(null);

  return {
    describedBy: message === null ? undefined : id,
    show,
    clear,
    props: { id, message, failure } satisfies ControlErrorState,
  };
}

type ControlErrorProps = ControlErrorState & Omit<ComponentProps<'div'>, 'children' | 'id'>;

/**
 * The error under a control (§18 situation map, A1 and A2; ADR 0030): the error line shared with
 * `FieldError`, directly after the control, so it is read after it. It is no live region – a region
 * rendered with its text is not announced reliably (ARIA22), and the page has one (`Announcer`) –
 * so it says its message once, when it appears, through `announce()`; the focus stays on the
 * control. The sibling of `SavedMessage`, the success at a control.
 */
function ControlError({ message, failure, ...props }: ControlErrorProps) {
  if (message === null) {
    return null;
  }
  return <ControlErrorLine key={failure} message={message} {...props} />;
}

function ControlErrorLine({
  id,
  message,
  className,
  ...props
}: { id: string; message: string } & Omit<ComponentProps<'div'>, 'children' | 'id'>) {
  // The message of the moment it appeared: it is said once, as the failure happened once.
  const [announcedMessage] = useState(message);
  // An error cleared before it is said is withdrawn: the next attempt has its own outcome.
  useEffect(() => announce(announcedMessage), [announcedMessage]);

  return (
    // A `div`, as the line of `FieldError`, whose text may be a list of errors.
    <div data-slot="control-error" className={errorLineClass(className)} {...props}>
      <ErrorLineContent id={id}>{message}</ErrorLineContent>
    </div>
  );
}

export { ControlError, useControlError };

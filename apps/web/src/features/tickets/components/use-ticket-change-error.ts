'use client';

import { useControlError } from '@trybun/ui/components/control-error';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { DroppedTicketChange } from '../mutations.js';

/**
 * The error of a refused choice of a ticket, under the control that made it (§18 situation map,
 * A1): `fail` shows the message – the control shows the saved value again, as the ticket is read
 * again –, `clear` removes it when the next choice starts, `describedBy` goes to the control and
 * `props` to its `ControlError`. A change dropped because one before it was refused says nothing:
 * that one has shown its message (ADR 0026).
 */
export function useTicketChoiceError() {
  const errorMessage = useErrorMessage();
  const error = useControlError();
  return {
    describedBy: error.describedBy,
    props: error.props,
    clear: error.clear,
    fail: (refusal: unknown) => {
      if (!(refusal instanceof DroppedTicketChange)) {
        error.show(errorMessage(refusal));
      }
    },
  };
}

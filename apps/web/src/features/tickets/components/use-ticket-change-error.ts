'use client';

import { toast } from '@trybun/ui/components/toast';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { DroppedTicketChange } from '../mutations.js';

/**
 * Shows the message of a refused change of a ticket as an error toast. A change dropped because one
 * before it was refused says nothing: that one has shown its message (#775).
 */
export function useShowTicketChangeError(): (error: unknown) => void {
  const errorMessage = useErrorMessage();
  return (error) => {
    if (error instanceof DroppedTicketChange) {
      return;
    }
    toast.add({ title: errorMessage(error), type: 'error' });
  };
}

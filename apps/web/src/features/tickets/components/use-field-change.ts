'use client';

import type { Ticket, UpdateTicketDto } from '@trybun/contracts/tickets';
import { undoToast } from '@trybun/ui/components/toast';
import { announce } from '@trybun/ui/lib/announce';
import { useUpdateTicket } from '../mutations.js';
import { useShowTicketChangeError } from './use-ticket-change-error.js';

/**
 * A change of a field that saves on selection (Q10): with an `inverse` a toast names the change
 * and offers **Undo**, sent with the version the change returned. Undo is a change of its
 * own with its own event; refused (`412`, `403`, `422`) it shows the message and the ticket is read
 * again (`useUpdateTicket`), and it is never retried. Changes made while one is pending wait for it
 * (#775); each call has its own outcome (`mutateAsync`), as the callbacks of `mutate()` would come
 * only for the last one.
 */
export function useFieldChange(ticket: Ticket) {
  const updateTicket = useUpdateTicket(ticket.id);
  const showError = useShowTicketChangeError();
  /**
   * Without an `inverse` nothing is shown: the field keeps the focus and shows its new value (#719
   * step 4b2a). A change whose control does not show it – the take-over by Assign to me, whose
   * focused button only changes its label – passes `announce`, as the changed name of a focused
   * button is not announced reliably (§18.5).
   */
  const apply = (
    input: UpdateTicketDto,
    inverse: UpdateTicketDto | undefined,
    title: string,
    { announce: isAnnounced = false }: { announce?: boolean } = {},
  ) =>
    void updateTicket.mutateAsync({ ticket, input }).then((updated) => {
      if (inverse !== undefined) {
        undoToast({
          title,
          onUndo: () =>
            void updateTicket.mutateAsync({ ticket: updated, input: inverse }).catch(showError),
        });
      } else if (isAnnounced) {
        announce(title);
      }
    }, showError);
  return { apply, isPending: updateTicket.isPending, variables: updateTicket.variables };
}

'use client';

import type { Ticket, UpdateTicketDto } from '@trybun/contracts/tickets';
import { toast, undoToast } from '@trybun/ui/components/toast';
import { useUpdateTicket } from '../mutations.js';
import { useShowTicketChangeError } from './use-ticket-change-error.js';

/**
 * A change of a field that saves on selection (Q10): the toast names the change and, with an
 * `inverse`, offers **Undo**, sent with the version the change returned. Undo is a change of its
 * own with its own event; refused (`412`, `403`, `422`) it shows the message and the ticket is read
 * again (`useUpdateTicket`), and it is never retried. Changes made while one is pending wait for it
 * (#775); each call has its own outcome (`mutateAsync`), as the callbacks of `mutate()` would come
 * only for the last one.
 */
export function useFieldChange(ticket: Ticket) {
  const updateTicket = useUpdateTicket(ticket.id);
  const showError = useShowTicketChangeError();
  const apply = (input: UpdateTicketDto, inverse: UpdateTicketDto | undefined, title: string) =>
    void updateTicket.mutateAsync({ ticket, input }).then(
      (updated) =>
        inverse === undefined
          ? toast.add({ title, type: 'success' })
          : undoToast({
              title,
              onUndo: () =>
                void updateTicket.mutateAsync({ ticket: updated, input: inverse }).catch(showError),
            }),
      showError,
    );
  return { apply, isPending: updateTicket.isPending, variables: updateTicket.variables };
}

'use client';

import type { Ticket, UpdateTicketDto } from '@trybun/contracts/tickets';
import { announceChange } from '@trybun/ui/components/toast';
import { useUpdateTicket } from '../mutations.js';
import { useTicketChoiceError } from './use-ticket-change-error.js';

/**
 * A change of a field that saves on selection (§18 situation map, A1 and D; ADR 0029): the field
 * shows the new value at once and keeps the focus, with no message and no Undo – the field is its
 * own way back. A refusal shows the saved value again with the error under the field (`error`,
 * cleared at the next change). Changes made while one is pending wait for it (ADR 0026); each call
 * has its own outcome (`mutateAsync`), as the callbacks of `mutate()` would come only for the last
 * one.
 */
export function useFieldChange(ticket: Ticket) {
  const updateTicket = useUpdateTicket(ticket.id);
  const error = useTicketChoiceError();
  /**
   * `outcome` is said once the change is saved, for a change whose control does not show it – the
   * take-over by Assign to me, whose focused button only changes its label (§18.5) –, through
   * `announceChange()`.
   */
  const apply = (input: UpdateTicketDto, { outcome }: { outcome?: string } = {}) => {
    error.clear();
    void updateTicket.mutateAsync({ ticket, input }).then(() => {
      if (outcome !== undefined) {
        announceChange(outcome);
      }
    }, error.fail);
  };
  return {
    apply,
    isPending: updateTicket.isPending,
    variables: updateTicket.variables,
    error,
  };
}

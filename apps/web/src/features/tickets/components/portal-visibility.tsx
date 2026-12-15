'use client';

import type { TicketResponse, TicketVisibility } from '@trybun/contracts/tickets';
import { Text } from '@trybun/ui/components/text';
import { toast } from '@trybun/ui/components/toast';
import { useTranslations } from 'next-intl';
import { useSetTicketVisibility } from '../mutations.js';
import { shownVisibility, ticketVisibilityOptions } from '../visibility.js';
import { useShowTicketChangeError } from './use-ticket-change-error.js';
import { VisibilityChoice } from './visibility-choice.js';

/**
 * The visibility of a ticket in the portal (§5.1–§5.3, S1-11): "Visible to" with the state of a
 * sharing request, and – when the ticket's `allowedActions` permit a change – the same control as
 * the form. A pending request shows **All customers**; choosing **Only me** or **My organization**
 * withdraws it. The change saves on selection with a toast; a choice made while one is pending
 * waits for it (#775).
 */
export function PortalVisibility({ ticket }: { ticket: TicketResponse }) {
  const t = useTranslations('tickets');
  const setVisibility = useSetTicketVisibility(ticket.id);
  const showError = useShowTicketChangeError();
  const options = ticketVisibilityOptions(ticket);
  const shown =
    setVisibility.isPending && setVisibility.variables.ticket.id === ticket.id
      ? setVisibility.variables.input.visibility
      : shownVisibility(ticket);

  const choose = (visibility: TicketVisibility) => {
    if (visibility === shown) {
      return;
    }
    const title =
      visibility === 'all_customers'
        ? t('visibility.requested')
        : ticket.sharingRequest === 'pending'
          ? t('visibility.withdrawn')
          : t('visibility.changed', { visibility: t(`visibilities.${visibility}`) });
    void setVisibility
      .mutateAsync({ ticket, input: { visibility } })
      .then(() => toast.add({ title, type: 'success' }), showError);
  };

  return (
    <div className="flex flex-col gap-2">
      <Text>
        {t('visibility.visibleTo', { visibility: t(`visibilities.${ticket.visibility}`) })}
      </Text>
      {ticket.sharingRequest === 'pending' && (
        <Text className="text-muted-foreground">{t('visibility.pending')}</Text>
      )}
      {ticket.sharingRequest === 'rejected' && (
        <Text className="text-muted-foreground">
          {t('visibility.rejected')}
          {ticket.visibility === 'my_organization' && ` ${t('visibility.rejectedOrganization')}`}
        </Text>
      )}
      {options.length > 1 && (
        <VisibilityChoice options={options} value={shown} onValueChange={choose} />
      )}
    </div>
  );
}

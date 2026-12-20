'use client';

import type { TicketResponse, TicketVisibility } from '@trybun/contracts/tickets';
import { ControlError } from '@trybun/ui/components/control-error';
import { Text } from '@trybun/ui/components/text';
import { announceChange } from '@trybun/ui/components/toast';
import { useTranslations } from 'next-intl';
import { useSetTicketVisibility } from '../mutations.js';
import { shownVisibility, ticketVisibilityOptions } from '../visibility.js';
import { useTicketChoiceError } from './use-ticket-change-error.js';
import { VisibilityChoice } from './visibility-choice.js';

/**
 * The visibility of a ticket in the portal (§5.1–§5.3, S1-11): "Visible to" with the state of a
 * sharing request, and – when the ticket's `allowedActions` permit a change – the same control as
 * the form. A pending request shows **All customers**; choosing **Only me** or **My organization**
 * withdraws it. The change saves on selection, and the choice and the text above it show the
 * outcome (#719 step 4b2a); a choice made while one is pending
 * waits for it (#775), and a refusal shows the saved value again with its error under the choice
 * (§18 situation map, A1).
 */
export function PortalVisibility({ ticket }: { ticket: TicketResponse }) {
  const t = useTranslations('tickets');
  const setVisibility = useSetTicketVisibility(ticket.id);
  const error = useTicketChoiceError();
  const options = ticketVisibilityOptions(ticket);
  const shown =
    setVisibility.isPending && setVisibility.variables.ticket.id === ticket.id
      ? setVisibility.variables.input.visibility
      : shownVisibility(ticket);

  const choose = (visibility: TicketVisibility) => {
    if (visibility === shown) {
      return;
    }
    // The choice keeps the focus and shows the outcome (#719 step 4b2a). A choice of All customers
    // only asks the team: the waiting text that says so appears away from the focus, so it is said,
    // after the warning that appeared with the choice – in one message, as a second would replace
    // the first in the live region (§18 situation map, question 16). The message is the outcome of
    // the change, so it goes through announceChange(), the warning with it (A2).
    error.clear();
    void setVisibility.mutateAsync({ ticket, input: { visibility } }).then(() => {
      if (visibility === 'all_customers') {
        announceChange(`${t('visibility.warning')} ${t('visibility.pending')}`);
      }
    }, error.fail);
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
        <VisibilityChoice
          options={options}
          value={shown}
          isWarningSaid={false}
          pending={setVisibility.isPending}
          describedBy={error.describedBy}
          onValueChange={choose}
        />
      )}
      <ControlError {...error.props} />
    </div>
  );
}

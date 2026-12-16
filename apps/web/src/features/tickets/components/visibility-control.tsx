'use client';

import {
  type Ticket,
  type TicketVisibility,
  ticketVisibilitySchema,
} from '@trybun/contracts/tickets';
import { Badge } from '@trybun/ui/components/badge';
import { Button } from '@trybun/ui/components/button';
import { announce } from '@trybun/ui/lib/announce';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useSetTicketVisibility } from '../mutations.js';
import { ticketVisibilityOptions } from '../visibility.js';
import { FieldPicker } from './field-picker.js';
import { LazyRefuseSharingDialog, LazyShareDialog } from './lazy-sharing-dialogs.js';
import { useShowTicketChangeError } from './use-ticket-change-error.js';

type SharingDialog = 'share' | 'approve' | 'refuse';

/**
 * The visibility of an end user's ticket in the team's field panel (§5.1–§5.3, S1-11): the
 * current value, and a select of the permitted changes from the ticket's `allowedActions`.
 * **All customers** opens the confirmation of sharing; the other values save on selection, shown by
 * the picker itself. A pending request shows the badge "Sharing requested" with **Share with all customers**
 * and **Refuse**, a refused one the badge and its reason, which only the team sees until S1-12.
 * Tickets of the team and of integrations have no visibility (Q6), so the panel leaves the field
 * out for them.
 */
export function VisibilityControl({ ticket }: { ticket: Ticket }) {
  const t = useTranslations('tickets');
  const setVisibility = useSetTicketVisibility(ticket.id);
  const showError = useShowTicketChangeError();
  const [dialog, setDialog] = useState<SharingDialog | null>(null);
  const options = ticketVisibilityOptions(ticket);
  const can = (action: Ticket['allowedActions'][number]) => ticket.allowedActions.includes(action);
  const shown =
    setVisibility.isPending && setVisibility.variables.ticket.id === ticket.id
      ? setVisibility.variables.input.visibility
      : ticket.visibility;

  const choose = (value: string) => {
    const visibility: TicketVisibility = ticketVisibilitySchema.parse(value);
    if (visibility === shown) {
      return;
    }
    if (visibility === 'all_customers') {
      setDialog('share');
      return;
    }
    // The picker keeps the focus and shows the new value: no message (#719 step 4b2a).
    void setVisibility.mutateAsync({ ticket, input: { visibility } }).catch(showError);
  };
  const close = () => setDialog(null);
  // A decided request takes its actions with it: the dialog gives the focus to the picker, which
  // shows the outcome – or, for a person who may not set the visibility, to its value – and the
  // outcome is said (#719 step 4b2a). A dialog cancelled or closed with Escape gives the focus back
  // to the control that opened it.
  const picker = useRef<HTMLButtonElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  const isDecided = useRef(false);
  const focusOutcome = () => {
    if (!isDecided.current) {
      return null;
    }
    isDecided.current = false;
    if (picker.current !== null) {
      return picker.current;
    }
    if (value.current !== null) {
      moveFocusTo(value.current);
    }
    return false;
  };
  const done = (message: string) => {
    isDecided.current = true;
    setDialog(null);
    announce(message);
  };

  return (
    <div className="flex flex-col items-start gap-2">
      {options.length > 1 ? (
        <FieldPicker
          ref={picker}
          label={t('view.fields.visibility')}
          value={shown}
          placeholder={t(`visibilities.${ticket.visibility}`)}
          groups={[
            {
              label: '',
              options: options.map((option) => ({
                value: option,
                label: t(`visibilities.${option}`),
              })),
            },
          ]}
          onValueChange={choose}
        />
      ) : (
        <span ref={value}>{t(`visibilities.${ticket.visibility}`)}</span>
      )}
      {ticket.sharingRequest === 'pending' && (
        <>
          <Badge variant="secondary">{t('visibility.sharingRequested')}</Badge>
          {(can('approve_sharing') || can('reject_sharing')) && (
            <div className="flex flex-wrap gap-2">
              {can('approve_sharing') && (
                <Button size="sm" onClick={() => setDialog('approve')}>
                  {t('visibility.share')}
                </Button>
              )}
              {can('reject_sharing') && (
                <Button size="sm" variant="outline" onClick={() => setDialog('refuse')}>
                  {t('visibility.refuse')}
                </Button>
              )}
            </div>
          )}
        </>
      )}
      {ticket.sharingRequest === 'rejected' && (
        <>
          <Badge variant="outline">{t('visibility.sharingRefused')}</Badge>
          {/* The reason is a public comment of the timeline (S1-12 Q14). */}
          <span className="text-muted-foreground">{t('visibility.refusalReasonInTimeline')}</span>
        </>
      )}
      {(dialog === 'share' || dialog === 'approve') && (
        <LazyShareDialog
          ticket={ticket}
          approve={dialog === 'approve'}
          finalFocus={focusOutcome}
          onDone={() => done(t('visibility.shared'))}
          onClose={close}
        />
      )}
      {dialog === 'refuse' && (
        <LazyRefuseSharingDialog
          ticket={ticket}
          finalFocus={focusOutcome}
          onDone={() => done(t('visibility.refused'))}
          onClose={close}
        />
      )}
    </div>
  );
}

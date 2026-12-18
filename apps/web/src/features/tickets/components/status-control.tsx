'use client';

import {
  type Ticket,
  type TicketResponse,
  type TicketStatus,
  ticketStatusSchema,
} from '@trybun/contracts/tickets';
import { ControlError } from '@trybun/ui/components/control-error';
import { toast } from '@trybun/ui/components/toast';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useChangeTicketStatus } from '../mutations.js';
import type { PickerGroup } from './field-sheet.js';
import { FieldPicker } from './field-picker.js';
import { LazyDuplicateDialog } from './lazy-duplicate-dialog.js';
import { LazyRejectDialog } from './lazy-reject-dialog.js';
import { StatusBadge } from './status-badge.js';
import { useTicketChoiceError } from './use-ticket-change-error.js';

/** The internal statuses by kind (§4.1), in the order of the main flow. */
export const STATUS_KINDS = [
  { kind: 'initial', statuses: ['new'] },
  { kind: 'active', statuses: ['triage', 'todo', 'in_progress', 'in_verification'] },
  { kind: 'paused', statuses: ['waiting_for_requester'] },
  { kind: 'terminal', statuses: ['done', 'rejected', 'duplicate'] },
] as const satisfies readonly { kind: string; statuses: readonly TicketStatus[] }[];

/** A status the control asks about in a dialog before it is set. */
type DialogStatus = 'rejected' | 'duplicate';

/** Whether a ticket waits for its requester's confirmation of the resolution (§4.3). */
function isWaitingForConfirmation(ticket: Pick<Ticket, 'status' | 'waitingReason'>): boolean {
  return ticket.status === 'waiting_for_requester' && ticket.waitingReason === 'confirmation';
}

/**
 * The internal status of a ticket in the field panel (§4.1): with `change_status` a select of the
 * nine statuses grouped by kind, otherwise text; a ticket waiting for the requester shows why.
 * `rejected` and `duplicate` open their dialog first (S1-06); a `done` that the project turns into
 * a wait for the requester's confirmation says so. A status saves on selection, without a message
 * or Undo – the picker is its own way back – and a refusal shows its error under the picker (§18
 * situation map, A1 and D; ADR 0029).
 */
export function StatusControl({ ticket }: { ticket: Ticket }) {
  const t = useTranslations('tickets');
  const changeStatus = useChangeTicketStatus(ticket.id);
  const [dialog, setDialog] = useState<DialogStatus | null>(null);
  const picker = useRef<HTMLButtonElement>(null);
  const error = useTicketChoiceError();
  const waitingReason = ticket.waitingReason !== null && (
    <span className="block text-muted-foreground">
      {t(`waitingReasons.${ticket.waitingReason}`)}
    </span>
  );

  if (!ticket.allowedActions.includes('change_status')) {
    return (
      <>
        <StatusBadge status={ticket.status} />
        {waitingReason}
      </>
    );
  }

  const shown =
    changeStatus.isPending && changeStatus.variables.input.status !== ticket.status
      ? changeStatus.variables.input.status
      : ticket.status;
  const announce = (updated: TicketResponse, requested: TicketStatus) => {
    if ('status' in updated && requested === 'done' && isWaitingForConfirmation(updated)) {
      toast.add({ title: t('status.confirmationRequested'), type: 'info' });
    }
    // Otherwise the picker, which keeps the focus, shows the new status: no message (A1).
  };

  const choose = (value: string) => {
    const status = ticketStatusSchema.parse(value);
    if (status === 'rejected' || status === 'duplicate') {
      setDialog(status);
      return;
    }
    error.clear();
    void changeStatus
      .mutateAsync({ ticket, input: { status } })
      .then((updated) => announce(updated, status), error.fail);
  };

  const groups: PickerGroup[] = STATUS_KINDS.map(({ kind, statuses }) => ({
    label: t(`status.kinds.${kind}`),
    options: statuses.map((status) => ({ value: status, label: t(`statuses.${status}`) })),
  }));
  const close = () => setDialog(null);
  // The dialog gives the focus back to the picker, which shows the new status (#719 step 4b2a).
  const done = () => setDialog(null);

  return (
    <div className="flex flex-col gap-1">
      <FieldPicker
        ref={picker}
        label={t('view.fields.status')}
        value={shown}
        placeholder={t(`statuses.${ticket.status}`)}
        groups={groups}
        pending={changeStatus.isPending}
        describedBy={error.describedBy}
        onValueChange={choose}
      />
      <ControlError {...error.props} />
      {waitingReason}
      {dialog === 'rejected' && (
        <LazyRejectDialog ticket={ticket} finalFocus={picker} onDone={done} onClose={close} />
      )}
      {dialog === 'duplicate' && (
        <LazyDuplicateDialog ticket={ticket} finalFocus={picker} onDone={done} onClose={close} />
      )}
    </div>
  );
}

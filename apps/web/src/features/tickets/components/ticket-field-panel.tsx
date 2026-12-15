'use client';

import {
  type Ticket,
  type TicketAction,
  ticketPrioritySchema,
  ticketTypeSchema,
} from '@trybun/contracts/tickets';
import { DescriptionItem, DescriptionList } from '@trybun/ui/components/description-list';
import { Section } from '@trybun/ui/components/section';
import { Timestamp } from '@trybun/ui/components/timestamp';
import { useTranslations } from 'next-intl';
import { AssigneeControl } from './assignee-control.js';
import { FieldPicker } from './field-picker.js';
import { PriorityBadge } from './priority-badge.js';
import { StatusControl } from './status-control.js';
import { useFieldChange } from './use-field-change.js';
import { VisibilityControl } from './visibility-control.js';
import { PersonName } from '../../users/components/person-name.js';

/**
 * The fields of a ticket in the team ticket view (§3.2): status with its waiting reason, assignee,
 * type ("Not set" for an end-user ticket before triage), priority, project, requester, the
 * organization only when the ticket has one (§7.3), the visibility and the sharing request of an
 * end user's ticket (`VisibilityControl`, S1-11), and the times of creation and the latest
 * change in the person's time zone (§13.1). A side panel from the `lg` breakpoint, the **Details**
 * section between the header and the description below it (Rule 9).
 *
 * The status follows `change_status` (`StatusControl`), the assignee `assign` / `assign_self`
 * (`AssigneeControl`). Type and priority
 * (`update_fields`) save on selection, then a toast offers **Undo**, which sends
 * the inverse change with the version the change returned (Q10) – except for a type that was not
 * set, which cannot be unset again. A field without its action in `allowedActions` is text; in an
 * archived project the API allows only `read`, so every field is. No field waits for a pending
 * change of the ticket: a change made meanwhile is queued behind it and sent with the version it
 * returned (#775), so the focus stays on the field that was used.
 */
export function TicketFieldPanel({ ticket }: { ticket: Ticket }) {
  const t = useTranslations('tickets');
  // One change per field, so a change of the other field never hides this one's pending value
  // (one action per mutation, §18.5).
  const typeChange = useFieldChange(ticket);
  const priorityChange = useFieldChange(ticket);
  const can = (action: TicketAction) => ticket.allowedActions.includes(action);
  // The values the person sees: the pending choice, else the ticket's. A choice's Undo returns to
  // the value shown when it was made, never to an older one in the cache (#775).
  const type = (typeChange.isPending ? typeChange.variables?.input.type : undefined) ?? ticket.type;
  const priority =
    (priorityChange.isPending ? priorityChange.variables?.input.priority : undefined) ??
    ticket.priority;
  return (
    <Section headingId="ticket-details" title={t('view.details')} className="gap-3">
      <DescriptionList>
        <DescriptionItem term={t('view.fields.status')}>
          <StatusControl ticket={ticket} />
        </DescriptionItem>
        <DescriptionItem term={t('view.fields.assignee')}>
          <AssigneeControl ticket={ticket} />
        </DescriptionItem>
        <DescriptionItem term={t('view.fields.type')}>
          {can('update_fields') ? (
            <FieldPicker
              label={t('view.fields.type')}
              value={type}
              placeholder={t('view.notSet')}
              groups={[
                {
                  label: '',
                  options: ticketTypeSchema.options.map((value) => ({
                    value,
                    label: t(`types.${value}`),
                  })),
                },
              ]}
              onValueChange={(value) => {
                const next = ticketTypeSchema.parse(value);
                typeChange.apply(
                  { type: next },
                  type === null ? undefined : { type },
                  t('view.changed.type', { type: t(`types.${next}`) }),
                );
              }}
            />
          ) : ticket.type === null ? (
            t('view.notSet')
          ) : (
            t(`types.${ticket.type}`)
          )}
        </DescriptionItem>
        <DescriptionItem term={t('view.fields.priority')}>
          {can('update_fields') ? (
            <FieldPicker
              label={t('view.fields.priority')}
              value={priority}
              placeholder={t('view.notSet')}
              groups={[
                {
                  label: '',
                  options: ticketPrioritySchema.options.map((value) => ({
                    value,
                    label: t(`priorities.${value}`),
                  })),
                },
              ]}
              onValueChange={(value) => {
                const next = ticketPrioritySchema.parse(value);
                priorityChange.apply(
                  { priority: next },
                  { priority },
                  t('view.changed.priority', { priority: t(`priorities.${next}`) }),
                );
              }}
            />
          ) : (
            <PriorityBadge priority={ticket.priority} />
          )}
        </DescriptionItem>
        <DescriptionItem term={t('view.fields.project')}>{ticket.project.name}</DescriptionItem>
        <DescriptionItem term={t('view.fields.requester')}>
          <PersonName person={ticket.requester} />
        </DescriptionItem>
        {ticket.organization !== null && (
          <DescriptionItem term={t('view.fields.organization')}>
            {ticket.organization.name}
          </DescriptionItem>
        )}
        {ticket.source === 'user' && (
          <DescriptionItem term={t('view.fields.visibility')}>
            <VisibilityControl ticket={ticket} />
          </DescriptionItem>
        )}
        <DescriptionItem term={t('view.fields.created')}>
          <Timestamp value={ticket.createdAt} />
        </DescriptionItem>
        <DescriptionItem term={t('view.fields.updated')}>
          <Timestamp value={ticket.updatedAt} />
        </DescriptionItem>
      </DescriptionList>
    </Section>
  );
}

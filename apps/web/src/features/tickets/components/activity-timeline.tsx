'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Ticket } from '@trybun/contracts/tickets';
import { Field, FieldLabel } from '@trybun/ui/components/field';
import { Section } from '@trybun/ui/components/section';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { PendingSpinner } from '@trybun/ui/components/pending-spinner';
import { Switch } from '@trybun/ui/components/switch';
import { Text } from '@trybun/ui/components/text';
import { useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { useUpdateCurrentUser } from '../../users/mutations.js';
import { currentUserQueryOptions } from '../../users/queries.js';
import { TimelineList } from '../../comments/components/timeline-list.js';
import { timelineQueryOptions } from '../../comments/queries.js';
import { ActivityEventItem } from './activity-event-item.js';
import { TimelineEvent } from '../../comments/components/timeline-event.js';
import { usePersonName } from '../../users/components/person-name.js';

/**
 * The team's timeline of a ticket (§4.5, Q13, S1-12 Q11): "{requester} opened the ticket" from its
 * creation time as the first item – no event records the creation – then the comments, internal
 * notes and events, internal and public, oldest first, 50 per page with **Show more** at the end,
 * and the comment field.
 *
 * **Hide events** is a setting of the account (Q5), so it follows the person to every device. It
 * saves on selection (§18 situation map, A1 and D): it changes at once and is never disabled, a
 * second change waits for the first (the queue of `useUpdateCurrentUser`), a spinner shows after
 * about 1 s, and a refusal returns it with its error under it. While it is on, the timeline holds
 * only the comments.
 */
export function ActivityTimeline({
  ticket,
  attachmentMaxSizeMb,
}: {
  ticket: Ticket;
  attachmentMaxSizeMb: number;
}) {
  const t = useTranslations('tickets');
  const personName = usePersonName();
  const errorMessage = useErrorMessage();
  const user = useQuery(currentUserQueryOptions(browserApiClient));
  const updateCurrentUser = useUpdateCurrentUser();
  const queryClient = useQueryClient();
  const error = useControlError();
  // The choice waiting in the queue, else the account's (#775).
  const isHidden =
    (updateCurrentUser.isPending ? updateCurrentUser.variables.hideTimelineEvents : undefined) ??
    user.data?.hideTimelineEvents === true;
  return (
    <Section
      headingId="ticket-activity"
      title={t('timeline.title')}
      className="gap-3"
      actions={
        user.data !== undefined && (
          <div className="flex flex-col items-end gap-1">
            <Field orientation="horizontal" className="w-fit">
              <Switch
                checked={isHidden}
                aria-describedby={error.describedBy}
                onCheckedChange={(checked) => {
                  error.clear();
                  updateCurrentUser.mutate(
                    { hideTimelineEvents: checked },
                    {
                      onError: (refusal) => error.show(errorMessage(refusal)),
                      // The API decides what the timeline holds with the stored setting (§4.5).
                      onSettled: () =>
                        void queryClient.invalidateQueries({
                          queryKey: timelineQueryOptions(browserApiClient, ticket.id).queryKey,
                        }),
                    },
                  );
                }}
              />
              <FieldLabel>{t('timeline.hideEvents')}</FieldLabel>
              {/* Its place is kept, so the switch never moves under the pointer. */}
              <span className="inline-flex size-icon">
                {updateCurrentUser.isPending && (
                  <PendingSpinner slot="hide-events-pending" delayed />
                )}
              </span>
            </Field>
            <ControlError {...error.props} />
          </div>
        )
      }
    >
      {isHidden && <Text className="text-muted-foreground">{t('timeline.eventsHidden')}</Text>}
      {/* The setting is prefetched with the page; the timeline waits for it. */}
      {!user.isPending && (
        <TimelineList
          ticket={ticket}
          isTeam
          attachmentMaxSizeMb={attachmentMaxSizeMb}
          opening={
            <TimelineEvent at={ticket.createdAt}>
              {t('timeline.opened', {
                person: personName(ticket.requester),
              })}
            </TimelineEvent>
          }
          // The events leave at once; the timeline is read again once the setting is stored.
          renderEvent={(event) =>
            isHidden ? null : <ActivityEventItem key={event.id} event={event} />
          }
        />
      )}
    </Section>
  );
}

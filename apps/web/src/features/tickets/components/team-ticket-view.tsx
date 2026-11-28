'use client';

import { useQuery } from '@tanstack/react-query';
import type { Ticket, TicketResponse } from '@trybun/contracts/tickets';
import { Alert, AlertDescription } from '@trybun/ui/components/alert';
import { Button } from '@trybun/ui/components/button';
import { toast } from '@trybun/ui/components/toast';
import { Identifier } from '@trybun/ui/components/identifier';
import { ArchiveIcon, CopyIcon } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { useNotFoundOnServer } from '../../app-shell/use-not-found-on-server.js';
import { TicketAttachments } from '../../attachments/components/ticket-attachments.js';
import { useTicketImageIds } from '../../attachments/use-ticket-image-ids.js';
import { projectQueryOptions } from '../../projects/queries.js';
import { ticketQueryOptions } from '../queries.js';
import { ActivityTimeline } from './activity-timeline.js';
import { TicketDescription } from './ticket-description.js';
import { TicketFieldPanel } from './ticket-field-panel.js';
import { TicketTitle } from './ticket-title.js';

/** The team's shape of a ticket response (§3.2); the API sends it to every team account. */
function isTeamTicket(ticket: TicketResponse): ticket is Ticket {
  return 'status' in ticket;
}

/**
 * A ticket in the team ticket view (§3.2, §4.5): the header with the identifier, the title and who
 * opened it when and through which source, the rendered description with its images, the
 * attachments (S1-08), the field panel and the activity timeline. The title, the description and
 * the fields change as `allowedActions` permit (S1-10 Q10). Two columns from the `lg`
 * breakpoint; below it the field panel is the **Details** section after the header (Rule 9). In
 * an archived project the API allows only reading, and the view says so (S1-01). The data is
 * prefetched on the server.
 */
export function TeamTicketView({
  identifier,
  attachmentMaxSizeMb,
}: {
  identifier: string;
  /** `TRYBUN_ATTACHMENT_MAX_SIZE_MB` of the web server (§13.3). */
  attachmentMaxSizeMb: number;
}) {
  const t = useTranslations('tickets');
  const errorMessage = useErrorMessage();
  const ticket = useQuery(ticketQueryOptions(browserApiClient, identifier));
  const project = useQuery({
    ...projectQueryOptions(browserApiClient, ticket.data?.projectId ?? ''),
    enabled: ticket.data !== undefined,
  });
  const imageIds = useTicketImageIds(ticket.data?.id ?? '', ticket.data?.description ?? '');
  // The ticket became invisible or was deleted while it was open: the page shows the not-found
  // page with its title (§18.5, #404).
  const isGone = useNotFoundOnServer(ticket.error);
  if (isGone) {
    return null;
  }
  // Only a ticket that could not be read at all is replaced by its error: a failed refetch – e.g.
  // after a refused comment – keeps the ticket on screen, with what was typed in its form (#433).
  if (ticket.isError && ticket.data === undefined) {
    return (
      <QueryErrorAlert error={ticket.error} message={errorMessage(ticket.error)} headingLevel={1} />
    );
  }
  if (ticket.data === undefined || !isTeamTicket(ticket.data)) {
    return null;
  }
  const data = ticket.data;
  return (
    <article className="flex max-w-3xl flex-col gap-6 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,48rem)_18rem] lg:items-start lg:gap-x-8">
      <TicketHeader ticket={data} />
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <TicketFieldPanel ticket={data} />
      </div>
      <div className="flex flex-col gap-6 lg:col-start-1">
        {project.data?.state === 'archived' && (
          <Alert variant="warning">
            <ArchiveIcon aria-hidden />
            <AlertDescription>{t('view.archivedBanner')}</AlertDescription>
          </Alert>
        )}
        <TicketDescription
          ticket={data}
          imageIds={imageIds}
          attachmentMaxSizeMb={attachmentMaxSizeMb}
        />
        <TicketAttachments ticketId={data.id} />
        <ActivityTimeline ticket={data} attachmentMaxSizeMb={attachmentMaxSizeMb} />
      </div>
    </article>
  );
}

/**
 * The identifier with **Copy**, the title and "{requester} opened {relative time}" with the source
 * of the ticket (§3.2). The relative time is rendered again in the browser, so the server's
 * slightly earlier text is not a hydration error.
 */
function TicketHeader({ ticket }: { ticket: Ticket }) {
  const t = useTranslations('tickets');
  const format = useFormatter();
  const now = useNow();
  const copy = () =>
    navigator.clipboard.writeText(ticket.identifier).then(
      () =>
        toast.add({
          title: t('view.identifierCopied', { identifier: ticket.identifier }),
          type: 'success',
        }),
      () => toast.add({ title: t('view.copyFailed'), type: 'error' }),
    );
  return (
    <header className="flex flex-col gap-2 lg:col-start-1">
      <div className="flex items-center gap-1">
        <p className="text-sm text-muted-foreground">
          <Identifier>{ticket.identifier}</Identifier>
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('view.copyIdentifier', { identifier: ticket.identifier })}
          onClick={() => void copy()}
        >
          <CopyIcon aria-hidden />
        </Button>
      </div>
      <TicketTitle ticket={ticket} />
      <p className="text-sm text-muted-foreground">
        {t.rich('view.opened', {
          requester: ticket.requester.displayName ?? t('deletedUser'),
          relativeTime: format.relativeTime(new Date(ticket.createdAt), now),
          time: (chunks) => (
            <time
              dateTime={ticket.createdAt}
              title={format.dateTime(new Date(ticket.createdAt), {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
              suppressHydrationWarning
            >
              {chunks}
            </time>
          ),
        })}
        {' · '}
        {t(`sources.${ticket.source}`)}
      </p>
    </header>
  );
}

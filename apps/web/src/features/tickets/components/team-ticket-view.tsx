'use client';

import { useQuery } from '@tanstack/react-query';
import type { Ticket, TicketResponse } from '@trybun/contracts/tickets';
import { ArchivedBanner } from '@trybun/ui/components/archived-banner';
import { Button } from '@trybun/ui/components/button';
import { ControlError } from '@trybun/ui/components/control-error';
import { SavedMessage } from '@trybun/ui/components/saved-message';
import { Text } from '@trybun/ui/components/text';
import { Timestamp } from '@trybun/ui/components/timestamp';
import { useCopy } from '@trybun/ui/hooks/use-copy';
import { CopyIcon } from 'lucide-react';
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
import { TicketIdentifierLine } from './ticket-identifier-line.js';
import { TicketTitle } from './ticket-title.js';
import { usePersonName } from '../../users/components/person-name.js';
import { TEAM_TICKET_VIEW_LAYOUT } from '../ticket-view-layout.js';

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
    <article className={TEAM_TICKET_VIEW_LAYOUT.grid}>
      <TicketHeader ticket={data} />
      <div className={TEAM_TICKET_VIEW_LAYOUT.aside}>
        <TicketFieldPanel ticket={data} />
      </div>
      <div className={TEAM_TICKET_VIEW_LAYOUT.content}>
        {project.data?.state === 'archived' && <ArchivedBanner title={t('view.archivedBanner')} />}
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
  const personName = usePersonName();
  const format = useFormatter();
  const now = useNow();
  const copying = useCopy({
    copiedMessage: t('view.identifierCopied', { identifier: ticket.identifier }),
    failedMessage: t('view.copyFailed'),
  });
  return (
    <header className={TEAM_TICKET_VIEW_LAYOUT.header}>
      {/* Copy says its outcome at the button: "Copied" beside it, a failure under it (A3). */}
      <div className="flex flex-wrap items-center gap-x-1">
        <TicketIdentifierLine identifier={ticket.identifier} />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('view.copyIdentifier', { identifier: ticket.identifier })}
          aria-describedby={copying.describedBy}
          onClick={() => void copying.copy(ticket.identifier)}
        >
          <CopyIcon aria-hidden />
        </Button>
        {copying.copied !== null && (
          <SavedMessage key={copying.copied.press} message={copying.copied.message} />
        )}
        <ControlError {...copying.errorProps} className="basis-full" />
      </div>
      <TicketTitle ticket={ticket} />
      <Text className="text-muted-foreground">
        {t.rich('view.opened', {
          requester: personName(ticket.requester),
          relativeTime: format.relativeTime(new Date(ticket.createdAt), now),
          time: (chunks) => (
            <Timestamp value={ticket.createdAt} relative>
              {chunks}
            </Timestamp>
          ),
        })}
        {' · '}
        {t(`sources.${ticket.source}`)}
      </Text>
    </header>
  );
}

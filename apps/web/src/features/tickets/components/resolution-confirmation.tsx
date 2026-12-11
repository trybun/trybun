'use client';

import { useQuery } from '@tanstack/react-query';
import type { ResolutionAnswer } from '@trybun/contracts/tickets';
import { Button, buttonVariants } from '@trybun/ui/components/button';
import { Heading } from '@trybun/ui/components/heading';
import { Section } from '@trybun/ui/components/section';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { portalTicketHref, resolutionConfirmationHref } from '../../portal/hrefs.js';
import { useConfirmResolution } from '../mutations.js';
import { ticketQueryOptions } from '../queries.js';
import { TicketIdentifierLine } from './ticket-identifier-line.js';
import { TextLink } from '../../app-shell/components/text-link.js';

/**
 * The confirmation page that the signed links of the e-mail open (§4.3, Q14): the question with the
 * chosen answer as one large button and the other answer as a link. Opening the page changes
 * nothing – only the press sends the answer – so link scanners of mail systems cannot answer. After
 * the answer, or when the ticket no longer waits for it, the page says so and links to the ticket.
 */
export function ResolutionConfirmation({
  identifier,
  answer,
}: {
  identifier: string;
  answer: ResolutionAnswer;
}) {
  const t = useTranslations('portal.confirmation');
  const tTicket = useTranslations('portal.ticket');
  const tQuestion = useTranslations('tickets.resolutionConfirmation');
  const errorMessage = useErrorMessage();
  const ticket = useQuery(ticketQueryOptions(browserApiClient, identifier));
  const confirmResolution = useConfirmResolution();
  if (ticket.data === undefined) {
    return null;
  }
  const isPending = ticket.data.allowedActions.includes('confirm_resolution');
  const other: ResolutionAnswer = answer === 'solved' ? 'not_solved' : 'solved';
  // The outcome of the press decides the message; the ticket read again after it no longer waits.
  const message = confirmResolution.isSuccess
    ? tTicket(`answered.${answer}`)
    : confirmResolution.isError
      ? confirmResolution.error instanceof ApiError && confirmResolution.error.status === 409
        ? t('notPending')
        : errorMessage(confirmResolution.error)
      : isPending || confirmResolution.isPending
        ? undefined
        : t('notPending');
  return (
    <div className="flex max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-1">
        <TicketIdentifierLine identifier={ticket.data.identifier} />
        <Heading level={1} className="break-words">
          {ticket.data.title}
        </Heading>
      </div>
      {message === undefined ? (
        <Section headingId="confirmation-question" title={tQuestion('question')}>
          <Button
            size="lg"
            className="w-full md:w-fit"
            pending={confirmResolution.isPending}
            pendingMessage={tQuestion('sending')}
            onClick={() => confirmResolution.mutate({ ticketId: ticket.data.id, answer })}
          >
            {tQuestion(`answers.${answer}`)}
          </Button>
          <TextLink href={resolutionConfirmationHref(identifier, other)} replace>
            {t('other', { answer: tQuestion(`answers.${other}`) })}
          </TextLink>
        </Section>
      ) : (
        <div className="flex flex-col gap-4">
          <Text role="status" variant="body-reading">
            {message}
          </Text>
          <Link
            href={portalTicketHref(identifier)}
            className={cn(buttonVariants({ variant: 'outline' }), 'w-full md:w-fit')}
          >
            {t('openTicket')}
          </Link>
        </div>
      )}
    </div>
  );
}

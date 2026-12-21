'use client';

import { useQuery } from '@tanstack/react-query';
import type { ResolutionAnswer } from '@trybun/contracts/tickets';
import { Button, buttonVariants } from '@trybun/ui/components/button';
import { ControlError } from '@trybun/ui/components/control-error';
import { Heading } from '@trybun/ui/components/heading';
import { Section } from '@trybun/ui/components/section';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { portalTicketHref, resolutionConfirmationHref } from '../../portal/hrefs.js';
import { ticketQueryOptions } from '../queries.js';
import { useResolutionAnswer } from '../use-resolution-answer.js';
import { TicketIdentifierLine } from './ticket-identifier-line.js';
import { TextLink } from '../../app-shell/components/text-link.js';

/**
 * The confirmation page that the signed links of the e-mail open (§4.3, Q14): the question with the
 * chosen answer as one large button and the other answer as a link. Opening the page changes
 * nothing – only the press sends the answer – so link scanners of mail systems cannot answer. After
 * the answer, or when the ticket no longer waits for it, the page says so and links to the ticket.
 * The outcome of the press replaces the question and takes the focus (§18 situation map, A7;
 * `useResolutionAnswer`, shared with the panel of the ticket); a ticket that no longer waits when
 * the page opens says so without moving the focus, as nothing was pressed.
 */
export function ResolutionConfirmation({
  identifier,
  answer,
}: {
  identifier: string;
  answer: ResolutionAnswer;
}) {
  const t = useTranslations('portal.confirmation');
  const tQuestion = useTranslations('tickets.resolutionConfirmation');
  const ticket = useQuery(ticketQueryOptions(browserApiClient, identifier));
  const isWaiting = ticket.data?.allowedActions.includes('confirm_resolution') ?? false;
  const {
    answer: sendAnswer,
    isPending,
    error,
    notice,
    noticeTarget,
  } = useResolutionAnswer(ticket.data?.id, isWaiting);
  if (ticket.data === undefined) {
    return null;
  }
  const other: ResolutionAnswer = answer === 'solved' ? 'not_solved' : 'solved';
  // The outcome of the press decides the message; without a press, whether the ticket still waits.
  const message = notice ?? (isWaiting || isPending ? undefined : t('notPending'));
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
          <div className="flex flex-col gap-1">
            <Button
              size="lg"
              className="w-full md:w-fit"
              aria-describedby={error.describedBy}
              pending={isPending}
              pendingMessage={tQuestion('sending')}
              onClick={() => sendAnswer(answer)}
            >
              {tQuestion(`answers.${answer}`)}
            </Button>
            <ControlError {...error.props} />
          </div>
          <TextLink href={resolutionConfirmationHref(identifier, other)} replace>
            {t('other', { answer: tQuestion(`answers.${other}`) })}
          </TextLink>
        </Section>
      ) : (
        <div className="flex flex-col gap-4">
          <Text ref={noticeTarget} variant="body-reading">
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

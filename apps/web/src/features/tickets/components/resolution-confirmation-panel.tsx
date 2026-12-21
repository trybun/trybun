'use client';

import { Button } from '@trybun/ui/components/button';
import { ControlError } from '@trybun/ui/components/control-error';
import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { useTranslations } from 'next-intl';
import { useResolutionAnswer } from '../use-resolution-answer.js';

/**
 * "Is your problem solved?" (§4.3, §4.4): the requester's two answers, each one press, full width
 * on phones. The outcome replaces the question in its place and takes the focus (§18 situation
 * map, A7; `useResolutionAnswer`), as GOV.UK's "Is this page useful?" thanks in place of its
 * question, in the words of the confirmation page. The panel stays with it until the page is left,
 * although the ticket read again no longer asks.
 */
export function ResolutionConfirmationPanel({
  ticketId,
  isWaiting,
}: {
  ticketId: string;
  /** The ticket waits for the answer (`confirm_resolution`); without it only an outcome shows. */
  isWaiting: boolean;
}) {
  const t = useTranslations('tickets.resolutionConfirmation');
  const { answer, isAnswering, isPending, error, notice, noticeTarget } = useResolutionAnswer(
    ticketId,
    isWaiting,
  );

  if (notice !== null) {
    // The question has gone, and with it the stripe that marks what waits for the answer.
    return (
      <div className="rounded-container bg-card p-4">
        <Text ref={noticeTarget} variant="body-reading">
          {notice}
        </Text>
      </div>
    );
  }
  if (!isWaiting && !isPending) {
    return null;
  }
  // Only the pressed answer is pending; the other takes no press while it is sent, but keeps the
  // focus (§18.5).
  return (
    <section
      aria-labelledby="resolution-question"
      className="flex flex-col gap-3 rounded-container border-l-4 border-warning bg-card p-4"
    >
      <Heading level={2} id="resolution-question">
        {t('question')}
      </Heading>
      <div className="flex flex-col gap-1">
        <div className="flex flex-col gap-3 md:flex-row">
          <Button
            className="w-full md:w-fit"
            disabled={isPending}
            focusableWhenDisabled
            aria-describedby={error.describedBy}
            pending={isAnswering('solved')}
            pendingMessage={t('sending')}
            onClick={() => answer('solved')}
          >
            {t('answers.solved')}
          </Button>
          <Button
            variant="outline"
            className="w-full md:w-fit"
            disabled={isPending}
            focusableWhenDisabled
            aria-describedby={error.describedBy}
            pending={isAnswering('not_solved')}
            pendingMessage={t('sending')}
            onClick={() => answer('not_solved')}
          >
            {t('answers.not_solved')}
          </Button>
        </div>
        <ControlError {...error.props} />
      </div>
    </section>
  );
}

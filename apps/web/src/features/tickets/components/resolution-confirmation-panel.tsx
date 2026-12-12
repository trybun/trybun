'use client';

import type { ResolutionAnswer } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import { Heading } from '@trybun/ui/components/heading';
import { toast } from '@trybun/ui/components/toast';
import { useTranslations } from 'next-intl';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { useConfirmResolution } from '../mutations.js';

/**
 * "Is your problem solved?" (§4.3, §4.4): the requester's two answers, each one press, full width
 * on phones. A late answer – the team or the timer answered first – shows the `409` message, and
 * the ticket is read again.
 */
export function ResolutionConfirmationPanel({ ticketId }: { ticketId: string }) {
  const t = useTranslations('tickets.resolutionConfirmation');
  const tPortal = useTranslations('portal.ticket');
  const errorMessage = useErrorMessage();
  const confirmResolution = useConfirmResolution();
  function answer(value: ResolutionAnswer) {
    confirmResolution.mutate(
      { ticketId, answer: value },
      {
        onSuccess: () => toast.add({ title: tPortal(`answered.${value}`), type: 'success' }),
        onError: (error) => toast.add({ title: errorMessage(error), type: 'error' }),
      },
    );
  }
  // Only the pressed answer is pending; the other is disabled while it is sent.
  const isAnswering = (value: ResolutionAnswer) =>
    confirmResolution.isPending && confirmResolution.variables.answer === value;
  return (
    <section
      aria-labelledby="resolution-question"
      className="flex flex-col gap-3 rounded-container border-l-4 border-warning bg-card p-4"
    >
      <Heading level={2} id="resolution-question">
        {t('question')}
      </Heading>
      <div className="flex flex-col gap-3 md:flex-row">
        <Button
          className="w-full md:w-fit"
          disabled={confirmResolution.isPending}
          pending={isAnswering('solved')}
          pendingMessage={t('sending')}
          onClick={() => answer('solved')}
        >
          {t('answers.solved')}
        </Button>
        <Button
          variant="outline"
          className="w-full md:w-fit"
          disabled={confirmResolution.isPending}
          pending={isAnswering('not_solved')}
          pendingMessage={t('sending')}
          onClick={() => answer('not_solved')}
        >
          {t('answers.not_solved')}
        </Button>
      </div>
    </section>
  );
}

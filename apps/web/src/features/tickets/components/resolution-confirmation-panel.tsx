'use client';

import type { ResolutionAnswer } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { Heading } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { useConfirmResolution } from '../mutations.js';

/**
 * "Is your problem solved?" (§4.3, §4.4): the requester's two answers, each one press, full width
 * on phones. The outcome replaces the question in its place and takes the focus (§18 situation
 * map, A7), as GOV.UK's "Is this page useful?" thanks in place of its question: the thanks for the
 * answer, or – the team or the timer answered first (`409`) – that the ticket no longer waits for
 * it, in the words of the confirmation page. The panel stays with it until the page is left,
 * although the ticket read again no longer asks. Any other failure shows under the answers
 * (`ControlError`), which stay for another press.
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
  const tPortal = useTranslations('portal');
  const errorMessage = useErrorMessage();
  const confirmResolution = useConfirmResolution();
  const error = useControlError();
  const [outcome, setOutcome] = useState<string | null>(null);
  const { request: focusOutcome, target: outcomeText } = useFocusWhenShown<HTMLParagraphElement>();

  function answer(value: ResolutionAnswer) {
    error.clear();
    confirmResolution.mutate(
      { ticketId, answer: value },
      {
        onSuccess: () => {
          setOutcome(tPortal(`ticket.answered.${value}`));
          focusOutcome();
        },
        onError: (refusal) => {
          if (refusal instanceof ApiError && refusal.status === 409) {
            setOutcome(tPortal('confirmation.notPending'));
            focusOutcome();
          } else {
            error.show(errorMessage(refusal));
          }
        },
      },
    );
  }

  if (outcome !== null) {
    // The question has gone, and with it the stripe that marks what waits for the answer.
    return (
      <div className="rounded-container bg-card p-4">
        <Text ref={outcomeText} variant="body-reading">
          {outcome}
        </Text>
      </div>
    );
  }
  if (!isWaiting) {
    return null;
  }
  // Only the pressed answer is pending; the other takes no press while it is sent, but keeps the
  // focus (§18.5).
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
      <div className="flex flex-col gap-1">
        <div className="flex flex-col gap-3 md:flex-row">
          <Button
            className="w-full md:w-fit"
            disabled={confirmResolution.isPending}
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
            disabled={confirmResolution.isPending}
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

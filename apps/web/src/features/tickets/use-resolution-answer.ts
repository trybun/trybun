'use client';

import type { ResolutionAnswer } from '@trybun/contracts/tickets';
import { useControlError } from '@trybun/ui/components/control-error';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { isFocusLost } from '@trybun/ui/lib/keep-focus-in-list';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { ApiError } from '../../lib/errors/api-error.js';
import { useErrorMessage } from '../../lib/errors/error-message.js';
import { useConfirmResolution } from './mutations.js';

/** The refusal of an answer that came too late: the team or the timer answered first. */
const NOT_PENDING = 'ticket.resolution_confirmation_not_pending';

/**
 * The press of a resolution answer (§4.3), shared by the portal's panel and the page of the e-mail
 * link: the outcome that replaces the question and takes the focus (§18 situation map, A7) – the
 * thanks for the answer, or that the ticket no longer waits for it (`409` with its code) –, and
 * any other refusal under the answers (`ControlError`), which stay for another press.
 *
 * `notice` is the text that stands in place of the question, `null` while the question stays;
 * `noticeTarget` is the ref of its element. After the person's own failed press the ticket read again may
 * no longer wait – the answer was stored though its response failed, or the team answered
 * meanwhile –: the question cannot stay, so it is the notice that the ticket no longer waits, and
 * it takes the focus that fell with the answers. While an answer is sent the question stays, also
 * when a reading in the meantime no longer offers it, so the pending answer keeps the focus.
 */
export function useResolutionAnswer(ticketId: string | undefined, isWaiting: boolean) {
  const t = useTranslations('portal');
  const errorMessage = useErrorMessage();
  const confirmResolution = useConfirmResolution();
  const error = useControlError();
  const [outcome, setOutcome] = useState<string | null>(null);
  const focus = useFocusWhenShown<HTMLElement>();
  // The stale notice takes the focus that fell with the answers, once, when it appears: a stable
  // callback, which React calls only when the element is attached.
  const focusStale = useCallback((element: HTMLElement | null) => {
    if (element !== null && isFocusLost()) {
      moveFocusTo(element);
    }
  }, []);

  function answer(value: ResolutionAnswer) {
    if (ticketId === undefined) {
      return;
    }
    error.clear();
    confirmResolution.mutate(
      { ticketId, answer: value },
      {
        onSuccess: () => {
          setOutcome(t(`ticket.answered.${value}`));
          focus.request();
        },
        onError: (refusal) => {
          if (refusal instanceof ApiError && refusal.code === NOT_PENDING) {
            setOutcome(t('confirmation.notPending'));
            focus.request();
          } else {
            error.show(errorMessage(refusal));
          }
        },
      },
    );
  }

  const isStale = outcome === null && !isWaiting && confirmResolution.isError;
  const notice = outcome ?? (isStale ? t('confirmation.notPending') : null);
  return {
    answer,
    /** The answer `value` is being sent. */
    isAnswering: (value: ResolutionAnswer) =>
      confirmResolution.isPending && confirmResolution.variables.answer === value,
    isPending: confirmResolution.isPending,
    error,
    notice,
    noticeTarget: isStale ? focusStale : focus.target,
  };
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ticketSharingRefusalReasonSchema } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { useOpenerFocus } from '@trybun/ui/hooks/use-opener-focus';
import { useTranslations } from 'next-intl';
import { useState, type RefObject } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP } from '../../../lib/errors/form-errors.js';
import {
  DroppedTicketChange,
  type TicketVersion,
  useDecideSharing,
  useSetTicketVisibility,
} from '../mutations.js';
import { LazyMarkdownEditor } from './lazy-markdown-editor.js';
import { TextLink } from '../../app-shell/components/text-link.js';

/** The element `finalFocus` names, `false` to leave the focus alone, or `null` for the default. */
function focusAfter(
  finalFocus: RefObject<HTMLElement | null> | (() => HTMLElement | false | null) | undefined,
): HTMLElement | false | null {
  if (finalFocus === undefined) {
    return null;
  }
  return typeof finalFocus === 'function' ? finalFocus() : finalFocus.current;
}

/** Closes a dialog that is open while it is rendered. */
function onOpenChangeOf(onClose: () => void) {
  return (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
}

/**
 * Sharing a ticket with all customers (§5.2): the confirmation reminds the team to check the
 * content, which becomes visible to every customer of the project – the one extra step Rule 2
 * allows for predictability. `approve` decides a pending request; otherwise the team shares a
 * `my_organization` ticket at its own initiative. Open while it is rendered.
 */
export function ShareDialog({
  ticket,
  approve,
  viewHref,
  finalFocus,
  onDone,
  onClose,
}: {
  ticket: TicketVersion;
  approve: boolean;
  /**
   * The ticket view, linked where the dialog opens without the description – in the list, so the
   * team can check and redact the content first (§5.2, S1-13 Q11).
   */
  viewHref?: string;
  /**
   * Where the focus goes when the dialog closes: the decided request's actions leave with it, so
   * the place that shows the outcome takes the focus (#719 step 4b2a). Without one – or when it
   * gives `null` (a cancelled dialog) – the control that opened the dialog, or the page when it has
   * left (`useOpenerFocus`).
   */
  finalFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | false | null);
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('tickets.visibility');
  const openerFocus = useOpenerFocus();
  const errorMessage = useErrorMessage();
  const decide = useDecideSharing(ticket.id);
  const setVisibility = useSetTicketVisibility(ticket.id);
  const [error, setError] = useState<unknown>(null);
  const isPending = decide.isPending || setVisibility.isPending;

  const share = async () => {
    // Cleared first, so a refusal again shows the message anew and focuses it (#591).
    setError(null);
    try {
      // The ticket of the latest render: after a refused change, its version is the current one.
      await (approve
        ? decide.mutateAsync({ ticket, input: {} })
        : setVisibility.mutateAsync({ ticket, input: { visibility: 'all_customers' } }));
      onDone();
    } catch (caught) {
      if (caught instanceof DroppedTicketChange) {
        // A change before it was refused and has said so; the person can save again (#775).
        return;
      }
      setError(caught);
    }
  };

  return (
    <Dialog defaultOpen onOpenChange={onOpenChangeOf(onClose)}>
      <DialogContent finalFocus={() => focusAfter(finalFocus) ?? openerFocus()}>
        <DialogHeader>
          <DialogTitle>{t('shareTitle', { identifier: ticket.identifier })}</DialogTitle>
          <DialogDescription>{t('shareDescription')}</DialogDescription>
        </DialogHeader>
        {viewHref !== undefined && (
          <TextLink href={viewHref}>
            {t('openTicketToCheck', { identifier: ticket.identifier })}
          </TextLink>
        )}
        {error !== null && <FormError>{errorMessage(error)}</FormError>}
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            {t('cancel')}
          </DialogClose>
          <Button
            type="button"
            pending={isPending}
            pendingMessage={t('sharing')}
            onClick={() => void share()}
          >
            {t('share')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const refuseSchema = z.object({ reason: ticketSharingRefusalReasonSchema });
type RefuseValues = z.infer<typeof refuseSchema>;

/**
 * Refusing a sharing request (§5.2): the reason is required – 1 to 2000 characters after
 * trimming – and stays with the team until S1-12 publishes it to the author (S1-11 Q8); the
 * visibility stays. A refusal keeps the typed reason and shows its message. Open while it is
 * rendered.
 */
export function RefuseSharingDialog({
  ticket,
  finalFocus,
  onDone,
  onClose,
}: {
  ticket: TicketVersion;
  /**
   * Where the focus goes when the dialog closes: the decided request's actions leave with it, so
   * the place that shows the outcome takes the focus (#719 step 4b2a). Without one – or when it
   * gives `null` (a cancelled dialog) – the control that opened the dialog, or the page when it has
   * left (`useOpenerFocus`).
   */
  finalFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | false | null);
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('tickets.visibility');
  const openerFocus = useOpenerFocus();
  const errorMessage = useErrorMessage();
  const decide = useDecideSharing(ticket.id);
  const form = useForm<RefuseValues>({
    resolver: zodResolver(refuseSchema, FORM_ERROR_MAP),
    defaultValues: { reason: '' },
  });

  const submit = form.handleSubmit(async ({ reason }) => {
    try {
      await decide.mutateAsync({ ticket, input: { reason } });
      onDone();
    } catch (error) {
      if (error instanceof DroppedTicketChange) {
        return;
      }
      form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
    }
  });
  const rootError = form.formState.errors.root;

  return (
    <Dialog defaultOpen onOpenChange={onOpenChangeOf(onClose)}>
      <DialogContent finalFocus={() => focusAfter(finalFocus) ?? openerFocus()}>
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('refuseTitle', { identifier: ticket.identifier })}</DialogTitle>
            <DialogDescription>{t('refuseDescription')}</DialogDescription>
          </DialogHeader>
          <Controller
            control={form.control}
            name="reason"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid}>
                <FieldLabel>{t('reason')}</FieldLabel>
                <LazyMarkdownEditor
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  // The reason becomes a comment of the timeline, UI text in the team view.
                  previewSize="compact"
                />
                <FieldError
                  errors={[
                    fieldState.error && {
                      message: errorMessage(fieldState.error.message, {
                        'string.empty': t('reasonRequired'),
                      }),
                    },
                  ]}
                />
              </Field>
            )}
          />
          {rootError !== undefined && <FormError>{errorMessage(rootError.message)}</FormError>}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              {t('cancel')}
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              pending={decide.isPending}
              pendingMessage={t('refusing')}
            >
              {t('refuse')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ticketSharingRefusalReasonSchema } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import {
  Dialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { useOpenerFocus } from '@trybun/ui/hooks/use-opener-focus';
import { type SuccessFocus, useSuccessFocus } from '@trybun/ui/hooks/use-success-focus';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useFinalRefusal } from '../../../lib/confirmation/use-held-refresh.js';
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
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { TextLink } from '../../app-shell/components/text-link.js';

/**
 * Sharing a ticket with all customers (§5.2): the confirmation reminds the team to check the
 * content, which becomes visible to every customer of the project – the one extra step Rule 2
 * allows for predictability. `approve` decides a pending request; otherwise the team shares a
 * `my_organization` ticket at its own initiative. A confirmation like any other (§18 situation map,
 * C10): a refusal stays in it. Open while it is rendered.
 */
export function ShareDialog({
  ticket,
  approve,
  viewHref,
  successFocus,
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
  successFocus?: SuccessFocus;
  /** Says the outcome; the dialog then closes through `onClose`. */
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('tickets.visibility');
  const decide = useDecideSharing(ticket.id);
  const setVisibility = useSetTicketVisibility(ticket.id);

  const share = async () => {
    // The ticket of the latest render: after a refused change, its version is the current one.
    await (approve
      ? decide.mutateAsync({ ticket, input: {} })
      : setVisibility.mutateAsync({ ticket, input: { visibility: 'all_customers' } }));
    onDone();
  };

  return (
    <LazyConfirmDialog
      title={t('shareTitle', { identifier: ticket.identifier })}
      description={t('shareDescription')}
      confirmLabel={t('share')}
      cancelLabel={t('cancel')}
      pendingMessage={t('sharing')}
      // A change before it was refused and has said so; the person can share again (#775).
      isSaidError={(error) => error instanceof DroppedTicketChange}
      {...(successFocus === undefined ? {} : { successFocus })}
      onConfirm={share}
      onClose={onClose}
    >
      {viewHref !== undefined && (
        <TextLink href={viewHref}>
          {t('openTicketToCheck', { identifier: ticket.identifier })}
        </TextLink>
      )}
    </LazyConfirmDialog>
  );
}

/** Closes a dialog that is open while it is rendered. */
function onOpenChangeOf(onClose: () => void) {
  return (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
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
  successFocus,
  onDone,
  onClose,
}: {
  ticket: TicketVersion;
  successFocus?: SuccessFocus;
  /** Says the outcome; the dialog then closes through `onClose`. */
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('tickets.visibility');
  const tUi = useTranslations('ui');
  const openerFocus = useOpenerFocus();
  const success = useSuccessFocus(successFocus);
  const errorMessage = useErrorMessage();
  const decide = useDecideSharing(ticket.id);
  // A refusal no retry can overcome – a colleague decided first – offers only Close (question 26).
  const refusal = useFinalRefusal();
  const close = () => {
    refusal.closing();
    onClose();
  };
  const form = useForm<RefuseValues>({
    resolver: zodResolver(refuseSchema, FORM_ERROR_MAP),
    defaultValues: { reason: '' },
  });

  const refuse = async ({ reason }: RefuseValues) => {
    try {
      await decide.mutateAsync({ ticket, input: { reason } });
      onDone();
      success.succeeded();
      onClose();
    } catch (error) {
      if (error instanceof DroppedTicketChange) {
        return;
      }
      refusal.refused(error);
      form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
    }
  };
  const rootError = form.formState.errors.root;

  return (
    <Dialog defaultOpen isBusy={decide.isPending} onOpenChange={onOpenChangeOf(close)}>
      <DialogContent
        // The place of the outcome after the decision (#719 step 4b2a), else the opener.
        finalFocus={() => success.target() ?? openerFocus()}
      >
        <form
          noValidate
          // `handleSubmit` in the event, as `refuse` marks the success for the focus.
          onSubmit={(event) => void form.handleSubmit(refuse)(event)}
          className="flex flex-col gap-4"
        >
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
                  ref={field.ref}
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
            <DialogCancel>{refusal.isFinal ? tUi('close') : t('cancel')}</DialogCancel>
            {!refusal.isFinal && (
              <Button
                type="submit"
                variant="destructive"
                pending={decide.isPending}
                pendingMessage={t('refusing')}
              >
                {t('refuseConfirm')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

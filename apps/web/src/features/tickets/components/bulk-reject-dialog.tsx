'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ticketRejectionReasonSchema } from '@trybun/contracts/tickets';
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
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP } from '../../../lib/errors/form-errors.js';
import { LazyMarkdownEditor } from './lazy-markdown-editor.js';

const rejectSchema = z.object({ rejectionReason: ticketRejectionReasonSchema });
type RejectValues = z.infer<typeof rejectSchema>;

/**
 * The one reason of a bulk rejection (§8.1, S1-13): the same field and limits as the rejection of
 * one ticket (S1-10's `RejectDialog`), used for every selected ticket – each publishes it as its
 * own public comment (S1-12). The bulk change of the list sends it (`onReject`): the dialog stays
 * open and pending until the request ends, and a change refused as a whole shows its error inside
 * (`FormError`), as every confirmation (§18 situation map, A and item 7). The list closes it once
 * the change is done – before its result shows – and names where the focus goes then
 * (`finalFocus`): the bar may have left with the selection. Open while it is rendered.
 */
export function BulkRejectDialog({
  count,
  isPending,
  onReject,
  onClose,
  finalFocus,
}: {
  count: number;
  /** The rejection is being sent. */
  isPending: boolean;
  /** Sends the rejection; rejects when it is refused as a whole. */
  onReject: (rejectionReason: string) => Promise<void>;
  onClose: () => void;
  finalFocus: () => HTMLElement | false | null;
}) {
  const t = useTranslations('tickets');
  const errorMessage = useErrorMessage();
  const form = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema, FORM_ERROR_MAP),
    defaultValues: { rejectionReason: '' },
  });
  const submit = form.handleSubmit(async ({ rejectionReason }) => {
    try {
      await onReject(rejectionReason);
    } catch (refusal) {
      form.setError('root', { message: refusal instanceof ApiError ? refusal.code : undefined });
    }
  });
  const rootError = form.formState.errors.root;

  return (
    <Dialog
      isBusy={isPending}
      defaultOpen
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent finalFocus={finalFocus}>
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('list.bulk.rejectTitle', { count })}</DialogTitle>
            <DialogDescription>{t('list.bulk.rejectDescription')}</DialogDescription>
          </DialogHeader>
          <Controller
            control={form.control}
            name="rejectionReason"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid}>
                <FieldLabel>{t('status.reason')}</FieldLabel>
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
                        'string.empty': t('status.reasonRequired'),
                      }),
                    },
                  ]}
                />
              </Field>
            )}
          />
          {rootError !== undefined && <FormError>{errorMessage(rootError.message)}</FormError>}
          <DialogFooter>
            <DialogCancel>{t('status.cancel')}</DialogCancel>
            <Button
              type="submit"
              variant="destructive"
              pending={isPending}
              pendingMessage={t('status.rejecting')}
            >
              {t('list.bulk.rejectConfirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

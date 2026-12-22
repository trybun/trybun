'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type TicketResponse, ticketDescriptionSchema } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import { Form } from '@trybun/ui/components/form';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { Heading } from '@trybun/ui/components/heading';
import { Markdown } from '@trybun/ui/components/markdown';
import { announceChange } from '@trybun/ui/components/toast';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { PencilIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP } from '../../../lib/errors/form-errors.js';
import { useAddTicketAttachments } from '../../attachments/mutations.js';
import { LazyAttachmentDrafts } from '../../attachments/components/lazy-attachment-drafts.js';
import { useAttachmentDrafts } from '../../attachments/use-attachment-drafts.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { DroppedTicketChange, useUpdateTicket } from '../mutations.js';
import { useUnsavedChanges } from '../../../lib/forms/use-unsaved-changes.js';
import { LazyMarkdownEditor } from './lazy-markdown-editor.js';
import { LazyRedactionDialog } from '../../comments/components/lazy-redaction-dialog.js';
import { LazyRevisionsDialog } from '../../comments/components/lazy-revisions-dialog.js';
import { EditedMark } from '../../comments/components/edited-mark.js';

const descriptionFormSchema = z.object({
  description: ticketDescriptionSchema,
  attachmentIds: z.array(z.uuid()),
});
type DescriptionValues = z.infer<typeof descriptionFormSchema>;

/**
 * The description of a ticket (§3.2): the rendered GFM with the ticket's images; with `update`,
 * **Edit** replaces it with the GFM editor and **Save** / **Cancel** – in the team view and, for
 * the requester, in the portal (S1-12 Q17). After an edit it shows "edited", which opens the
 * history for those who may read it (§6.1, Q3); the team redacts it with **Redact** (Q9).
 */
export function TicketDescription({
  ticket,
  imageIds,
  attachmentMaxSizeMb,
}: {
  ticket: TicketResponse;
  /** The available images of the ticket (`useTicketImageIds`). */
  imageIds: string[];
  /** `TRYBUN_ATTACHMENT_MAX_SIZE_MB` of the web server (§13.3). */
  attachmentMaxSizeMb: number;
}) {
  const t = useTranslations('tickets');
  const tComments = useTranslations('comments');
  const [isEditing, setIsEditing] = useState(false);
  // The focus returns to **Edit** when the editor closes (§18 situation map, the focus table).
  const { request: returnFocusToEdit, target: editButton } = useFocusWhenShown<HTMLButtonElement>();
  const [dialog, setDialog] = useState<'history' | 'redact' | null>(null);
  const canReadHistory = ticket.allowedActions.includes('read_description_revisions');
  return (
    <section aria-labelledby="ticket-description" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Heading level={2} id="ticket-description">
            {t('view.description')}
          </Heading>
          {ticket.descriptionEditedAt !== null && (
            <EditedMark onShowHistory={canReadHistory ? () => setDialog('history') : undefined} />
          )}
        </div>
        {!isEditing && (
          <div className="flex gap-2">
            {ticket.allowedActions.includes('redact_description') && (
              <Button type="button" variant="outline" onClick={() => setDialog('redact')}>
                {tComments('redact')}
              </Button>
            )}
            {ticket.allowedActions.includes('update') && (
              <Button
                ref={editButton}
                type="button"
                variant="outline"
                aria-label={t('view.editDescription')}
                onClick={() => setIsEditing(true)}
              >
                <PencilIcon aria-hidden />
                {t('view.edit')}
              </Button>
            )}
          </div>
        )}
      </div>
      {dialog === 'history' && (
        <LazyRevisionsDialog
          text={{ ticketId: ticket.id }}
          imageIds={imageIds}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'redact' && (
        <LazyRedactionDialog
          text={{ ticket }}
          imageIds={imageIds}
          onClose={() => setDialog(null)}
        />
      )}
      {isEditing ? (
        <DescriptionForm
          ticket={ticket}
          imageIds={imageIds}
          attachmentMaxSizeMb={attachmentMaxSizeMb}
          onClose={() => {
            returnFocusToEdit();
            setIsEditing(false);
          }}
        />
      ) : ticket.description === '' ? (
        <EmptyText>{t('view.noDescription')}</EmptyText>
      ) : (
        <Markdown attachmentImageIds={imageIds}>{ticket.description}</Markdown>
      )}
    </section>
  );
}

/**
 * The description in the GFM editor. With `add_attachment` files dropped, pasted or chosen in the
 * editor become drafts (S1-08), linked to the ticket when the description is saved – a ticket edit
 * links nothing itself (S1-08 Q4). A refused save keeps the typed text: a `412` shows the
 * standard conflict message (§17.2) while the ticket is read again, and **Save** then sends the
 * text with the new version. Unsaved text is not lost without a question – neither by **Cancel**
 * nor by leaving the page (Q10).
 */
function DescriptionForm({
  ticket,
  imageIds,
  attachmentMaxSizeMb,
  onClose,
}: {
  ticket: TicketResponse;
  imageIds: string[];
  attachmentMaxSizeMb: number;
  onClose: () => void;
}) {
  const t = useTranslations('tickets');
  const errorMessage = useErrorMessage();
  const updateTicket = useUpdateTicket(ticket.id);
  const addAttachments = useAddTicketAttachments();
  const form = useForm<DescriptionValues>({
    resolver: zodResolver(descriptionFormSchema, FORM_ERROR_MAP),
    defaultValues: { description: ticket.description, attachmentIds: [] },
  });
  const attachments = useAttachmentDrafts({
    form,
    textField: 'description',
    maxSizeMb: attachmentMaxSizeMb,
    ticketImageIds: imageIds,
  });
  const canAttach = ticket.allowedActions.includes('add_attachment');
  const isDirty = form.formState.isDirty;
  const leaving = useUnsavedChanges(isDirty);
  const [isDiscarding, setIsDiscarding] = useState(false);
  // A save sends the description, then the new attachments: pending from the first request to the
  // last, without the moment between them that the two mutations show (§18.5), and not during the
  // validation that `isSubmitting` covers.
  const [isSaving, setIsSaving] = useState(false);

  const submit = form.handleSubmit(async ({ description, attachmentIds }) => {
    setIsSaving(true);
    try {
      // The ticket of the latest render: after a refused save, its version is the current one.
      if (description !== ticket.description) {
        await updateTicket.mutateAsync({ ticket, input: { description } });
      }
      if (attachmentIds.length > 0) {
        await addAttachments.mutateAsync({ ticketId: ticket.id, attachmentIds });
      }
      if (description !== ticket.description || attachmentIds.length > 0) {
        // Shown below its heading, away from the focus that returns to Edit (A4).
        announceChange(t('view.descriptionSaved'));
      }
      onClose();
    } catch (error) {
      if (error instanceof DroppedTicketChange) {
        // A change before it was refused and has said so; the person can save again (#775).
        return;
      }
      form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
    } finally {
      setIsSaving(false);
    }
  });
  const rootError = form.formState.errors.root;

  return (
    <Form
      isBusy={isSaving}
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-3"
    >
      <Controller
        control={form.control}
        name="description"
        render={({ field, fieldState }) => (
          <Field invalid={fieldState.invalid}>
            <FieldLabel className="sr-only">{t('view.description')}</FieldLabel>
            <LazyMarkdownEditor
              ref={field.ref}
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              invalid={fieldState.invalid}
              {...(canAttach ? attachments.editorProps : {})}
            />
            <FieldError
              errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
            />
          </Field>
        )}
      />
      {canAttach && (
        <LazyAttachmentDrafts
          drafts={attachments.drafts}
          onRemove={attachments.removeDraft}
          onEmpty={() => form.setFocus('description')}
        />
      )}
      {rootError !== undefined && <FormError>{errorMessage(rootError.message)}</FormError>}
      <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <Button
          type="button"
          variant="outline"
          className="w-full md:w-fit"
          // As Cancel of a dialog: no way back once the change is on its way (question 22 of the
          // situation map).
          disabled={isSaving}
          focusableWhenDisabled
          onClick={() => (isDirty ? setIsDiscarding(true) : onClose())}
        >
          {t('view.cancel')}
        </Button>
        <Button
          type="submit"
          className="w-full md:w-fit"
          disabled={attachments.isUploading}
          pending={isSaving}
          pendingMessage={t('view.saving')}
        >
          {t('view.save')}
        </Button>
      </div>
      {(isDiscarding || leaving.isAsking) && (
        <LazyConfirmDialog
          title={t('view.discard.title')}
          description={t('view.discard.description')}
          confirmLabel={t('view.discard.confirm')}
          cancelLabel={t('view.discard.cancel')}
          isDestructive
          onConfirm={() => {
            if (isDiscarding) {
              setIsDiscarding(false);
              onClose();
            } else {
              leaving.leave();
            }
          }}
          onClose={() => {
            setIsDiscarding(false);
            leaving.stay();
          }}
        />
      )}
    </Form>
  );
}

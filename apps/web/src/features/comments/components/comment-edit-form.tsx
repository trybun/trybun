'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type CommentResponse, commentBodySchema } from '@trybun/contracts/comments';
import { Button } from '@trybun/ui/components/button';
import { Form } from '@trybun/ui/components/form';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import type { MarkdownProps } from '@trybun/ui/components/markdown';
import { announceChange } from '@trybun/ui/components/toast';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { useUnsavedChanges } from '../../../lib/forms/use-unsaved-changes.js';
import { LazyAttachmentDrafts } from '../../attachments/components/lazy-attachment-drafts.js';
import { useAttachmentDrafts } from '../../attachments/use-attachment-drafts.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { LazyMarkdownEditor } from '../../tickets/components/lazy-markdown-editor.js';
import { commentTextKind } from '../comment-text-kind.js';
import { useUpdateComment } from '../mutations.js';
import { useCommentBodyError } from '../use-comment-body-error.js';
import { useMentionSearch } from '../use-mention-search.js';
import { useMentionedPeople } from '../use-mentioned-people.js';

const editFormSchema = z.object({ body: commentBodySchema, attachmentIds: z.array(z.uuid()) });
type EditValues = z.infer<typeof editFormSchema>;

/**
 * The own comment in the GFM editor (§6.1): **Save** keeps the replaced text as a revision, and
 * the comment shows "edited". A refused save keeps the typed text – a `412` shows the standard
 * conflict message (§17.2) while the timeline is read again. Unsaved text is not lost without a
 * question.
 */
export function CommentEditForm({
  comment,
  textSize,
  imageIds,
  attachmentMaxSizeMb,
  onClose,
}: {
  comment: CommentResponse;
  /** The size the comment is shown at, for the preview. */
  textSize: MarkdownProps['size'];
  imageIds: readonly string[];
  attachmentMaxSizeMb: number;
  onClose: () => void;
}) {
  const t = useTranslations('comments');
  const errorMessage = useErrorMessage();
  const updateComment = useUpdateComment();
  // The editor closes after the success: the form is sent until it has.
  const isSending = updateComment.isPending || updateComment.isSuccess;
  const mentions = useMentionedPeople(comment.mentions);
  const kind = 'kind' in comment ? comment.kind : 'public';
  const textKind = commentTextKind(comment);
  const bodyErrorMessage = useCommentBodyError(textKind);
  const mentionSearch = useMentionSearch(comment.ticketId, kind);
  const form = useForm<EditValues>({
    resolver: zodResolver(editFormSchema, FORM_ERROR_MAP),
    defaultValues: { body: comment.body, attachmentIds: [] },
  });
  const attachments = useAttachmentDrafts({
    form,
    textField: 'body',
    maxSizeMb: attachmentMaxSizeMb,
    ticketImageIds: imageIds,
  });
  const isDirty = form.formState.isDirty;
  const leaving = useUnsavedChanges(isDirty);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const submit = form.handleSubmit(async (values) => {
    // Nothing changed: the editor closes without a request or a message, as the title's does.
    if (!isDirty) {
      onClose();
      return;
    }
    try {
      await updateComment.mutateAsync({ comment, input: values });
      // Shown in the comment, away from the focus that returns to its menu (A4).
      announceChange(t(`saved.${textKind}`));
      onClose();
    } catch (error) {
      // A refused mention points at the text (§17.2): shown under the field.
      const bodyError = (error instanceof ApiError ? fieldErrorsOf(error) : []).find(
        ({ field }) => field === 'body',
      );
      if (bodyError === undefined) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      } else {
        form.setError('body', { message: bodyError.code }, { shouldFocus: true });
      }
    }
  });
  const rootError = form.formState.errors.root;
  return (
    <Form
      isBusy={isSending}
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-3"
    >
      <Controller
        control={form.control}
        name="body"
        render={({ field, fieldState }) => (
          <Field invalid={fieldState.invalid}>
            <FieldLabel className="sr-only">{t(`editLabel.${textKind}`)}</FieldLabel>
            <LazyMarkdownEditor
              ref={field.ref}
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              invalid={fieldState.invalid}
              mentions={mentions}
              onMentionSearch={mentionSearch}
              previewSize={textSize}
              {...attachments.editorProps}
            />
            <FieldError
              errors={[
                fieldState.error && {
                  message: bodyErrorMessage(fieldState.error.message),
                },
              ]}
            />
          </Field>
        )}
      />
      <LazyAttachmentDrafts
        drafts={attachments.drafts}
        onRemove={attachments.removeDraft}
        onEmpty={() => form.setFocus('body')}
      />
      {rootError !== undefined && <FormError>{errorMessage(rootError.message)}</FormError>}
      <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <Button
          type="button"
          variant="outline"
          className="w-full md:w-fit"
          // As Cancel of a dialog: no way back once the change is on its way (question 22 of the
          // situation map).
          disabled={isSending}
          focusableWhenDisabled
          onClick={() => (isDirty ? setIsDiscarding(true) : onClose())}
        >
          {t('cancel')}
        </Button>
        <Button
          type="submit"
          className="w-full md:w-fit"
          disabled={attachments.isUploading}
          pending={isSending}
          pendingMessage={t('saving')}
        >
          {t('save')}
        </Button>
      </div>
      {(isDiscarding || leaving.isAsking) && (
        <LazyConfirmDialog
          title={t('discard.title')}
          description={t('discard.description')}
          confirmLabel={t('discard.confirm')}
          cancelLabel={t('discard.cancel')}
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

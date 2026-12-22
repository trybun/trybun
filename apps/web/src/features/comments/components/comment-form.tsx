'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type CommentKind, commentBodySchema, commentKindSchema } from '@trybun/contracts/comments';
import type { TicketResponse } from '@trybun/contracts/tickets';
import { Button, buttonVariants } from '@trybun/ui/components/button';
import { Form } from '@trybun/ui/components/form';
import type { MarkdownEditorHandle } from '@trybun/ui/components/markdown-editor';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
  FormError,
} from '@trybun/ui/components/field';
import { RadioGroup, RadioGroupItem } from '@trybun/ui/components/radio-group';
import { cn } from '@trybun/ui/lib/utils';
import { Text } from '@trybun/ui/components/text';
import { announceChange } from '@trybun/ui/components/toast';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { LockIcon } from 'lucide-react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { useUnsavedChanges } from '../../../lib/forms/use-unsaved-changes.js';
import { LazyAttachmentDrafts } from '../../attachments/components/lazy-attachment-drafts.js';
import { useAttachmentDrafts } from '../../attachments/use-attachment-drafts.js';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { newTicketHref } from '../../portal/hrefs.js';
import { projectQueryOptions } from '../../projects/queries.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { LazyMarkdownEditor } from '../../tickets/components/lazy-markdown-editor.js';
import { draftTextKind } from '../comment-text-kind.js';
import { useAddComment } from '../mutations.js';
import { useCommentBodyError } from '../use-comment-body-error.js';
import { useMentionSearch } from '../use-mention-search.js';

const commentFormSchema = z.object({
  kind: commentKindSchema,
  body: commentBodySchema,
  attachmentIds: z.array(z.uuid()),
});
type CommentValues = z.infer<typeof commentFormSchema>;

/**
 * The comment field at the end of a ticket's timeline (§6.1, S1-12 Q17). For the team a switch
 * chooses between **Internal note** – preselected on every new form, so a technical discussion
 * never reaches the customer by accident – and **Public comment**, with a hint who will see it,
 * built from the ticket's visibility (§5.2); the submit button names the kind. In internal mode the
 * form has the note's background, a lock icon and the label, so colour is never the only signal.
 * An end user's comment is always public. Typing `@` suggests the people the comment may mention.
 * Without `add_comment` on a closed ticket the portal offers **Create a new ticket** (§4.3).
 */
export function CommentForm({
  ticket,
  isTeam,
  imageIds,
  attachmentMaxSizeMb,
}: {
  ticket: TicketResponse;
  isTeam: boolean;
  imageIds: readonly string[];
  attachmentMaxSizeMb: number;
}) {
  const t = useTranslations('comments');
  // The state of the project, prefetched with the page; `404` when the requester lost access.
  const project = useQuery(projectQueryOptions(browserApiClient, ticket.projectId));
  if (!ticket.allowedActions.includes('add_comment')) {
    // Nobody comments in an archived project, which the view's banner says already; no new
    // ticket can be created there either.
    // Only in an active project the requester reads: otherwise no new ticket can be created there.
    return isTeam || project.data?.state !== 'active' ? null : (
      <div className="flex flex-col gap-2 rounded-container border border-border p-3">
        <Text className="text-muted-foreground">{t('closed')}</Text>
        <Link
          href={newTicketHref(ticket.projectId)}
          className={cn(buttonVariants({ variant: 'outline' }), 'w-full md:w-fit')}
        >
          {t('createNewTicket')}
        </Link>
      </div>
    );
  }
  return (
    <NewCommentForm
      ticket={ticket}
      isTeam={isTeam}
      imageIds={imageIds}
      attachmentMaxSizeMb={attachmentMaxSizeMb}
    />
  );
}

interface NewCommentFormProps {
  ticket: TicketResponse;
  isTeam: boolean;
  imageIds: readonly string[];
  attachmentMaxSizeMb: number;
}

/**
 * The form of one comment after another: a sent comment gives a new form, by its `key`, so nothing
 * of the sent one stays – its files, which belong to the comment now, its text and its kind (the
 * internal note is preselected again, §6.1) – and its editor starts on the Write tab, as GitHub's:
 * a comment sent from the Preview tab would leave the field hidden.
 */
function NewCommentForm(props: NewCommentFormProps) {
  const [sentCount, setSentCount] = useState(0);
  const { request: focusField, target: field } = useFocusWhenShown<MarkdownEditorHandle>();
  return (
    <SingleCommentForm
      key={sentCount}
      {...props}
      fieldRef={field}
      onSent={() => {
        setSentCount((count) => count + 1);
        // The focus waits in the field to write the next one, as after any inline add (open question
        // 3 of the situation map) – the field of the new form, so its label says the kind the form
        // starts with.
        focusField();
      }}
    />
  );
}

function SingleCommentForm({
  ticket,
  isTeam,
  imageIds,
  attachmentMaxSizeMb,
  fieldRef,
  onSent,
}: NewCommentFormProps & {
  fieldRef: (field: MarkdownEditorHandle | null) => void;
  onSent: () => void;
}) {
  const t = useTranslations('comments');
  const errorMessage = useErrorMessage();
  const addComment = useAddComment();
  // A new form takes the place of this one after the success: this one is sent until it has.
  const isSending = addComment.isPending || addComment.isSuccess;
  const canAddNote = isTeam && ticket.allowedActions.includes('add_internal_note');
  const initialKind: CommentKind = canAddNote ? 'internal' : 'public';
  const form = useForm<CommentValues>({
    resolver: zodResolver(commentFormSchema, FORM_ERROR_MAP),
    defaultValues: { kind: initialKind, body: '', attachmentIds: [] },
  });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const mentionSearch = useMentionSearch(ticket.id, kind);
  const attachments = useAttachmentDrafts({
    form,
    textField: 'body',
    maxSizeMb: attachmentMaxSizeMb,
    ticketImageIds: imageIds,
  });
  const canAttach = ticket.allowedActions.includes('add_attachment') || !isTeam;
  const isDirty = form.formState.dirtyFields.body === true;
  const leaving = useUnsavedChanges(isDirty);
  const isNote = kind === 'internal';
  const textKind = draftTextKind(kind, isTeam);
  const bodyErrorMessage = useCommentBodyError(textKind);

  const submit = form.handleSubmit(async (values) => {
    try {
      await addComment.mutateAsync({ ticketId: ticket.id, input: values });
      // Shown at the end of the timeline, away from the form (A2); named by its kind (§6.1).
      announceChange(t(`added.${draftTextKind(values.kind, isTeam)}`));
      onSent();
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
      className={cn(
        'flex flex-col gap-3 rounded-container border p-3',
        isNote ? 'border-warning-border bg-warning-subtle' : 'border-border',
      )}
    >
      {canAddNote && (
        <Controller
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FieldSet>
              <FieldLegend variant="label">{t('kindLabel')}</FieldLegend>
              <RadioGroup
                className="grid-cols-1 gap-2 md:grid-cols-2"
                value={field.value}
                onValueChange={(next) => field.onChange(commentKindSchema.parse(next))}
              >
                {(['internal', 'public'] as const).map((option) => (
                  <FieldLabel key={option}>
                    <Field orientation="horizontal">
                      <RadioGroupItem value={option} />
                      <FieldTitle>
                        {option === 'internal' && <LockIcon aria-hidden className="size-icon" />}
                        {t(`kinds.${option}`)}
                      </FieldTitle>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </FieldSet>
          )}
        />
      )}
      {isTeam && kind === 'public' && (
        <Text className="text-muted-foreground">
          {ticket.visibility === 'my_organization'
            ? t('audience.my_organization', { organization: organizationNameOf(ticket) })
            : t(`audience.${ticket.visibility}`)}
        </Text>
      )}
      <Controller
        control={form.control}
        name="body"
        render={({ field, fieldState }) => (
          <Field invalid={fieldState.invalid}>
            <FieldLabel className={canAddNote ? 'sr-only' : undefined}>
              {isTeam ? t(`kinds.${kind}`) : t('commentLabel')}
            </FieldLabel>
            <LazyMarkdownEditor
              ref={(element: MarkdownEditorHandle | null) => {
                field.ref(element);
                fieldRef(element);
              }}
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              invalid={fieldState.invalid}
              onMentionSearch={mentionSearch}
              // A comment is UI text in the team view and reading text in the portal.
              previewSize={isTeam ? 'compact' : 'reading'}
              {...(canAttach ? attachments.editorProps : {})}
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
      {canAttach && (
        <LazyAttachmentDrafts
          drafts={attachments.drafts}
          onRemove={attachments.removeDraft}
          onEmpty={() => form.setFocus('body')}
        />
      )}
      {rootError !== undefined && <FormError>{errorMessage(rootError.message)}</FormError>}
      <div className="flex justify-end">
        <Button
          type="submit"
          className="w-full md:w-fit"
          disabled={attachments.isUploading}
          pending={isSending}
          pendingMessage={t('sending')}
        >
          {!isTeam ? t('submit') : isNote ? t('submitInternal') : t('submitPublic')}
        </Button>
      </div>
      {leaving.isAsking && (
        <LazyConfirmDialog
          title={t('discard.title')}
          description={t('discard.description')}
          confirmLabel={t('discard.confirm')}
          cancelLabel={t('discard.cancel')}
          isDestructive
          onConfirm={leaving.leave}
          onClose={leaving.stay}
        />
      )}
    </Form>
  );
}

/** The organization of a ticket as the team's response names it (§5.2). */
function organizationNameOf(ticket: TicketResponse): string {
  return 'organization' in ticket ? (ticket.organization?.name ?? '') : '';
}

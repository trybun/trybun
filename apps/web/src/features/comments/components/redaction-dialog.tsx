'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { CommentResponse } from '@trybun/contracts/comments';
import type { TicketResponse } from '@trybun/contracts/tickets';
import { Alert, AlertDescription } from '@trybun/ui/components/alert';
import { Button } from '@trybun/ui/components/button';
import { Checkbox } from '@trybun/ui/components/checkbox';
import {
  Dialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Field, FieldLabel, FieldLegend, FieldSet, FormError } from '@trybun/ui/components/field';
import { Text } from '@trybun/ui/components/text';
import { DATE_TIME } from '@trybun/ui/components/timestamp';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { TriangleAlertIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useFinalRefusal } from '../../../lib/confirmation/use-held-refresh.js';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { LazyMarkdownEditor } from '../../tickets/components/lazy-markdown-editor.js';
import { useRedactComment, useRedactDescription } from '../mutations.js';
import { commentRevisionsQueryOptions, descriptionRevisionsQueryOptions } from '../queries.js';
import { usePersonName } from '../../users/components/person-name.js';

/** The text to redact: a comment or a ticket's description. */
export type RedactedText = { comment: CommentResponse } | { ticket: TicketResponse };

/**
 * Redaction (§6.1, §13.2, S1-12 Q9): the editor prefilled with the current text, which is replaced
 * and never kept, and the earlier versions as checkboxes – all checked, so with the default no
 * copy of the earlier text remains. The dialog warns that this cannot be undone, and that e-mails
 * already sent and backups keep the earlier text. A stale version is refused with `412`. The
 * loading status of the versions and their error with **Try again** stand in the dialog, which a
 * reload would close with the text typed (#620, #719 step 3b); a successful **Try again** takes
 * the focus to the checkbox of the first version.
 */
export function RedactionDialog({
  text,
  imageIds,
  onClose,
}: {
  text: RedactedText;
  imageIds: readonly string[];
  onClose: () => void;
}) {
  const t = useTranslations('comments');
  const tUi = useTranslations('ui');
  // A refusal no retry can overcome offers only Close (§18 situation map, question 26).
  const refusal = useFinalRefusal();
  const personName = usePersonName();
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const redactComment = useRedactComment();
  const redactDescription = useRedactDescription();
  const [body, setBody] = useState('comment' in text ? text.comment.body : text.ticket.description);
  // The dialog names what it redacts: the description, or the comment by its kind (§6.1). Only the
  // team redacts, and a comment without a kind is public.
  const redactedKind = !('comment' in text)
    ? 'description'
    : 'kind' in text.comment
      ? text.comment.kind
      : 'public';
  const options =
    'comment' in text
      ? commentRevisionsQueryOptions(browserApiClient, text.comment.id)
      : descriptionRevisionsQueryOptions(browserApiClient, text.ticket.id);
  const revisions = useInfiniteQuery(options);
  const items = revisions.data?.pages.flatMap((page) => page.items) ?? [];
  const list = useRef<HTMLFieldSetElement>(null);
  // Every earlier version is preselected (Q9); the person may keep some.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  // A refusal, with its code when the API gave one: a failure without one still shows the
  // generic message.
  const [error, setError] = useState<{ code: string | undefined } | null>(null);
  const isPending = redactComment.isPending || redactDescription.isPending;
  const isCommentEmpty = 'comment' in text && body.trim() === '';

  const submit = async () => {
    const purgeRevisionIds = items.map(({ id }) => id).filter((id) => !kept.has(id));
    // Cleared first, so a refusal again shows the message anew and focuses it (#591).
    setError(null);
    try {
      if ('comment' in text) {
        await redactComment.mutateAsync({
          comment: text.comment,
          input: { body, purgeRevisionIds },
        });
      } else {
        await redactDescription.mutateAsync({
          ticket: text.ticket,
          input: { description: body, purgeRevisionIds },
        });
      }
      onClose();
    } catch (cause) {
      refusal.refused(cause);
      setError({ code: cause instanceof ApiError ? cause.code : undefined });
    }
  };

  return (
    <Dialog
      isBusy={isPending}
      defaultOpen
      onOpenChange={(open) => {
        if (!open) {
          refusal.closing();
          onClose();
        }
      }}
    >
      <DialogContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>{t(`redaction.title.${redactedKind}`)}</DialogTitle>
            <DialogDescription>{t('redaction.description')}</DialogDescription>
          </DialogHeader>
          <Alert variant="warning">
            <TriangleAlertIcon aria-hidden />
            <AlertDescription>{t('redaction.warning')}</AlertDescription>
          </Alert>
          <Field invalid={isCommentEmpty}>
            <FieldLabel>{t('redaction.text')}</FieldLabel>
            <LazyMarkdownEditor
              value={body}
              onValueChange={setBody}
              invalid={isCommentEmpty}
              attachmentImageIds={imageIds}
              // Only the team redacts: its comments are UI text, a description is reading text.
              previewSize={'comment' in text ? 'compact' : 'reading'}
            />
          </Field>
          {/* Every earlier version must be listed before a redaction, so the default selection
              leaves no copy (Q9). */}
          <InfiniteListState
            query={revisions}
            queryKey={options.queryKey}
            loadingText={t('history.loading')}
            errorMessage={errorMessage}
            headingLevel={3}
            empty={<EmptyText>{t('history.empty')}</EmptyText>}
            loadMoreText={<Text className="text-muted-foreground">{t('redaction.loadAll')}</Text>}
            list={list}
          >
            {(versions) => (
              <FieldSet ref={list} className="gap-2">
                <FieldLegend variant="label" className="mb-2">
                  {t('redaction.versions')}
                </FieldLegend>
                {versions.map((revision) => (
                  <Field key={revision.id} orientation="horizontal">
                    <Checkbox
                      {...loadMoreItem(revision.id)}
                      checked={!kept.has(revision.id)}
                      onCheckedChange={(checked) =>
                        setKept((current) => {
                          const next = new Set(current);
                          if (checked) {
                            next.delete(revision.id);
                          } else {
                            next.add(revision.id);
                          }
                          return next;
                        })
                      }
                    />
                    <FieldLabel className="font-normal">
                      {t('history.writtenBy', {
                        person: personName(revision.author),
                        time: format.dateTime(new Date(revision.writtenAt), DATE_TIME),
                      })}
                    </FieldLabel>
                  </Field>
                ))}
              </FieldSet>
            )}
          </InfiniteListState>
          {error !== null && <FormError>{errorMessage(error.code)}</FormError>}
          <DialogFooter>
            <DialogCancel>{refusal.isFinal ? tUi('close') : t('cancel')}</DialogCancel>
            {!refusal.isFinal && (
              <Button
                type="submit"
                variant="destructive"
                pending={isPending}
                pendingMessage={t('redaction.redacting')}
                disabled={
                  isCommentEmpty ||
                  !revisions.isSuccess ||
                  revisions.hasNextPage ||
                  revisions.isFetchingNextPage
                }
              >
                {t(`redaction.confirm.${redactedKind}`)}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

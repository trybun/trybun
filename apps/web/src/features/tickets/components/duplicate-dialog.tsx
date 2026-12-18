'use client';

import { useQuery } from '@tanstack/react-query';
import { type Ticket, ticketIdentifierSchema } from '@trybun/contracts/tickets';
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FormError,
} from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useRef, useState, type RefObject } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useFinalRefusal } from '../../../lib/confirmation/use-held-refresh.js';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorRetry } from '../../app-shell/components/query-error-retry.js';
import { useQueryRetry } from '../../app-shell/use-query-retry.js';
import { DroppedTicketChange, useChangeTicketStatus } from '../mutations.js';
import { projectTicketQueryOptions } from '../queries.js';

/** The errors of the original that belong to its field (S1-06). */
const ORIGINAL_ERRORS = new Set(['ticket.duplicate_of_self', 'ticket.duplicate_other_project']);

/**
 * The identifier the person means: upper case, and a bare number in the ticket's own project
 * (`7` → `ERP-7`), so the shortest input works (Rule 2).
 */
function identifierOf(text: string, projectKey: string): string {
  const typed = text.trim().toUpperCase();
  return /^[1-9][0-9]*$/.test(typed) ? `${projectKey}-${typed}` : typed;
}

/**
 * Marking a ticket as a duplicate (§3.5, §4.3): the **Original ticket** takes an identifier of the
 * same project, resolved with the list of the project's tickets and shown with its title before
 * the move is confirmed, then sent as `duplicateOfTicketId`. The errors of S1-06 – the ticket
 * itself, another project – appear on the field. Open while it is rendered; the move is confirmed
 * here, so it has no Undo (Q10). A failed lookup of the original shows its error with **Try again**
 * (#471), never a field that seems to wait. A search by title comes with S2-03.
 */
export function DuplicateDialog({
  ticket,
  onDone,
  finalFocus,
  onClose,
}: {
  ticket: Ticket;
  /** After the ticket is marked as a duplicate. */
  onDone: () => void;
  onClose: () => void;
  /** Where the focus goes when the dialog closes: the status picker that shows the outcome. */
  finalFocus?: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations('tickets.status');
  const tUi = useTranslations('ui');
  // A refusal no retry can overcome offers only Close (§18 situation map, question 26).
  const refusal = useFinalRefusal();
  const errorMessage = useErrorMessage();
  const changeStatus = useChangeTicketStatus(ticket.id);
  const [text, setText] = useState('');
  const [error, setError] = useState<{ code: string | undefined; isField: boolean } | null>(null);
  // A refusal of the original moves focus to its field, which reads the error (#591).
  const input = useRef<HTMLInputElement>(null);
  const identifier = useDeferredValue(identifierOf(text, ticket.project.key));
  const isIdentifier = ticketIdentifierSchema.safeParse(identifier).success;
  const originalOptions = projectTicketQueryOptions(browserApiClient, ticket.projectId, identifier);
  const original = useQuery({ ...originalOptions, enabled: isIdentifier });
  const originalRead = useQueryRetry(original, originalOptions.queryKey);
  const found = isIdentifier ? original.data : undefined;
  const isNotFound = isIdentifier && original.isSuccess && original.data === null;
  const fieldError =
    error?.isField === true
      ? errorMessage(error.code)
      : isNotFound
        ? t('originalNotFound', { identifier })
        : text.trim() !== '' && !isIdentifier
          ? t('originalInvalid')
          : undefined;

  const confirm = async () => {
    if (found === undefined || found === null) {
      return;
    }
    setError(null);
    try {
      // The ticket of the latest render: after a refused change, its version is the current one.
      await changeStatus.mutateAsync({
        ticket,
        input: { status: 'duplicate', duplicateOfTicketId: found.id },
      });
      onDone();
    } catch (caught) {
      if (caught instanceof DroppedTicketChange) {
        // A change before it was refused and has said so; the person can save again (#775).
        return;
      }
      refusal.refused(caught);
      const code = caught instanceof ApiError ? caught.code : undefined;
      const isField = code !== undefined && ORIGINAL_ERRORS.has(code);
      setError({ code, isField });
      if (isField) {
        input.current?.focus();
      }
    }
  };

  return (
    <Dialog
      isBusy={changeStatus.isPending}
      defaultOpen
      onOpenChange={(open) => {
        if (!open) {
          refusal.closing();
          onClose();
        }
      }}
    >
      <DialogContent {...(finalFocus === undefined ? {} : { finalFocus })}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void confirm();
          }}
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>{t('duplicateTitle', { identifier: ticket.identifier })}</DialogTitle>
            <DialogDescription>{t('duplicateDescription')}</DialogDescription>
          </DialogHeader>
          <Field invalid={fieldError !== undefined}>
            <FieldLabel>{t('original')}</FieldLabel>
            <Input
              ref={input}
              value={text}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={`${ticket.project.key}-7`}
              className="tabular-nums"
              onChange={(event) => {
                setText(event.target.value);
                setError(null);
              }}
            />
            {found !== undefined && found !== null && (
              <FieldDescription>
                {t('originalFound', { identifier: found.identifier, title: found.title })}
              </FieldDescription>
            )}
            <FieldError errors={[fieldError === undefined ? undefined : { message: fieldError }]} />
          </Field>
          {isIdentifier && originalRead.error !== null && (
            // A refusal says when to try again, `h3` under the `h2` title of the dialog; **Try
            // again** looks the original up again, so it offers no **Reload page**, which would
            // close the dialog (§18.5). An original that is found takes the button away: the
            // input, which it describes, takes the focus.
            <QueryErrorRetry
              error={originalRead.error}
              isFetching={original.isFetching}
              isPaused={original.isPaused}
              onRetry={originalRead.retry}
              successFocus={() => input.current}
              message={errorMessage(originalRead.error)}
              headingLevel={3}
            />
          )}
          {error !== null && !error.isField && <FormError>{errorMessage(error.code)}</FormError>}
          <DialogFooter>
            <DialogCancel>{refusal.isFinal ? tUi('close') : t('cancel')}</DialogCancel>
            {!refusal.isFinal && (
              <Button
                type="submit"
                disabled={found === undefined || found === null}
                pending={changeStatus.isPending}
                pendingMessage={t('markingDuplicate')}
              >
                {t('duplicateConfirm')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

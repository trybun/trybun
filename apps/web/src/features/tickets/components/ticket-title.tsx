'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type TicketResponse, ticketTitleSchema } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { Heading } from '@trybun/ui/components/heading';
import { Input } from '@trybun/ui/components/input';
import { announceChange } from '@trybun/ui/components/toast';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { PencilIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { DroppedTicketChange, useUpdateTicket } from '../mutations.js';

const titleFormSchema = z.object({ title: ticketTitleSchema });
type TitleValues = z.infer<typeof titleFormSchema>;

/**
 * The title of a ticket (§3.2), editable in place with `update`: **Edit title** turns it into a
 * field saved with **Save** or Enter and cancelled with Escape or **Cancel**. After a refusal the
 * field keeps the typed title and shows the message – for `412` the standard conflict message
 * (§17.2), while the ticket is read again.
 */
export function TicketTitle({ ticket }: { ticket: TicketResponse }) {
  const t = useTranslations('tickets');
  const [isEditing, setIsEditing] = useState(false);
  // The focus returns to **Edit title** when the field closes (§18 situation map, the focus table).
  const { request: returnFocusToEdit, target: editButton } = useFocusWhenShown<HTMLButtonElement>();
  if (isEditing) {
    return (
      <>
        <Heading level={1} data-page-heading="" className="sr-only">
          {ticket.title}
        </Heading>
        <TitleForm
          ticket={ticket}
          onClose={() => {
            returnFocusToEdit();
            setIsEditing(false);
          }}
        />
      </>
    );
  }
  return (
    <div className="flex items-start gap-1">
      <Heading level={1} data-page-heading="" className="min-w-0 flex-1 break-words">
        {ticket.title}
      </Heading>
      {ticket.allowedActions.includes('update') && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('view.editTitle')}
          ref={editButton}
          onClick={() => setIsEditing(true)}
        >
          <PencilIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}

function TitleForm({ ticket, onClose }: { ticket: TicketResponse; onClose: () => void }) {
  const t = useTranslations('tickets');
  const errorMessage = useErrorMessage();
  const updateTicket = useUpdateTicket(ticket.id);
  // Its own change or one of another field: either sends the version this one would send (412).
  const input = useRef<HTMLInputElement>(null);
  const form = useForm<TitleValues>({
    resolver: zodResolver(titleFormSchema, FORM_ERROR_MAP),
    defaultValues: { title: ticket.title },
  });
  // The field opens focused, with the title selected for typing over it.
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const submit = form.handleSubmit(async ({ title }) => {
    if (title === ticket.title) {
      onClose();
      return;
    }
    try {
      // The ticket of the latest render: after a refused change, its version is the current one.
      await updateTicket.mutateAsync({ ticket, input: { title } });
      // Shown in the heading, away from the focus that returns to Edit title (A4).
      announceChange(t('view.titleSaved'));
      onClose();
    } catch (error) {
      if (error instanceof DroppedTicketChange) {
        // A change before it was refused and has said so; the person can save again (#775).
        return;
      }
      // The messages of the form hold error codes, translated where they are shown.
      const fieldErrors = error instanceof ApiError ? fieldErrorsOf(error) : [];
      const titleError = fieldErrors.find(({ field }) => field === 'title');
      if (titleError === undefined) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      } else {
        form.setError('title', { message: titleError.code }, { shouldFocus: true });
      }
    }
  });
  const rootError = form.formState.errors.root;

  return (
    <form
      noValidate
      // Escape cancels from anywhere in the editor, also from its error, which takes focus (#591).
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-3 md:flex-row md:items-start"
    >
      <Controller
        control={form.control}
        name="title"
        render={({ field, fieldState }) => (
          <Field invalid={fieldState.invalid} className="md:flex-1">
            <FieldLabel className="sr-only">{t('view.title')}</FieldLabel>
            <Input
              {...field}
              ref={(element) => {
                field.ref(element);
                input.current = element;
              }}
              autoComplete="off"
              className="text-lg font-semibold"
            />
            <FieldError
              errors={[
                fieldState.error && {
                  message: errorMessage(fieldState.error.message, {
                    'string.empty': t('view.titleRequired'),
                  }),
                },
              ]}
            />
            {rootError !== undefined && <FormError>{errorMessage(rootError.message)}</FormError>}
          </Field>
        )}
      />
      <div className="flex gap-2">
        <Button
          type="submit"
          className="flex-1 md:flex-none"
          pending={updateTicket.isPending}
          pendingMessage={t('view.saving')}
        >
          {t('view.save')}
        </Button>
        <Button type="button" variant="outline" className="flex-1 md:flex-none" onClick={onClose}>
          {t('view.cancel')}
        </Button>
      </div>
    </form>
  );
}

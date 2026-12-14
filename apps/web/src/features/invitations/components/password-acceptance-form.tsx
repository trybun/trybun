'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { acceptInvitationSchema } from '@trybun/contracts/invitations';
import { type Language, PASSWORD_MIN_LENGTH } from '@trybun/contracts/users';
import { Button } from '@trybun/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FormError,
} from '@trybun/ui/components/field';
import { Heading } from '@trybun/ui/components/heading';
import { Input } from '@trybun/ui/components/input';
import { PasswordInput } from '@trybun/ui/components/password-input';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { signInWithKeycloak, signOutInPlace } from '../../sessions/keycloak-sign-in.js';
import { browserTimeZone } from '../acceptance-state.js';
import type { useAcceptInvitation } from '../mutations.js';

/** The password form of the acceptance (ADR 0009): names and password of the new account. */
const passwordAcceptanceSchema = acceptInvitationSchema.options[0].pick({
  firstName: true,
  lastName: true,
  password: true,
});
type PasswordAcceptanceDto = z.input<typeof passwordAcceptanceSchema>;

type TextField = 'firstName' | 'lastName';

/** An empty name asks for itself (§18.5). */
const REQUIRED_MESSAGES = { firstName: 'firstNameRequired', lastName: 'lastNameRequired' } as const;

/**
 * An end user accepts with a password (ADR 0009, AQ1): the API creates the Keycloak user with the
 * invited address, the language of the page and the browser's time zone; then the sign-in starts
 * with the address pre-filled and returns to the landing path. A password Keycloak's policy
 * refuses is shown at its field.
 */
export function PasswordAcceptanceForm({
  token,
  email,
  language,
  onTokenRejected,
  accept,
  isOtherWayUnderWay = false,
}: {
  token: string;
  email: string;
  language: Language;
  /** The link was used, revoked or expired meanwhile: the page shows its message instead. */
  onTokenRejected: () => void;
  /**
   * The acceptance, from the place that offers the other ways too, so it disables them while the
   * acceptance runs: the token is used once, and two ways at once would race for it (#764).
   */
  accept: ReturnType<typeof useAcceptInvitation>;
  /** Another way of the offer – a provider – is opening its sign-in: the form takes no submit. */
  isOtherWayUnderWay?: boolean;
}) {
  const t = useTranslations('invitations.acceptance');
  const errorMessage = useErrorMessage();
  const form = useForm<PasswordAcceptanceDto>({
    resolver: zodResolver(passwordAcceptanceSchema, FORM_ERROR_MAP),
    defaultValues: { firstName: '', lastName: '', password: '' },
  });

  const submit = form.handleSubmit((input) =>
    // Not while another way of the offer is under way, also when Enter submits the form.
    isOtherWayUnderWay
      ? Promise.resolve()
      : accept
          .mutateAsync({
            method: 'password',
            token,
            language,
            timeZone: browserTimeZone(),
            ...input,
          })
          .then(async ({ landingPath }) => {
            // A session of another person in this browser would answer the sign-in.
            await signOutInPlace();
            await signInWithKeycloak(landingPath, { locale: language, loginHint: email });
          })
          .catch((error: unknown) => {
            if (error instanceof ApiError && error.code === 'invitation.token_invalid') {
              onTokenRejected();
              return;
            }
            // The messages of the form hold error codes, translated where they are shown.
            const fieldErrors = (error instanceof ApiError ? fieldErrorsOf(error) : []).filter(
              ({ field }) => ['firstName', 'lastName', 'password'].includes(field),
            );
            for (const { field, code } of fieldErrors) {
              form.setError(
                field as keyof PasswordAcceptanceDto,
                { message: code },
                { shouldFocus: field === fieldErrors[0]?.field },
              );
            }
            if (fieldErrors.length === 0) {
              form.setError('root', {
                message: error instanceof ApiError ? error.code : undefined,
              });
            }
          }),
  );

  const textField = (name: TextField, autoComplete: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <Field invalid={fieldState.invalid}>
          <FieldLabel>{t(name)}</FieldLabel>
          <Input {...field} autoComplete={autoComplete} />
          <FieldError
            errors={[
              fieldState.error && {
                message: errorMessage(fieldState.error.message, {
                  'string.empty': t(REQUIRED_MESSAGES[name]),
                }),
              },
            ]}
          />
        </Field>
      )}
    />
  );

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <Heading level={2}>{t('passwordTitle')}</Heading>
      <FieldGroup>
        <div className="grid gap-4 md:grid-cols-2">
          {textField('firstName', 'given-name')}
          {textField('lastName', 'family-name')}
        </div>
        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <Field invalid={fieldState.invalid}>
              <FieldLabel>{t('password')}</FieldLabel>
              <PasswordInput {...field} autoComplete="new-password" />
              <FieldDescription>
                {t('passwordDescription', { min: PASSWORD_MIN_LENGTH })}
              </FieldDescription>
              <FieldError
                errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
              />
            </Field>
          )}
        />
      </FieldGroup>
      {form.formState.errors.root !== undefined && (
        <FormError>{errorMessage(form.formState.errors.root.message)}</FormError>
      )}
      <Button
        type="submit"
        className="w-full md:w-fit"
        // Pending until the browser has left for the sign-in, which the success starts.
        pending={accept.isPending || accept.isSuccess}
        pendingMessage={t('submitting')}
        disabled={isOtherWayUnderWay}
      >
        {t('submit')}
      </Button>
    </form>
  );
}

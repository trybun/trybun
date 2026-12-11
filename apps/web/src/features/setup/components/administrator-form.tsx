'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CreateAdministratorDto,
  createAdministratorSchema,
  type Setup,
} from '@trybun/contracts/setup';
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
import { Input } from '@trybun/ui/components/input';
import { PasswordInput } from '@trybun/ui/components/password-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import { Text } from '@trybun/ui/components/text';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { useCreateAdministrator } from '../mutations.js';
import { timeZones } from '../setup-link.js';

const LANGUAGES: readonly Language[] = ['en', 'pl'];

type TextField = 'firstName' | 'lastName' | 'email';

/** The names are required: an empty one asks for itself (§18.5). */
const REQUIRED_MESSAGES = { firstName: 'firstNameRequired', lastName: 'lastNameRequired' } as const;

/**
 * The one step of the first-run wizard (§15.6): the first Administrator with their own language
 * and time zone, prefilled with the system defaults of `.env`, which the form shows read-only.
 */
export function AdministratorForm({
  token,
  setup,
  onCreated,
  onTokenRejected,
}: {
  token: string;
  setup: Setup;
  /** The Administrator exists: the wizard shows its success message. */
  onCreated: () => void;
  /** The token was used or expired meanwhile: the wizard shows its message instead. */
  onTokenRejected: () => void;
}) {
  const t = useTranslations('setup');
  const tLanguages = useTranslations('languages');
  const errorMessage = useErrorMessage();
  const createAdministrator = useCreateAdministrator();
  const form = useForm<CreateAdministratorDto>({
    resolver: zodResolver(createAdministratorSchema, FORM_ERROR_MAP),
    defaultValues: {
      token,
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      language: setup.defaultLanguage,
      timeZone: setup.defaultTimeZone,
    },
  });
  const zones = timeZones();

  const submit = form.handleSubmit((input) =>
    createAdministrator.mutateAsync(input).then(onCreated, (error: unknown) => {
      if (
        error instanceof ApiError &&
        ['setup.token_invalid', 'setup.completed'].includes(error.code)
      ) {
        onTokenRejected();
        return;
      }
      // The messages of the form hold error codes, translated where they are shown.
      const fieldErrors = error instanceof ApiError ? fieldErrorsOf(error) : [];
      for (const { field, code } of fieldErrors) {
        form.setError(
          field as keyof CreateAdministratorDto,
          { message: code },
          { shouldFocus: field === fieldErrors[0]?.field },
        );
      }
      if (fieldErrors.length === 0) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      }
    }),
  );

  const textField = (name: TextField, autoComplete: string, type = 'text') => (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <Field invalid={fieldState.invalid}>
          <FieldLabel>{t(name)}</FieldLabel>
          <Input {...field} type={type} autoComplete={autoComplete} />
          <FieldError
            errors={[
              fieldState.error && {
                message: errorMessage(
                  fieldState.error.message,
                  name === 'email' ? undefined : { 'string.empty': t(REQUIRED_MESSAGES[name]) },
                ),
              },
            ]}
          />
        </Field>
      )}
    />
  );

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <Text variant="body-reading" className="text-muted-foreground">
        {t('intro')}
      </Text>
      <FieldGroup>
        <div className="grid gap-4 md:grid-cols-2">
          {textField('firstName', 'given-name')}
          {textField('lastName', 'family-name')}
        </div>
        {textField('email', 'email', 'email')}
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
        <div className="grid gap-4 md:grid-cols-2">
          <Controller
            control={form.control}
            name="language"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid}>
                <FieldLabel>{t('language')}</FieldLabel>
                <Select
                  items={LANGUAGES.map((language) => ({
                    value: language,
                    label: tLanguages(language),
                  }))}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value)}
                >
                  <SelectTrigger ref={field.ref} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((language) => (
                      <SelectItem key={language} value={language} lang={language}>
                        {tLanguages(language)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError
                  errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
                />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="timeZone"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid}>
                <FieldLabel>{t('timeZone')}</FieldLabel>
                <Select value={field.value} onValueChange={(value) => field.onChange(value)}>
                  <SelectTrigger ref={field.ref} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {zones.map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError
                  errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
                />
              </Field>
            )}
          />
        </div>
        <Text className="text-muted-foreground">
          {t.rich('systemDefaults', {
            language: tLanguages(setup.defaultLanguage),
            timeZone: setup.defaultTimeZone,
            file: (chunks) => <code className="font-mono text-foreground">{chunks}</code>,
            command: (chunks) => <code className="font-mono text-foreground">{chunks}</code>,
          })}
        </Text>
      </FieldGroup>
      {form.formState.errors.root !== undefined && (
        <FormError>{errorMessage(form.formState.errors.root.message)}</FormError>
      )}
      <Button
        type="submit"
        className="w-full md:w-fit"
        pending={createAdministrator.isPending}
        pendingMessage={t('submitting')}
      >
        {t('submit')}
      </Button>
    </form>
  );
}

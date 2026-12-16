'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type Organization, organizationNameSchema } from '@trybun/contracts/organizations';
import { Button } from '@trybun/ui/components/button';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { FormActions } from '@trybun/ui/components/form-actions';
import { Input } from '@trybun/ui/components/input';
import { SavedMessage } from '@trybun/ui/components/saved-message';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { useSavedMessage } from '../../../lib/forms/use-saved-message.js';
import { useUpdateOrganization } from '../mutations.js';

const generalSchema = z.object({ name: organizationNameSchema });
type GeneralValues = z.infer<typeof generalSchema>;

/** The name of an organization, changed with `update`, read-only otherwise (e.g. archived). */
export function OrganizationGeneralForm({ organization }: { organization: Organization }) {
  const t = useTranslations('organizations.general');
  const errorMessage = useErrorMessage();
  const updateOrganization = useUpdateOrganization();
  const canUpdate = organization.allowedActions.includes('update');
  const form = useForm<GeneralValues>({
    resolver: zodResolver(generalSchema, FORM_ERROR_MAP),
    // New values from the server – after a save, or another person's change – reach the form
    // without replacing it, so its message and its focus stay; typed text is kept.
    values: { name: organization.name },
    resetOptions: { keepDirtyValues: true },
  });
  const { savedId, markSaved, clearSaved } = useSavedMessage(form);

  const submit = form.handleSubmit(async ({ name }) => {
    // An unchanged name is saved already: it is confirmed without a request.
    if (name === organization.name) {
      markSaved({ name });
      return;
    }
    clearSaved();
    try {
      await updateOrganization.mutateAsync({ organization, input: { name } });
      markSaved({ name });
    } catch (error) {
      // The messages of the form hold error codes, translated where they are shown.
      const fieldErrors = error instanceof ApiError ? fieldErrorsOf(error) : [];
      for (const { code } of fieldErrors) {
        form.setError('name', { message: code }, { shouldFocus: true });
      }
      if (fieldErrors.length === 0) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      }
    }
  });

  return (
    <form
      noValidate
      aria-label={t('title')}
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-3 md:flex-row md:items-start"
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <Field invalid={fieldState.invalid} className="md:flex-1">
            <FieldLabel>{t('name')}</FieldLabel>
            <Input {...field} readOnly={!canUpdate} autoComplete="organization" />
            <FieldError
              errors={[
                fieldState.error && {
                  message: errorMessage(fieldState.error.message, {
                    'string.empty': t('nameRequired'),
                  }),
                },
              ]}
            />
          </Field>
        )}
      />
      {canUpdate && (
        <FormActions className="md:mt-6">
          <Button
            type="submit"
            variant="outline"
            className="w-full md:w-fit"
            pending={updateOrganization.isPending}
            pendingMessage={t('saving')}
          >
            {t('save')}
          </Button>
          {savedId !== null && <SavedMessage key={savedId} message={t('saved')} />}
        </FormActions>
      )}
      {form.formState.errors.root !== undefined && (
        <FormError>{errorMessage(form.formState.errors.root.message)}</FormError>
      )}
    </form>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  createProjectSchema,
  type Project,
  type UpdateProjectDto,
} from '@trybun/contracts/projects';
import { Button } from '@trybun/ui/components/button';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FormError,
} from '@trybun/ui/components/field';
import { FormActions } from '@trybun/ui/components/form-actions';
import { Input } from '@trybun/ui/components/input';
import { SavedMessage } from '@trybun/ui/components/saved-message';
import { Switch } from '@trybun/ui/components/switch';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { useSavedMessage } from '../../../lib/forms/use-saved-message.js';
import { normalizeKeyInput } from '../key-suggestion.js';
import { useUpdateProject } from '../mutations.js';

/** The fields of the General tab; only the changed ones are sent (§18.3). */
const generalSchema = createProjectSchema.extend({ confirmResolution: z.boolean() });
type GeneralValues = z.infer<typeof generalSchema>;

/**
 * The General tab of the project settings: name and key for the Administrator (`update`) and
 * resolution confirmation for Project managers and the Administrator (`update_settings`, §4.3).
 * Fields the person may not change are shown read-only, never hidden.
 */
export function ProjectGeneralForm({ project }: { project: Project }) {
  const t = useTranslations('projects');
  const errorMessage = useErrorMessage();
  const updateProject = useUpdateProject();
  const canUpdate = project.allowedActions.includes('update');
  // The key is part of the identifiers of the tickets: frozen from the first ticket on (§3.1).
  const canUpdateKey = canUpdate && !project.hasTickets;
  const canUpdateSettings = project.allowedActions.includes('update_settings');
  const form = useForm<GeneralValues>({
    resolver: zodResolver(generalSchema, FORM_ERROR_MAP),
    // New values from the server – after a save, or another person's change – reach the form
    // without replacing it, so its message and its focus stay; typed text is kept.
    values: {
      name: project.name,
      key: project.key,
      confirmResolution: project.confirmResolution,
    },
    resetOptions: { keepDirtyValues: true },
  });
  const { savedId, markSaved, clearSaved } = useSavedMessage(form);

  const submit = form.handleSubmit(async (values) => {
    const input: UpdateProjectDto = {
      ...(canUpdate && values.name !== project.name ? { name: values.name } : {}),
      ...(canUpdateKey && values.key !== project.key ? { key: values.key } : {}),
      ...(canUpdateSettings && values.confirmResolution !== project.confirmResolution
        ? { confirmResolution: values.confirmResolution }
        : {}),
    };
    // Unchanged values are saved already: they are confirmed without a request.
    if (Object.keys(input).length === 0) {
      markSaved(values);
      return;
    }
    clearSaved();
    try {
      await updateProject.mutateAsync({ project, input });
      markSaved(values);
    } catch (error) {
      // The messages of the form hold error codes, translated where they are shown.
      const fieldErrors = error instanceof ApiError ? fieldErrorsOf(error) : [];
      for (const { field, code } of fieldErrors) {
        form.setError(
          field as keyof GeneralValues,
          { message: code },
          { shouldFocus: field === fieldErrors[0]?.field },
        );
      }
      if (fieldErrors.length === 0) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      }
    }
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <FieldGroup>
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <Field invalid={fieldState.invalid}>
              <FieldLabel>{t('create.name')}</FieldLabel>
              <Input {...field} readOnly={!canUpdate} autoComplete="off" />
              <FieldError
                errors={[
                  fieldState.error && {
                    message: errorMessage(fieldState.error.message, {
                      'string.empty': t('create.nameRequired'),
                    }),
                  },
                ]}
              />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="key"
          render={({ field, fieldState }) => (
            <Field invalid={fieldState.invalid}>
              <FieldLabel>{t('create.key')}</FieldLabel>
              <Input
                {...field}
                readOnly={!canUpdateKey}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={10}
                className="tabular-nums"
                onChange={(event) => field.onChange(normalizeKeyInput(event.target.value))}
              />
              {(canUpdate || project.state === 'active') && (
                <FieldDescription>
                  {canUpdate
                    ? project.hasTickets
                      ? t('general.keyFrozen')
                      : t('create.keyDescription')
                    : t('general.readOnly')}
                </FieldDescription>
              )}
              <FieldError
                errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
              />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="confirmResolution"
          render={({ field }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel>{t('general.confirmResolution')}</FieldLabel>
                <FieldDescription>{t('general.confirmResolutionDescription')}</FieldDescription>
              </FieldContent>
              <Switch
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked)}
                disabled={!canUpdateSettings}
              />
            </Field>
          )}
        />
      </FieldGroup>
      {form.formState.errors.root !== undefined && (
        <FormError>{errorMessage(form.formState.errors.root.message)}</FormError>
      )}
      {(canUpdate || canUpdateSettings) && (
        <FormActions>
          <Button
            type="submit"
            className="w-full md:w-fit"
            pending={updateProject.isPending}
            pendingMessage={t('general.saving')}
          >
            {t('general.save')}
          </Button>
          {savedId !== null && <SavedMessage key={savedId} message={t('general.saved')} />}
        </FormActions>
      )}
    </form>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ORGANIZATION_MAX_DOMAINS,
  type Organization,
  organizationDomainInputSchema,
} from '@trybun/contracts/organizations';
import { Button } from '@trybun/ui/components/button';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { Section } from '@trybun/ui/components/section';
import { Text } from '@trybun/ui/components/text';
import { toast } from '@trybun/ui/components/toast';
import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { useUpdateOrganization } from '../mutations.js';
import { ListRow, RowList } from '../../app-shell/components/list-row.js';

const addDomainSchema = z.object({ domain: organizationDomainInputSchema });
type AddDomainValues = z.infer<typeof addDomainSchema>;

/**
 * The e-mail domains of an organization (§7.3): each with Remove, and a field to add one, both
 * with `update`. The whole set is sent; the error of the new domain – e.g. `gmail.com` – is shown
 * at the field.
 */
export function OrganizationDomains({ organization }: { organization: Organization }) {
  const t = useTranslations('organizations.domains');
  const errorMessage = useErrorMessage();
  // One mutation per action, so that the pending state of Add is that of an addition only.
  const addDomain = useUpdateOrganization();
  const removeDomain = useUpdateOrganization();
  // Both send the whole set with the version: one change at a time.
  const isChanging = addDomain.isPending || removeDomain.isPending;
  // The domain whose Remove was pressed: the set that is sent does not name it.
  const [removing, setRemoving] = useState<string | null>(null);
  const canUpdate = organization.allowedActions.includes('update');
  const form = useForm<AddDomainValues>({
    resolver: zodResolver(addDomainSchema, FORM_ERROR_MAP),
    defaultValues: { domain: '' },
  });
  const showError = (error: unknown) => toast.add({ title: errorMessage(error), type: 'error' });

  const submit = form.handleSubmit(async ({ domain }) => {
    try {
      await addDomain.mutateAsync({
        organization,
        input: { domains: [...organization.domains, domain] },
      });
      toast.add({ title: t('added', { domain }), type: 'success' });
      form.reset();
    } catch (error) {
      // The messages of the form hold error codes, translated where they are shown.
      const fieldErrors = error instanceof ApiError ? fieldErrorsOf(error) : [];
      for (const { code } of fieldErrors) {
        form.setError('domain', { message: code }, { shouldFocus: true });
      }
      if (fieldErrors.length === 0) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      }
    }
  });

  const remove = (domain: string) => {
    setRemoving(domain);
    removeDomain.mutate(
      {
        organization,
        input: { domains: organization.domains.filter((value) => value !== domain) },
      },
      {
        onSuccess: () => toast.add({ title: t('removed', { domain }), type: 'success' }),
        onError: showError,
        onSettled: () => setRemoving(null),
      },
    );
  };

  return (
    <Section
      headingLevel={3}
      headingId="organization-domains-title"
      title={t('title')}
      description={t('description')}
      data-tour="organization-detail-domains"
    >
      {organization.domains.length === 0 ? (
        <EmptyText>{t('empty')}</EmptyText>
      ) : (
        <RowList>
          {organization.domains.map((domain) => (
            <ListRow key={domain} compact>
              <Text render={<span />} className="min-w-0 flex-1 truncate">
                {domain}
              </Text>
              {canUpdate && (
                <Button
                  variant="outline"
                  aria-label={t('removeOf', { domain })}
                  disabled={isChanging}
                  // Pending only in the row of the domain that is removed.
                  pending={removeDomain.isPending && removing === domain}
                  pendingMessage={t('removing')}
                  onClick={() => remove(domain)}
                >
                  {t('remove')}
                </Button>
              )}
            </ListRow>
          ))}
        </RowList>
      )}
      {canUpdate && organization.domains.length < ORGANIZATION_MAX_DOMAINS && (
        <form
          noValidate
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-3 md:flex-row md:items-start"
        >
          <Controller
            control={form.control}
            name="domain"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid} className="md:flex-1">
                <FieldLabel>{t('domain')}</FieldLabel>
                <Input
                  {...field}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode="url"
                />
                <FieldError
                  errors={[
                    fieldState.error && {
                      message: errorMessage(fieldState.error.message, {
                        'string.empty': t('domainRequired'),
                      }),
                    },
                  ]}
                />
              </Field>
            )}
          />
          <Button
            type="submit"
            className="w-full md:mt-6 md:w-fit"
            disabled={removeDomain.isPending}
            pending={addDomain.isPending}
            pendingMessage={t('adding')}
          >
            <PlusIcon aria-hidden />
            {t('add')}
          </Button>
          {form.formState.errors.root !== undefined && (
            <FormError>{errorMessage(form.formState.errors.root.message)}</FormError>
          )}
        </form>
      )}
    </Section>
  );
}

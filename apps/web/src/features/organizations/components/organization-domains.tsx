'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ORGANIZATION_MAX_DOMAINS,
  type Organization,
  organizationDomainInputSchema,
} from '@trybun/contracts/organizations';
import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { Section } from '@trybun/ui/components/section';
import { Text } from '@trybun/ui/components/text';
import { announceChange, toast, undoToast } from '@trybun/ui/components/toast';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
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
 * at the field. Removing one restores everything when undone (B1 of the situation map, ADR 0028):
 * Undo instead of a confirmation; its failure shows at its row (ADR 0030). After an addition the
 * focus stays in the field for the next one; at the limit a text takes the form's place.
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
  // A failed Undo has no place on the page (A8 of the situation map).
  const showUndoError = (error: unknown) =>
    toast.add({ title: errorMessage(error), type: 'error' });
  const isAtLimit = organization.domains.length >= ORGANIZATION_MAX_DOMAINS;
  // The addition that reached the limit hands the focus to the text that replaces the form, when
  // it appears – once the page has read the organization again.
  const [shouldFocusLimitText, setShouldFocusLimitText] = useState(false);
  const limitText = useCallback(
    (element: HTMLParagraphElement | null) => {
      if (element !== null && shouldFocusLimitText) {
        moveFocusTo(element);
        setShouldFocusLimitText(false);
      }
    },
    [shouldFocusLimitText],
  );

  const submit = form.handleSubmit(async ({ domain }) => {
    try {
      await addDomain.mutateAsync({
        organization,
        input: { domains: [...organization.domains, domain] },
      });
      announceChange(t('added', { domain }));
      if (organization.domains.length + 1 >= ORGANIZATION_MAX_DOMAINS) {
        setShouldFocusLimitText(true);
      } else {
        // The person goes on adding (open question 3 of the situation map). Before `reset`, which
        // drops the references of the fields that `setFocus` uses (React Hook Form).
        form.setFocus('domain');
      }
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

  const remove = (domain: string, showRowError: (message: string) => void) => {
    setRemoving(domain);
    removeDomain.mutate(
      {
        organization,
        input: { domains: organization.domains.filter((value) => value !== domain) },
      },
      {
        // The title of the Undo toast says the removal; the toast region reads it.
        onSuccess: (updated) =>
          undoToast({
            title: t('removed', { domain }),
            // Undo sends the version the removal returned, adding the domain back.
            onUndo: () =>
              addDomain.mutate(
                { organization: updated, input: { domains: [...updated.domains, domain] } },
                {
                  onSuccess: () => announceChange(t('restored', { domain })),
                  onError: showUndoError,
                },
              ),
          }),
        onError: (error) => showRowError(errorMessage(error)),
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
            <DomainRow
              key={domain}
              domain={domain}
              canUpdate={canUpdate}
              isChanging={isChanging}
              // Pending only in the row of the domain that is removed.
              isRemoving={removeDomain.isPending && removing === domain}
              onRemove={(showRowError) => remove(domain, showRowError)}
            />
          ))}
        </RowList>
      )}
      {canUpdate && isAtLimit && (
        <Text ref={limitText} className="text-muted-foreground">
          {t('limitReached', { max: ORGANIZATION_MAX_DOMAINS })}
        </Text>
      )}
      {canUpdate && !isAtLimit && (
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
            // Takes no press while a removal runs, but keeps the focus (§18 situation map, A).
            disabled={removeDomain.isPending}
            focusableWhenDisabled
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

/** A domain with Remove, whose failure shows under the row (ADR 0030). */
function DomainRow({
  domain,
  canUpdate,
  isChanging,
  isRemoving,
  onRemove,
}: {
  domain: string;
  canUpdate: boolean;
  isChanging: boolean;
  isRemoving: boolean;
  onRemove: (showRowError: (message: string) => void) => void;
}) {
  const t = useTranslations('organizations.domains');
  const error = useControlError();
  return (
    <ListRow compact className="flex-wrap">
      <Text render={<span />} className="min-w-0 flex-1 truncate">
        {domain}
      </Text>
      {canUpdate && (
        <>
          <Button
            variant="outline"
            aria-label={t('removeOf', { domain })}
            aria-describedby={error.describedBy}
            // Takes no press while another change runs, but keeps the focus: the next row's
            // Remove takes it when a row leaves (§18 situation map, A; question 7).
            disabled={isChanging}
            focusableWhenDisabled
            pending={isRemoving}
            pendingMessage={t('removing')}
            onClick={() => {
              error.clear();
              onRemove(error.show);
            }}
          >
            {t('remove')}
          </Button>
          <ControlError {...error.props} className="basis-full" />
        </>
      )}
    </ListRow>
  );
}

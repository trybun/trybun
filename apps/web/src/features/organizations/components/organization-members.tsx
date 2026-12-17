'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  addOrganizationMemberSchema,
  type Organization,
  type OrganizationMember,
} from '@trybun/contracts/organizations';
import { Button } from '@trybun/ui/components/button';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Field, FieldError, FieldLabel, FormError } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { Section } from '@trybun/ui/components/section';
import { DATE } from '@trybun/ui/components/timestamp';
import { announceChange, toast, undoToast } from '@trybun/ui/components/toast';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { UserPlusIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { UserStateBadge } from '../../users/components/user-state-badge.js';
import { useState, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { useAddOrganizationMember, useRemoveOrganizationMember } from '../mutations.js';
import { organizationMembersQueryOptions } from '../queries.js';
import {
  ListRow,
  RowActions,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';
import { usePersonName } from '../../users/components/person-name.js';

const addMemberSchema = addOrganizationMemberSchema.pick({ email: true });
type AddMemberValues = z.infer<typeof addMemberSchema>;

/** Whether an error says the person belongs to another organization (§7.3). */
function isOfOtherOrganization(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'organization.member_of_other_organization';
}

/**
 * The members of an organization (§7.3): display name, e-mail address, account state and the date
 * they joined, page by page; with `manage_members` also adding an end user by e-mail address and
 * Remove with Undo instead of a confirmation (Rule 2). A person of another organization is moved
 * only after the confirmation of the move – Undo of a removal never moves anyone. After an
 * addition, also through that confirmation, the focus stays in the field for the next one (open
 * question 3 of the situation map). While the browser reads the members, a status says so in their
 * place (§18.5, #428).
 */
export function OrganizationMembers({ organization }: { organization: Organization }) {
  const t = useTranslations('organizations.members');
  const personName = usePersonName();
  const list = useRef<HTMLUListElement>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const canManage = organization.allowedActions.includes('manage_members');
  const membersOptions = organizationMembersQueryOptions(browserApiClient, organization.id);
  const members = useInfiniteQuery(membersOptions);
  const addMember = useAddOrganizationMember(organization.id);
  const removeMember = useRemoveOrganizationMember(organization.id);
  const [pendingMove, setPendingMove] = useState<string | null>(null);
  const form = useForm<AddMemberValues>({
    resolver: zodResolver(addMemberSchema, FORM_ERROR_MAP),
    defaultValues: { email: '' },
  });
  const showError = (error: unknown) => toast.add({ title: errorMessage(error), type: 'error' });

  const nameOf = (member: OrganizationMember) => personName(member.user);

  const add = async (email: string, move: boolean) => {
    const { member, isNew } = await addMember.mutateAsync({ email, move });
    announceChange(
      isNew ? t('added', { name: nameOf(member) }) : t('alreadyMember', { name: nameOf(member) }),
    );
    // Before `reset`, which drops the references of the fields that `setFocus` uses (React Hook
    // Form).
    form.setFocus('email');
    form.reset();
  };

  const submit = form.handleSubmit(async ({ email }) => {
    try {
      await add(email, false);
    } catch (error) {
      if (isOfOtherOrganization(error)) {
        setPendingMove(email);
        return;
      }
      // The messages of the form hold error codes, translated where they are shown.
      const fieldErrors = error instanceof ApiError ? fieldErrorsOf(error) : [];
      for (const { code } of fieldErrors) {
        form.setError('email', { message: code }, { shouldFocus: true });
      }
      if (fieldErrors.length === 0) {
        form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
      }
    }
  });

  const remove = (member: OrganizationMember) =>
    removeMember.mutate(member.user.id, {
      onSuccess: () => {
        const { email } = member.user;
        const title = t('removed', { name: nameOf(member) });
        // Undo adds the person again, without a move: if another Administrator has added them to a
        // different organization meanwhile, the error is shown instead (§7.3).
        if (email === null) {
          announceChange(title);
        } else {
          undoToast({
            title,
            onUndo: () => addMember.mutate({ email }, { onError: showError }),
          });
        }
      },
      onError: showError,
    });

  return (
    <Section
      headingLevel={3}
      headingId="organization-members-title"
      title={t('title')}
      description={t('description')}
    >
      {canManage && (
        <form
          noValidate
          data-tour="organization-detail-add-member"
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-3 md:flex-row md:items-start"
        >
          <Controller
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid} className="md:flex-1">
                <FieldLabel>{t('email')}</FieldLabel>
                <Input
                  {...field}
                  ref={(element) => {
                    field.ref(element);
                    emailField.current = element;
                  }}
                  type="email"
                  autoComplete="off"
                  spellCheck={false}
                />
                <FieldError
                  errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
                />
              </Field>
            )}
          />
          <Button
            type="submit"
            className="w-full md:mt-6 md:w-fit"
            pending={addMember.isPending}
            pendingMessage={t('adding')}
          >
            <UserPlusIcon aria-hidden />
            {t('add')}
          </Button>
          {form.formState.errors.root !== undefined && (
            <FormError>{errorMessage(form.formState.errors.root.message)}</FormError>
          )}
        </form>
      )}
      {/* Only a failure of the first read stands in for the rows, with **Try again**; the form above
          stays. A failed **Show more** is shown above its button (#434). */}
      <InfiniteListState
        query={members}
        queryKey={membersOptions.queryKey}
        loadingText={t('loading')}
        errorMessage={errorMessage}
        headingLevel={4}
        empty={<EmptyText>{t('empty')}</EmptyText>}
        list={list}
      >
        {(items) => (
          <RowList ref={list}>
            {items.map((member) => (
              <ListRow key={member.user.id}>
                <RowContent>
                  <span className="flex min-w-0 items-center gap-2">
                    <RowTitle {...loadMoreItem(member.user.id)}>{nameOf(member)}</RowTitle>
                    {member.user.state !== 'active' && <UserStateBadge state={member.user.state} />}
                  </span>
                  <RowDescription className="truncate">
                    {member.user.email ?? t('noEmail')}
                  </RowDescription>
                  <RowDescription>
                    {t('joined', {
                      date: format.dateTime(new Date(member.createdAt), DATE),
                    })}
                  </RowDescription>
                </RowContent>
                {canManage && (
                  <RowActions>
                    <Button
                      variant="outline"
                      aria-label={t('removeOf', { name: nameOf(member) })}
                      // Takes no press while another removal runs, but keeps the focus: the next
                      // row's Remove takes it when a row leaves (§18 situation map, A; question 7).
                      disabled={removeMember.isPending}
                      focusableWhenDisabled
                      // Pending only in the row of the member who is removed.
                      pending={removeMember.isPending && removeMember.variables === member.user.id}
                      pendingMessage={t('removing')}
                      onClick={() => remove(member)}
                    >
                      {t('remove')}
                    </Button>
                  </RowActions>
                )}
              </ListRow>
            ))}
          </RowList>
        )}
      </InfiniteListState>
      {pendingMove !== null && (
        <LazyConfirmDialog
          title={t('moveTitle', { email: pendingMove })}
          description={t('moveDescription')}
          confirmLabel={t('moveConfirm')}
          cancelLabel={t('cancel')}
          // Pending only for the move it asks for, not an addition of the form or an Undo.
          isPending={
            addMember.isPending &&
            addMember.variables.email === pendingMove &&
            addMember.variables.move === true
          }
          pendingMessage={t('moving')}
          // The addition goes on in the form (§18 situation map, the focus table).
          successFocus={emailField}
          onConfirm={(succeeded) =>
            void add(pendingMove, true)
              .then(succeeded, showError)
              .finally(() => setPendingMove(null))
          }
          onClose={() => setPendingMove(null)}
        />
      )}
    </Section>
  );
}

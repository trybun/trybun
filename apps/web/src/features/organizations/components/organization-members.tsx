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
import { toast } from '@trybun/ui/components/toast';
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
import { LoadingStatus } from '../../app-shell/components/loading-status.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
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
 * only after the confirmation of the move – Undo of a removal never moves anyone. While the browser
 * reads the members, a status says so in their place (§18.5, #428).
 */
export function OrganizationMembers({ organization }: { organization: Organization }) {
  const t = useTranslations('organizations.members');
  const personName = usePersonName();
  const list = useRef<HTMLUListElement>(null);
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const canManage = organization.allowedActions.includes('manage_members');
  const members = useInfiniteQuery(
    organizationMembersQueryOptions(browserApiClient, organization.id),
  );
  const addMember = useAddOrganizationMember(organization.id);
  const removeMember = useRemoveOrganizationMember(organization.id);
  const [pendingMove, setPendingMove] = useState<string | null>(null);
  const form = useForm<AddMemberValues>({
    resolver: zodResolver(addMemberSchema, FORM_ERROR_MAP),
    defaultValues: { email: '' },
  });
  const showError = (error: unknown) => toast.add({ title: errorMessage(error), type: 'error' });

  const items = members.data?.pages.flatMap((page) => page.items) ?? [];
  const nameOf = (member: OrganizationMember) => personName(member.user);

  const add = async (email: string, move: boolean) => {
    const { member, isNew } = await addMember.mutateAsync({ email, move });
    toast.add({
      title: isNew
        ? t('added', { name: nameOf(member) })
        : t('alreadyMember', { name: nameOf(member) }),
      type: 'success',
    });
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
        toast.add({
          title: t('removed', { name: nameOf(member) }),
          type: 'success',
          // Undo adds the person again, without a move: if another Administrator has added them
          // to a different organization meanwhile, the error is shown instead (§7.3).
          ...(email === null
            ? {}
            : {
                actionProps: {
                  children: t('undo'),
                  onClick: () => addMember.mutate({ email }, { onError: showError }),
                },
              }),
        });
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
                <Input {...field} type="email" autoComplete="off" spellCheck={false} />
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
      {/* Only a failure of the first read stands in for the rows; a failed **Show more** is shown
          above its button (#434). */}
      {members.isLoadingError ? (
        <QueryErrorAlert
          error={members.error}
          message={errorMessage(members.error)}
          headingLevel={4}
        />
      ) : members.isPending ? (
        // Never the empty state, which looks like "no members" (#428).
        <LoadingStatus fetchStatus={members.fetchStatus}>{t('loading')}</LoadingStatus>
      ) : (
        items.length === 0 && <EmptyText>{t('empty')}</EmptyText>
      )}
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
                  disabled={removeMember.isPending}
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
      <QueryLoadMore
        error={members.isError && !members.isLoadingError ? members.error : null}
        errorMessage={errorMessage(members.error)}
        headingLevel={4}
        isFetching={members.isFetching}
        isFetchingNextPage={members.isFetchingNextPage}
        isPaused={members.isPaused}
        hasNextPage={members.hasNextPage}
        onLoadMore={() => members.fetchNextPage()}
        list={list}
      />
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
          onConfirm={() =>
            void add(pendingMove, true)
              .catch(showError)
              .finally(() => setPendingMove(null))
          }
          onClose={() => setPendingMove(null)}
        />
      )}
    </Section>
  );
}

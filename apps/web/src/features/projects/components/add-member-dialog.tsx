'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useIsMutating, useQuery } from '@tanstack/react-query';
import {
  type AddProjectMemberDto,
  addProjectMemberSchema,
  projectRoleSchema,
} from '@trybun/contracts/projects';
import { Button } from '@trybun/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@trybun/ui/components/dialog';
import { EmptyText } from '@trybun/ui/components/empty-text';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { RadioGroup, RadioGroupItem } from '@trybun/ui/components/radio-group';
import { UserPlusIcon } from 'lucide-react';
import { announceChange } from '@trybun/ui/components/toast';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useId, useRef, useState } from 'react';
import {
  Controller,
  type FieldValues,
  type UseFormReturn,
  useForm,
  useWatch,
} from 'react-hook-form';
import { z } from 'zod';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { ApiError } from '../../../lib/errors/api-error.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { FORM_ERROR_MAP, fieldErrorsOf } from '../../../lib/errors/form-errors.js';
import { QueryErrorRetry } from '../../app-shell/components/query-error-retry.js';
import { useQueryRetry } from '../../app-shell/use-query-retry.js';
import {
  FormFooter,
  InvitationForm,
  type IssuedInvitation,
  RoleSelect,
} from '../../invitations/components/invitation-form.js';
import { InvitationIssued } from '../../invitations/components/invitation-issued.js';
import { CREATE_INVITATION_KEY } from '../../invitations/mutations.js';
import { ADD_PROJECT_MEMBER_KEY, useAddProjectMember } from '../mutations.js';
import { memberCandidatesQueryOptions } from '../queries.js';
import { usePersonName } from '../../users/components/person-name.js';

/** How a member is added (§7.4, spec Q3): a team account picked from the list or an address. */
const addModeSchema = z.enum(['account', 'email']);
type AddMode = z.infer<typeof addModeSchema>;

/** The errors of a failed request at their fields of the form, else under the form. */
function showRequestError<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  error: unknown,
  fields: readonly string[],
) {
  // The messages of the form hold error codes, translated where they are shown.
  const fieldErrors = (error instanceof ApiError ? fieldErrorsOf(error) : []).filter(({ field }) =>
    fields.includes(field),
  );
  for (const { field, code } of fieldErrors) {
    form.setError(
      field as Parameters<typeof form.setError>[0],
      { message: code },
      { shouldFocus: field === fieldErrors[0]?.field },
    );
  }
  if (fieldErrors.length === 0) {
    form.setError('root', { message: error instanceof ApiError ? error.code : undefined });
  }
}

/**
 * Adding a member (§7.4): an active team account picked from the list, or an e-mail address with
 * a role – then the dialog shows, before sending, what will happen (an invitation, perhaps joining
 * an organization, or the access granted directly), and after an invitation its link with Copy
 * link. The search text stays in the component, never in the URL (§18.5).
 */
export function AddMemberDialog({ projectId }: { projectId: string }) {
  const t = useTranslations('projects');
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AddMode>('account');
  const [issued, setIssued] = useState<IssuedInvitation | null>(null);
  // A new key per opening resets the forms.
  const [opening, setOpening] = useState(0);

  const isAdding = useIsMutating({ mutationKey: ADD_PROJECT_MEMBER_KEY });
  const isInviting = useIsMutating({ mutationKey: CREATE_INVITATION_KEY });

  const close = () => {
    setIsOpen(false);
    setIssued(null);
    setMode('account');
    setOpening((value) => value + 1);
  };

  return (
    <Dialog
      open={isOpen}
      // An addition or an invitation on its way keeps the dialog open (§18 situation map, question 22).
      isBusy={isAdding + isInviting > 0}
      onOpenChange={(open) => (open ? setIsOpen(true) : close())}
    >
      <DialogTrigger render={<Button className="w-full md:w-fit" />}>
        <UserPlusIcon aria-hidden />
        {t('members.add')}
      </DialogTrigger>
      <DialogContent>
        {issued === null ? (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{t('members.addTitle')}</DialogTitle>
              <DialogDescription>{t('members.addDescription')}</DialogDescription>
            </DialogHeader>
            <FieldSet>
              <FieldLegend variant="label">{t('members.addBy')}</FieldLegend>
              <RadioGroup
                value={mode}
                onValueChange={(value) => setMode(addModeSchema.parse(value))}
                className="grid-cols-2"
              >
                {addModeSchema.options.map((value) => (
                  <FieldLabel key={value}>
                    <Field orientation="horizontal">
                      <RadioGroupItem value={value} />
                      <FieldTitle>
                        {value === 'account' ? t('members.addByAccount') : t('members.addByEmail')}
                      </FieldTitle>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </FieldSet>
            {mode === 'account' ? (
              <AccountForm key={opening} projectId={projectId} isOpen={isOpen} onDone={close} />
            ) : (
              <InvitationForm
                key={opening}
                projectId={projectId}
                onGranted={(name) => {
                  announceChange(t('members.added', { name }));
                  close();
                }}
                onInvited={setIssued}
              />
            )}
          </div>
        ) : (
          <InvitationIssued invitation={issued} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * A search of the active team accounts that are not members – by name or GitHub login, never
 * e-mail – a choice of one of them and of the team role. A failed search shows its error with
 * **Try again** in place of the accounts (#471), never an empty list.
 */
export function AccountForm({
  projectId,
  isOpen,
  onDone,
}: {
  projectId: string;
  isOpen: boolean;
  onDone: () => void;
}) {
  const t = useTranslations('projects');
  const personName = usePersonName();
  const candidatesErrorId = useId();
  const errorMessage = useErrorMessage();
  const addMember = useAddProjectMember(projectId);
  const [search, setSearch] = useState('');
  const form = useForm<AddProjectMemberDto>({
    resolver: zodResolver(addProjectMemberSchema, FORM_ERROR_MAP),
    defaultValues: { userId: '', role: 'developer' },
  });
  const userId = useWatch({ control: form.control, name: 'userId' });
  const deferredSearch = useDeferredValue(search.trim());
  const candidatesOptions = memberCandidatesQueryOptions(
    browserApiClient,
    projectId,
    deferredSearch,
  );
  const candidates = useQuery({ ...candidatesOptions, enabled: isOpen });
  const candidatesRead = useQueryRetry(candidates, candidatesOptions.queryKey);
  const items = candidates.data?.items ?? [];
  // A search that hides the chosen account also withdraws the choice from the submit.
  const isChosenShown = items.some((candidate) => candidate.id === userId);
  const searchInput = useRef<HTMLInputElement>(null);
  const candidateList = useRef<HTMLFieldSetElement>(null);

  const submit = form.handleSubmit((input) => {
    const chosen = items.find((candidate) => candidate.id === input.userId);
    const name = personName(chosen ?? { displayName: null });
    return addMember
      .mutateAsync(input)
      .then(() => {
        announceChange(t('members.added', { name }));
        onDone();
      })
      .catch((error: unknown) => showRequestError(form, error, ['userId', 'role']));
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <FieldGroup>
        <Field>
          <FieldLabel>{t('members.search')}</FieldLabel>
          <Input
            ref={searchInput}
            type="search"
            value={search}
            autoComplete="off"
            onChange={(event) => setSearch(event.target.value)}
          />
        </Field>
        <Controller
          control={form.control}
          name="userId"
          render={({ field, fieldState }) => (
            <FieldSet
              ref={candidateList}
              aria-describedby={fieldState.invalid ? candidatesErrorId : undefined}
            >
              <FieldLegend variant="label">{t('members.candidates')}</FieldLegend>
              {/* Only a failure of the first search replaces the accounts; a failed search
                  again (on focus, after the cache time) keeps those shown, and the error follows
                  them. */}
              {candidates.data === undefined &&
              candidatesRead.error !== null ? null : candidates.data !== undefined &&
                items.length === 0 ? (
                <EmptyText>{t('members.noCandidates')}</EmptyText>
              ) : (
                // The padding keeps the focus ring of the cards inside the scrolling list, which
                // clips everything outside it; the negative margin (with `w-auto`) keeps the cards aligned.
                <RadioGroup
                  inputRef={field.ref}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  className="-m-1 max-h-64 w-auto overflow-y-auto p-1"
                >
                  {items.map((candidate) => (
                    <FieldLabel key={candidate.id}>
                      <Field orientation="horizontal" invalid={fieldState.invalid}>
                        <RadioGroupItem value={candidate.id} aria-invalid={fieldState.invalid} />
                        <FieldContent className="min-w-0">
                          <FieldTitle className="truncate">{personName(candidate)}</FieldTitle>
                          {/* The login is the title of an account without a name. */}
                          {candidate.displayName !== null && candidate.githubLogin !== null && (
                            <FieldDescription className="truncate">
                              @{candidate.githubLogin}
                            </FieldDescription>
                          )}
                        </FieldContent>
                      </Field>
                    </FieldLabel>
                  ))}
                </RadioGroup>
              )}
              {candidatesRead.error !== null && (
                // A refusal says when to try again, `h3` under the `h2` title of the dialog;
                // **Try again** searches again, so it offers no **Reload page**, which would close
                // the dialog (§18.5). A search that answers takes the button away: the first
                // account takes the focus, or the search when none is found.
                <QueryErrorRetry
                  error={candidatesRead.error}
                  isFetching={candidates.isFetching}
                  isPaused={candidates.isPaused}
                  onRetry={candidatesRead.retry}
                  successFocus={() =>
                    candidateList.current?.querySelector<HTMLElement>('[role="radio"]') ??
                    searchInput.current
                  }
                  message={errorMessage(candidatesRead.error)}
                  headingLevel={3}
                />
              )}
              <FieldError
                id={candidatesErrorId}
                errors={[fieldState.error && { message: errorMessage(fieldState.error.message) }]}
              />
            </FieldSet>
          )}
        />
        <Controller
          control={form.control}
          name="role"
          render={({ field }) => (
            <RoleSelect
              label={t('members.role')}
              roles={projectRoleSchema.options}
              value={field.value}
              onChange={(value) => field.onChange(projectRoleSchema.parse(value))}
            />
          )}
        />
      </FieldGroup>
      <FormFooter
        rootError={form.formState.errors.root}
        cancelLabel={t('members.cancel')}
        isDisabled={!isChosenShown}
        isPending={addMember.isPending}
        label={t('members.submit')}
        pendingMessage={t('members.adding')}
      />
    </form>
  );
}

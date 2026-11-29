'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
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
import { toast } from '@trybun/ui/components/toast';
import { UserPlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useId, useState } from 'react';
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
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import {
  FormFooter,
  InvitationForm,
  type IssuedInvitation,
  RoleSelect,
} from '../../invitations/components/invitation-form.js';
import { InvitationIssued } from '../../invitations/components/invitation-issued.js';
import { useAddProjectMember } from '../mutations.js';
import { memberCandidatesQueryOptions } from '../queries.js';
import { EmptyText } from '../../app-shell/components/empty-text.js';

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

  const close = () => {
    setIsOpen(false);
    setIssued(null);
    setMode('account');
    setOpening((value) => value + 1);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (open ? setIsOpen(true) : close())}>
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
                  // A 44 px touch target below the desktop with a precise pointer (§2.9).
                  <FieldLabel
                    key={value}
                    className="min-h-11 justify-center xl:pointer-fine:min-h-0"
                  >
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
                  toast.add({ title: t('members.added', { name }), type: 'success' });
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
  const candidates = useQuery({
    ...memberCandidatesQueryOptions(browserApiClient, projectId, deferredSearch),
    enabled: isOpen,
  });
  const items = candidates.data?.items ?? [];
  // A search that hides the chosen account also withdraws the choice from the submit.
  const isChosenShown = items.some((candidate) => candidate.id === userId);

  const submit = form.handleSubmit((input) => {
    const chosen = items.find((candidate) => candidate.id === input.userId);
    const name = chosen?.displayName ?? chosen?.githubLogin ?? t('members.noName');
    return addMember
      .mutateAsync(input)
      .then(() => {
        toast.add({ title: t('members.added', { name }), type: 'success' });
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
            <FieldSet aria-describedby={fieldState.invalid ? candidatesErrorId : undefined}>
              <FieldLegend variant="label">{t('members.candidates')}</FieldLegend>
              {/* Only a failure of the first search replaces the accounts; a failed search
                  again (on focus, after the cache time) keeps those shown, and the error follows
                  them. */}
              {candidates.isLoadingError ? null : candidates.data !== undefined &&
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
                          <FieldTitle className="truncate">
                            {candidate.displayName ?? t('members.noName')}
                          </FieldTitle>
                          {candidate.githubLogin !== null && (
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
              {candidates.isError && (
                // A refusal says when to try again, `h3` under the `h2` title of the dialog;
                // **Try again** searches again, so it offers no **Reload page**, which would close
                // the dialog (§18.5). The alert is gone while it searches again, so a second
                // failure is announced again.
                <div className="flex flex-col items-start gap-2">
                  {!candidates.isFetching && (
                    <QueryErrorAlert
                      error={candidates.error}
                      message={errorMessage(candidates.error)}
                      headingLevel={3}
                      offersReload={false}
                    />
                  )}
                  <Button type="button" variant="outline" onClick={() => void candidates.refetch()}>
                    {t('members.retry')}
                  </Button>
                </div>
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
        isDisabled={!isChosenShown || form.formState.isSubmitting}
        label={form.formState.isSubmitting ? t('members.adding') : t('members.submit')}
      />
    </form>
  );
}

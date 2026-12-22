'use client';

import { useQuery } from '@tanstack/react-query';
import { LIST_SEARCH_QUERY_MAX_LENGTH } from '@trybun/contracts/pagination';
import type { Ticket } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import { ControlError } from '@trybun/ui/components/control-error';
import { PendingSpinner } from '@trybun/ui/components/pending-spinner';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxStatus,
} from '@trybun/ui/components/combobox';
import { useFormBusy } from '@trybun/ui/components/form';
import { Text } from '@trybun/ui/components/text';
import { TABLET_MEDIA_QUERY, useMediaQuery } from '@trybun/ui/hooks/use-media-query';
import { cn } from '@trybun/ui/lib/utils';
import { ChevronDownIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useRef, useState, type Ref } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorRetry } from '../../app-shell/components/query-error-retry.js';
import { useQueryRetry } from '../../app-shell/use-query-retry.js';
import { currentUserQueryOptions } from '../../users/queries.js';
import { assignableMembersQueryOptions } from '../queries.js';
import type { PickerOption } from './field-sheet.js';
import { LazyFieldSheet } from './lazy-field-sheet.js';
import { useFieldChange } from './use-field-change.js';
import { usePersonName } from '../../users/components/person-name.js';

/** The value of the choice **Unassigned**; a user ID is a UUID, so it never collides. */
const UNASSIGNED = 'unassigned';

/**
 * The assignee of a ticket in the field panel (§7.5, S1-10 "Assignment"). With `assign` a picker
 * searched on the server – **Assign to me** first while the person can be assigned in the project
 * (an Administrator outside it cannot), **Unassigned** last; with only `assign_self` **Assign to
 * me** (also taking over a ticket assigned to someone else) or **Unassign me**, no picker;
 * otherwise the assignee as text. A choice of the picker saves at once, without a message or Undo
 * – the picker is its own way back (§18 situation map, A1 and D; ADR 0029); **Assign to me** and
 * **Unassign me** say their outcome, as the pressed button only changes its label. A refusal shows
 * its error under the control. The server still checks every assignment.
 */
export function AssigneeControl({ ticket }: { ticket: Ticket }) {
  const t = useTranslations('tickets');
  const user = useQuery(currentUserQueryOptions(browserApiClient));
  const change = useFieldChange(ticket);
  const me = user.data?.id;
  const current = ticket.assignee;
  const personName = usePersonName();
  const currentName = current === null ? t('view.unassigned') : personName(current);
  // The names of the people a pending change assigns, so the picker shows the chosen person at
  // once, as the other fields do (#775).
  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  const sent = change.isPending ? change.variables?.input : undefined;
  const sentAssignee = sent !== undefined && 'assigneeId' in sent ? sent.assigneeId : undefined;
  const selected =
    sentAssignee === undefined
      ? { value: current?.id ?? null, label: currentName }
      : {
          value: sentAssignee,
          label:
            sentAssignee === null ? t('view.unassigned') : (names.get(sentAssignee) ?? currentName),
        };

  const assign = (assigneeId: string | null, label: string, outcome?: string) => {
    setNames((known) => {
      const next = new Map(known);
      if (assigneeId !== null) next.set(assigneeId, label);
      if (selected.value !== null) next.set(selected.value, selected.label);
      return next;
    });
    change.apply({ assigneeId }, { outcome });
  };

  if (ticket.allowedActions.includes('assign')) {
    return (
      <>
        <AssigneePicker
          projectId={ticket.projectId}
          me={me}
          selected={selected}
          headingLevel={3}
          pending={change.isPending}
          aria-describedby={change.error.describedBy}
          onAssign={(assigneeId, label) => assign(assigneeId, label)}
        />
        <ControlError {...change.error.props} className="mt-1" />
      </>
    );
  }
  if (ticket.allowedActions.includes('assign_self') && me !== undefined) {
    const isMine = selected.value === me;
    // Pending while the change this button sends is under way. Its label and
    // message are those of what was sent: the ticket in the cache changes before the change has
    // ended (the reads after it), which would swap the label of the pressed button (§18.5).
    const isAssigning = sent !== undefined && 'assigneeId' in sent;
    const isUnassigning = isAssigning ? sent.assigneeId === null : isMine;
    return (
      <div className="flex flex-col items-start gap-2">
        <span>{currentName}</span>
        <Button
          type="button"
          variant="outline"
          className="w-full lg:w-fit"
          pending={isAssigning}
          pendingMessage={isUnassigning ? t('view.unassigning') : t('view.assigning')}
          aria-describedby={change.error.describedBy}
          onClick={() =>
            isMine
              ? assign(null, '', t('view.changed.unassigned'))
              : assign(me, '', t('view.changed.assignedToMe'))
          }
        >
          {isUnassigning ? t('view.unassignMe') : t('view.assignToMe')}
        </Button>
        <ControlError {...change.error.props} />
      </div>
    );
  }
  return currentName;
}

/**
 * The picker of the people who can be assigned to the tickets of a project – of a ticket in the
 * view or of the full form: a `Combobox` from the tablet breakpoint on, a bottom sheet with a
 * search on phones (§18.6). The search text goes to the server as the person types, deferred while
 * they type (Q9); it stays in the component, never in the URL (§18.5). A failed read shows its
 * error with **Try again** in place of the people (#471), never "No people"; **Unassigned**, which
 * needs no read, stays.
 */
export function AssigneePicker({
  projectId,
  me,
  selected: { value: selectedId, label: currentName },
  headingLevel,
  onAssign,
  ref,
  pending = false,
  'aria-describedby': describedBy,
}: {
  projectId: string;
  /** The ID of the person; **Assign to me** is offered while they can be assigned. */
  me: string | undefined;
  /** The assignee, `null` when nobody is, with the name the control shows. */
  selected: { value: string | null; label: string };
  /**
   * The heading level of a refused read below the input from the tablet breakpoint on, which
   * continues the page around the picker: `3` under the `h2` of the field panel, `2` in the full
   * form. The bottom sheet has its own `h2` title, so there it is always `3`.
   */
  headingLevel: 2 | 3;
  onAssign: (assigneeId: string | null, label: string) => void;
  /** The control a form focuses when the assignee is refused (#591). */
  ref?: Ref<HTMLElement>;
  /**
   * The error of the control: of the field in a form, for the button of the bottom sheet, which
   * Base UI does not link; of a refused assignment in the ticket view, for both controls.
   */
  'aria-describedby'?: string;
  /** An assignment that saves on selection is being saved (§18 situation map, A1). */
  pending?: boolean;
}) {
  const t = useTranslations('tickets');
  const personName = usePersonName();
  const errorMessage = useErrorMessage();
  const isSheet = !useMediaQuery(TABLET_MEDIA_QUERY);
  // The button of the bottom sheet, in a form that is being sent (`Form`).
  const isBusy = useFormBusy();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim());
  const membersOptions = assignableMembersQueryOptions(browserApiClient, projectId, deferredSearch);
  const members = useQuery({
    ...membersOptions,
    // Only once the deferred search has caught up: on opening, the first render still holds the
    // search of the last opening, whose failed read would be sent again (#471).
    enabled: isOpen && deferredSearch === search.trim(),
  });
  const people = members.data?.items.map(({ user }) => user) ?? [];
  const peopleRead = useQueryRetry(members, membersOptions.queryKey);
  // What takes the focus when the people have been read again (`readError`).
  const picker = useRef<HTMLDivElement>(null);
  const sheetSearch = useRef<HTMLInputElement>(null);
  const peopleFocus = () =>
    isSheet
      ? sheetSearch.current
      : picker.current?.querySelector<HTMLElement>('[data-slot="combobox-input"]');
  const isAssignable = people.some((person) => person.id === me);
  const choices: PickerOption[] = [
    ...(isAssignable && me !== undefined ? [{ value: me, label: t('view.assignToMe') }] : []),
    ...people
      .filter((person) => person.id !== me)
      .map((person) => ({
        value: person.id,
        label: personName(person),
      })),
    { value: UNASSIGNED, label: t('view.unassigned') },
  ];
  const selected = { value: selectedId ?? UNASSIGNED, label: currentName };
  const choose = (value: string) => {
    if (value === selected.value) {
      return;
    }
    // "Assign to me" passes the person's own name, as the ticket names them once assigned (#727).
    const own = value === me ? people.find((person) => person.id === me) : undefined;
    const label =
      own === undefined
        ? (choices.find((choice) => choice.value === value)?.label ?? '')
        : personName(own);
    onAssign(value === UNASSIGNED ? null : value, label);
  };
  const label = t('view.fields.assignee');
  // A refusal says when to try again; **Try again** reads the people again, so it offers no
  // **Reload page**, which would close the picker (§18.5). People who are read take the button
  // away: the input of the picker – the search of the bottom sheet – takes the focus.
  const readError = (level: 2 | 3, className?: string) =>
    peopleRead.error !== null && (
      <QueryErrorRetry
        error={peopleRead.error}
        isFetching={members.isFetching}
        isPaused={members.isPaused}
        onRetry={peopleRead.retry}
        successFocus={peopleFocus}
        message={errorMessage(peopleRead.error)}
        headingLevel={level}
        size="sm"
        className={className}
      />
    );

  if (isSheet) {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          ref={ref as Ref<HTMLButtonElement>}
          aria-haspopup="dialog"
          aria-describedby={describedBy}
          aria-label={`${label}: ${currentName}`}
          disabled={isBusy}
          focusableWhenDisabled
          className="w-full justify-between"
          onClick={() => {
            setSearch('');
            setIsOpen(true);
          }}
        >
          <span className="truncate">{currentName}</span>
          <span className="flex items-center gap-1.5">
            {pending && <PendingSpinner slot="field-picker-pending" delayed />}
            <ChevronDownIcon aria-hidden className="text-muted-foreground" />
          </span>
        </Button>
        {isOpen && (
          <LazyFieldSheet
            title={label}
            value={selected.value}
            groups={[{ label: '', options: members.isPending ? [] : choices }]}
            searchRef={sheetSearch}
            search={{
              label: t('view.searchPeople'),
              value: search,
              maxLength: LIST_SEARCH_QUERY_MAX_LENGTH,
              onValueChange: setSearch,
            }}
            empty={
              <Text className="text-muted-foreground">
                {members.isPending ? t('view.loadingPeople') : t('view.noPeople')}
              </Text>
            }
            alert={readError(3, cn('items-center px-2 py-3'))}
            onValueChange={choose}
            onClose={() => setIsOpen(false)}
          />
        )}
      </>
    );
  }
  // The list of a combobox is no stop of Tab, which closes it (WAI-ARIA APG), so the error and
  // **Try again** follow the input outside it, and the list only says that the people are missing.
  return (
    <div ref={picker} className="flex flex-col gap-2">
      <Combobox
        items={choices}
        value={selected}
        filter={null}
        isItemEqualToValue={(item, value) => item.value === value.value}
        // The input shows the assignee while the list is closed and the search while it is open,
        // which starts empty, so the list starts with everyone.
        inputValue={isOpen ? search : currentName}
        onOpenChange={(open) => {
          setIsOpen(open);
          // Cleared on opening, never on closing: a failed search keeps its error and **Try again**
          // below the input, which Tab reaches after the list closes (#471).
          if (open) {
            setSearch('');
          }
        }}
        onInputValueChange={(text, details) => {
          // Choosing a person writes their name into the input; only typing searches.
          if (details.reason === 'input-change' || details.reason === 'input-clear') {
            setSearch(text);
          }
        }}
        onValueChange={(choice) => {
          // Clearing the input sets no value (#161): only a choice changes the assignee.
          if (choice !== null) {
            choose(choice.value);
          }
        }}
      >
        <ComboboxInput
          ref={ref as Ref<HTMLInputElement>}
          aria-label={label}
          // Only an error of its own: in a form, the field links its error itself.
          {...(describedBy === undefined ? {} : { 'aria-describedby': describedBy })}
          pending={pending}
          placeholder={currentName}
          maxLength={LIST_SEARCH_QUERY_MAX_LENGTH}
        />
        <ComboboxContent>
          {/* Mounted in every state, so its text is announced; empty after an error and while
           **Try again** reads the people again (#303, #608). */}
          <ComboboxEmpty>{peopleRead.error !== null ? '' : t('view.noPeople')}</ComboboxEmpty>
          <ComboboxList aria-label={t('view.people')}>
            {(choice: PickerOption) => (
              <ComboboxItem key={choice.value} value={choice}>
                {choice.label}
              </ComboboxItem>
            )}
          </ComboboxList>
          {/* A polite live region, filled while the read failed: the rest of the page may be
              hidden from assistive technologies while the list is open. */}
          <ComboboxStatus>
            {peopleRead.error !== null ? t('view.peopleLoadFailed') : ''}
          </ComboboxStatus>
        </ComboboxContent>
      </Combobox>
      {readError(headingLevel)}
    </div>
  );
}

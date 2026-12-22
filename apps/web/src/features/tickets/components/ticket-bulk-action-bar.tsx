'use client';

import { useQuery } from '@tanstack/react-query';
import type { BulkTicketChange, TicketListItem } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { TABLET_MEDIA_QUERY, useMediaQuery } from '@trybun/ui/hooks/use-media-query';
import { type Ref, useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorRetry } from '../../app-shell/components/query-error-retry.js';
import { useBottomBarHeight } from '../../app-shell/use-bottom-bar-height.js';
import { useQueryRetry } from '../../app-shell/use-query-retry.js';
import { assignableMembersQueryOptions } from '../queries.js';
import type { PickerGroup } from './field-sheet.js';
import { FieldPicker } from './field-picker.js';
import { STATUS_KINDS } from './status-control.js';
import { usePersonName } from '../../users/components/person-name.js';

const ME = 'me';
const NONE = 'none';

/**
 * The bulk action bar (§8.1, S1-13): "{count} selected", **Status**, **Priority**, **Assignee**
 * and **Clear selection** – above the table from the tablet width on, fixed at the bottom with the
 * safe area on phones (§18.6). An action is offered while one selected ticket allows it; tickets
 * that do not are sent anyway and come back as "not permitted" – the UI never derives
 * permissions from results (§18.3). A failed read of the people who can be assigned shows its error
 * with **Try again** (#471) – in the bar from the tablet breakpoint on, outside the list of
 * **Assignee**, and in its bottom sheet on phones, where a taller fixed bar would cover the end of
 * the list – while **Assign to me** and **Unassigned** stay.
 *
 * While a change is sent, the picker that sent it is pending and keeps the focus, and the other
 * pickers and **Clear selection** take no press but keep it too (`aria-disabled`, §18.5; React
 * Aria's pending button). A change refused as a whole shows its error at the bar, under the
 * pickers, linked to the picker that sent it (`ControlError`, §18 situation map, item 7); bulk
 * reject keeps its dialog – rendered by the list, as the bar leaves with a full success – open,
 * pending, with the refusal inside.
 */
export function TicketBulkActionBar({
  selected,
  currentUserId,
  pendingField,
  onChange,
  onClear,
  onReject,
  countRef,
}: {
  selected: TicketListItem[];
  currentUserId: string;
  /** The field of the change being sent, `null` while none is. */
  pendingField: BulkTicketChange['field'] | null;
  /** Sends the change; rejects when the change is refused as a whole. */
  onChange: (change: BulkTicketChange) => Promise<void>;
  onClear: () => void;
  /** Opens the reason dialog of a bulk rejection, which the list renders: the bar may leave. */
  onReject: () => void;
  /** The count of the selection, which the list says when the person changes it. */
  countRef?: Ref<HTMLParagraphElement>;
}) {
  const t = useTranslations('tickets');
  const personName = usePersonName();
  const errorMessage = useErrorMessage();
  const isPending = pendingField !== null;
  const error = useControlError();
  const [refusedField, setRefusedField] = useState<BulkTicketChange['field'] | null>(null);
  const send = (change: BulkTicketChange) => {
    error.clear();
    onChange(change).catch((refusal: unknown) => {
      setRefusedField(change.field);
      error.show(errorMessage(refusal));
    });
  };
  const describedBy = (field: BulkTicketChange['field']) =>
    refusedField === field ? error.describedBy : undefined;
  const isTablet = useMediaQuery(TABLET_MEDIA_QUERY);
  const allows = (...actions: TicketListItem['allowedActions']) =>
    selected.some((ticket) => actions.some((action) => ticket.allowedActions.includes(action)));
  const projectIds = new Set(selected.map((ticket) => ticket.projectId));
  // Other people only when every ticket is in one project and the person may assign them (Q13).
  const [projectId] = projectIds;
  const canAssignOthers =
    projectIds.size === 1 && selected.every((ticket) => ticket.allowedActions.includes('assign'));
  const peopleOptions = assignableMembersQueryOptions(browserApiClient, projectId ?? '', '');
  const people = useQuery({
    ...peopleOptions,
    enabled: canAssignOthers && projectId !== undefined,
  });

  // Only while the selection offers the people: a later selection disables the query, which keeps
  // its error. A refusal says when to try again; **Try again** reads the people again, so it offers
  // no **Reload page**, which would drop the selection (§18.5). People who are read take the
  // button away: the picker of **Assignee** takes the focus – the first choice in its bottom sheet.
  const peopleRead = useQueryRetry(people, peopleOptions.queryKey);
  const assigneePicker = useRef<HTMLButtonElement>(null);
  // On phones the bar is fixed over the bottom navigation: the page keeps a focused row clear of it.
  const bar = useRef<HTMLDivElement>(null);
  useBottomBarHeight(bar);
  const assigneeSheet = useRef<HTMLDivElement>(null);
  const readError = (level: 2 | 3, className: string, successFocus: () => HTMLElement | null) =>
    canAssignOthers &&
    peopleRead.error !== null && (
      <QueryErrorRetry
        error={peopleRead.error}
        isFetching={people.isFetching}
        isPaused={people.isPaused}
        onRetry={peopleRead.retry}
        successFocus={successFocus}
        message={errorMessage(peopleRead.error)}
        headingLevel={level}
        className={className}
      />
    );

  const statusGroups: PickerGroup[] = STATUS_KINDS.map(({ kind, statuses }) => ({
    label: t(`status.kinds.${kind}`),
    options: statuses
      .filter((status) => status !== 'duplicate')
      .map((status) => ({ value: status, label: t(`statuses.${status}`) })),
  }));
  const priorityGroups: PickerGroup[] = [
    {
      label: '',
      options: (['low', 'normal', 'high', 'critical'] as const).map((priority) => ({
        value: priority,
        label: t(`priorities.${priority}`),
      })),
    },
  ];
  const assigneeGroups: PickerGroup[] = [
    {
      label: '',
      options: [
        { value: ME, label: t('list.bulk.assignToMe') },
        { value: NONE, label: t('list.bulk.unassigned') },
      ],
    },
    ...(canAssignOthers
      ? [
          {
            label: t('list.bulk.people'),
            options: (people.data?.items ?? [])
              .filter(({ user }) => user.id !== currentUserId)
              .map(({ user }) => ({ value: user.id, label: personName(user) })),
          },
        ]
      : []),
  ];

  return (
    <div
      ref={bar}
      data-slot="bulk-action-bar"
      role="region"
      aria-label={t('list.selection.bar')}
      className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 border-t border-border bg-background p-3 pb-above-bottom-nav-3 shadow-overlay md:static md:z-auto md:flex-row md:flex-wrap md:items-center md:rounded-container md:border md:p-2 md:shadow-none"
    >
      {/* No live region of its own: the list says the count when the person changes the
          selection (`announceFromElement`, item 47). */}
      <Text ref={countRef} variant="body-strong" className="md:mr-2">
        {t('list.selection.selected', { count: selected.length })}
      </Text>
      <div className="grid grid-cols-3 gap-2 md:flex md:flex-wrap">
        {allows('change_status') && (
          <FieldPicker
            label={t('list.bulk.status')}
            placeholder={t('list.bulk.status')}
            value={null}
            groups={statusGroups}
            unavailable={isPending}
            pending={pendingField === 'status'}
            describedBy={describedBy('status')}
            onValueChange={(status) => {
              if (status === 'rejected') {
                error.clear();
                onReject();
                return;
              }
              send({
                field: 'status',
                status: status as Exclude<TicketListItem['status'], 'duplicate' | 'rejected'>,
              });
            }}
          />
        )}
        {allows('update_fields') && (
          <FieldPicker
            label={t('list.bulk.priority')}
            placeholder={t('list.bulk.priority')}
            value={null}
            groups={priorityGroups}
            unavailable={isPending}
            pending={pendingField === 'priority'}
            describedBy={describedBy('priority')}
            onValueChange={(priority) =>
              send({ field: 'priority', priority: priority as TicketListItem['priority'] })
            }
          />
        )}
        {allows('assign', 'assign_self') && (
          <FieldPicker
            label={t('list.bulk.assignee')}
            placeholder={t('list.bulk.assignee')}
            value={null}
            groups={assigneeGroups}
            unavailable={isPending}
            pending={pendingField === 'assignee'}
            describedBy={describedBy('assignee')}
            // `h3` under the `h2` title of the sheet.
            ref={assigneePicker}
            sheetBodyRef={assigneeSheet}
            alert={readError(3, cn('items-center px-2 py-3'), () =>
              assigneeSheet.current === null
                ? null
                : assigneeSheet.current.querySelector<HTMLElement>('[role="radio"]'),
            )}
            onValueChange={(value) =>
              send({
                field: 'assignee',
                assigneeId: value === ME ? currentUserId : value === NONE ? null : value,
              })
            }
          />
        )}
      </div>
      {/* From the tablet breakpoint on, where the bar is not fixed; on phones the bar keeps its
          height over the list and the error shows in the sheet of **Assignee** instead. Not
          rendered there at all: hidden, its pending button would still speak through the
          announcer of the page. */}
      {isTablet && readError(2, 'order-last basis-full', () => assigneePicker.current)}
      <Button
        type="button"
        variant="ghost"
        disabled={isPending}
        focusableWhenDisabled
        onClick={onClear}
        className="md:ml-auto"
      >
        {t('list.selection.clear')}
      </Button>
      <ControlError {...error.props} className="order-last basis-full" />
    </div>
  );
}

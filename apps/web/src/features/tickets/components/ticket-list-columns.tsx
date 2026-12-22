'use client';

import {
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
  type ReactTable,
  type RowSelectionState,
} from '@tanstack/react-table';
import type { TicketListItem, TicketListSort } from '@trybun/contracts/tickets';
import { Checkbox } from '@trybun/ui/components/checkbox';
import { Identifier } from '@trybun/ui/components/identifier';
import { TableCellLabel } from '@trybun/ui/components/table';
import { Text } from '@trybun/ui/components/text';
import { Timestamp } from '@trybun/ui/components/timestamp';
import { cn } from '@trybun/ui/lib/utils';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { createContext, use, useMemo } from 'react';
import { MAX_BULK_CHANGE_TICKETS } from '../ticket-list.js';
import { PriorityBadge } from './priority-badge.js';
import { StatusBadge } from './status-badge.js';
import { PersonName } from '../../users/components/person-name.js';

/** The features of the list's table (§18.5): the selection of the bulk actions. */
export const TICKET_TABLE_FEATURES = tableFeatures({ rowSelectionFeature });
export type TicketTable = ReactTable<typeof TICKET_TABLE_FEATURES, TicketListItem>;

const helper = createColumnHelper<typeof TICKET_TABLE_FEATURES, TicketListItem>();

/** The address of a ticket's view (S1-10). */
export function ticketHref(ticket: Pick<TicketListItem, 'identifier'>): string {
  return `/tickets/${ticket.identifier}`;
}

/** The sort key of the sortable columns; the other columns are not sortable (Q8). */
export const SORT_OF_COLUMN: Readonly<Partial<Record<string, TicketListSort>>> = {
  identifier: 'identifier',
  status: 'status',
  priority: 'priority',
  updated: 'updatedAt',
};

/**
 * The classes of the columns (§2.9): the text of every column but the checkbox and the
 * identifier may wrap, so the table fits the content area from the tablet width on and nothing –
 * above all the row actions in the title cell – hides behind horizontal scrolling. The title
 * takes the remaining width; the labels of the other columns take the width of their text up to
 * the limit of `TicketTable` – except on a large tablet (`lg` to `xl`), where they wrap at their
 * spaces. Tablets hide type, project and organization, and the title cell
 * shows the type below the title; the type is a column from the desktop width (`xl`) on, project
 * and organization from `2xl` on, so that from 1280 to 1535 px the remaining labels fit on one line
 * (#581, step 5d).
 */
export const COLUMN_CLASS: Readonly<Partial<Record<string, string>>> = {
  title: cn('w-full min-w-28 whitespace-normal'),
  status: cn('whitespace-normal'),
  priority: cn('whitespace-normal'),
  type: cn('hidden whitespace-normal xl:table-cell'),
  assignee: cn('whitespace-normal'),
  project: cn('hidden whitespace-normal 2xl:table-cell'),
  organization: cn('hidden whitespace-normal 2xl:table-cell'),
  updated: cn('whitespace-normal'),
};

/** Whether one more ticket may be selected (§8.1): at most 100 at once. */
export function canSelectMore(selection: RowSelectionState): boolean {
  return Object.keys(selection).length < MAX_BULK_CHANGE_TICKETS;
}

/**
 * Tells the list that the person changed the selection with a checkbox – its count is then said
 * (§18 situation map, item 47). Called from `onCheckedChange`, which a disabled checkbox at the
 * limit never calls, so a press that changes nothing never marks a later reading as the person's.
 */
export const SelectionChangedByPerson = createContext<() => void>(() => {});

/** The checkbox of a ticket, disabled once 100 others are selected. */
export function TicketCheckbox({
  table,
  ticket,
  isSelected,
}: {
  table: TicketTable;
  ticket: TicketListItem;
  isSelected: boolean;
}) {
  const t = useTranslations('tickets.list.selection');
  const isDisabled = !isSelected && !canSelectMore(table.state.rowSelection);
  const changedByPerson = use(SelectionChangedByPerson);
  return (
    <Checkbox
      checked={isSelected}
      disabled={isDisabled}
      aria-label={t('selectTicket', { identifier: ticket.identifier })}
      // Where the focus returns when the bulk bar leaves (`TicketResults`).
      data-selection-checkbox=""
      title={isDisabled ? t('limit') : undefined}
      onCheckedChange={(checked) => {
        changedByPerson();
        table.getRow(ticket.id).toggleSelected(checked);
      }}
    />
  );
}

/** The assignee of a ticket, or the text of its absence. */
function AssigneeName({ person }: { person: TicketListItem['assignee'] }) {
  const t = useTranslations('tickets');
  if (person === null) {
    return <span className="text-muted-foreground">{t('view.unassigned')}</span>;
  }
  return <PersonName person={person} />;
}

/** The fields of a ticket the list shows as text (its type); a status and a priority are badges. */
export function useTicketFieldLabels() {
  const t = useTranslations('tickets');
  return useMemo(
    () => ({
      type: (ticket: TicketListItem) =>
        ticket.type === null ? t('view.notSet') : t(`types.${ticket.type}`),
    }),
    [t],
  );
}

function UpdatedTime({ ticket }: { ticket: TicketListItem }) {
  return <Timestamp value={ticket.updatedAt} relative className="text-muted-foreground" />;
}

export { AssigneeName, UpdatedTime };

/**
 * The columns of the table (§8.1, S1-13): the selection, identifier, title, status, priority,
 * type, assignee, project, the organization while organizations exist (§7.3) and the last update.
 */
export function useTicketColumns(organizationsExist: boolean) {
  const t = useTranslations('tickets.list');
  const labels = useTicketFieldLabels();
  return useMemo(
    () =>
      helper.columns([
        // The renderings draw the checkbox themselves: it needs the table's selection.
        helper.display({ id: 'select', header: () => t('columns.select'), cell: () => null }),
        helper.accessor('identifier', {
          id: 'identifier',
          header: () => t('columns.identifier'),
          cell: ({ row }) => <Identifier>{row.original.identifier}</Identifier>,
        }),
        helper.accessor('title', {
          id: 'title',
          header: () => t('columns.title'),
          // Tablets hide the type column, so the title cell shows the type below the title until
          // the desktop width (§8.1). The title column takes the free width and is at least 112 px
          // wide, so the type stays on one line in English and Polish; a longer translation wraps
          // in the cell instead of widening the table (#295). A word of the title longer than the
          // column – an order number, a pasted address – breaks inside it for the same reason
          // (`overflow-wrap: anywhere` lowers the column's min-content width; `break-word` would not).
          cell: ({ row }) => (
            <div className="flex flex-col gap-0.5">
              <Link
                href={ticketHref(row.original)}
                className="line-clamp-2 type-body-strong wrap-anywhere hover:underline focus-visible:underline"
                {...loadMoreItem(row.original.id)}
              >
                {row.original.title}
              </Link>
              <Text
                render={<span />}
                variant="caption"
                className="wrap-anywhere hyphens-auto text-muted-foreground xl:hidden"
              >
                {labels.type(row.original)}
              </Text>
            </div>
          ),
        }),
        helper.accessor('status', {
          id: 'status',
          header: () => t('columns.status'),
          cell: ({ row }) => (
            <TableCellLabel>
              <StatusBadge status={row.original.status} />
            </TableCellLabel>
          ),
        }),
        helper.accessor('priority', {
          id: 'priority',
          header: () => t('columns.priority'),
          cell: ({ row }) => (
            <TableCellLabel>
              <PriorityBadge priority={row.original.priority} />
            </TableCellLabel>
          ),
        }),
        helper.accessor('type', {
          id: 'type',
          header: () => t('columns.type'),
          cell: ({ row }) => <TableCellLabel>{labels.type(row.original)}</TableCellLabel>,
        }),
        helper.accessor('assignee', {
          id: 'assignee',
          header: () => t('columns.assignee'),
          cell: ({ row }) => (
            <TableCellLabel>
              <AssigneeName person={row.original.assignee} />
            </TableCellLabel>
          ),
        }),
        helper.accessor((ticket) => ticket.project.key, {
          id: 'project',
          header: () => t('columns.project'),
          cell: ({ row }) => <TableCellLabel>{row.original.project.name}</TableCellLabel>,
        }),
        ...(organizationsExist
          ? [
              helper.accessor((ticket) => ticket.organization?.name ?? '', {
                id: 'organization',
                header: () => t('columns.organization'),
                cell: ({ row }) => (
                  <TableCellLabel>{row.original.organization?.name ?? ''}</TableCellLabel>
                ),
              }),
            ]
          : []),
        helper.accessor('updatedAt', {
          id: 'updated',
          header: () => t('columns.updated'),
          cell: ({ row }) => (
            <TableCellLabel>
              <UpdatedTime ticket={row.original} />
            </TableCellLabel>
          ),
        }),
      ]),
    [t, labels, organizationsExist],
  );
}

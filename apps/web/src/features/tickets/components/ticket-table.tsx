'use client';

import type { TicketListItem } from '@trybun/contracts/tickets';
import { Checkbox } from '@trybun/ui/components/checkbox';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableCellLabel,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
  TableSortButton,
  type TableLabelReserve,
  type TableSortDirection,
} from '@trybun/ui/components/table';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { use } from 'react';
import type { TicketListSorting } from '../ticket-list.js';
import { MAX_BULK_CHANGE_TICKETS } from '../ticket-list.js';
import {
  COLUMN_CLASS,
  SelectionChangedByPerson,
  SORT_OF_COLUMN,
  TicketCheckbox,
  type TicketTable as TicketTableInstance,
} from './ticket-list-columns.js';

function directionOf(sorting: TicketListSorting, columnId: string): TableSortDirection | undefined {
  const sort = SORT_OF_COLUMN[columnId];
  if (sort === undefined) {
    return undefined;
  }
  if (sort !== sorting.sort) {
    return 'none';
  }
  return sorting.order === 'asc' ? 'ascending' : 'descending';
}

/**
 * The header checkbox: selects the loaded tickets, at most 100 (§8.1), or clears the selection
 * while some are selected.
 */
function SelectAllCheckbox({ table }: { table: TicketTableInstance }) {
  const t = useTranslations('tickets.list.selection');
  const rows = table.getRowModel().rows;
  const count = Object.keys(table.state.rowSelection).length;
  const changedByPerson = use(SelectionChangedByPerson);
  const isAll = count > 0 && count === Math.min(rows.length, MAX_BULK_CHANGE_TICKETS);
  return (
    <Checkbox
      checked={isAll}
      indeterminate={count > 0 && !isAll}
      aria-label={t('selectAll')}
      data-selection-checkbox=""
      disabled={rows.length === 0}
      onCheckedChange={() => {
        changedByPerson();
        table.setRowSelection(
          count > 0
            ? {}
            : Object.fromEntries(
                rows.slice(0, MAX_BULK_CHANGE_TICKETS).map((row) => [row.id, true]),
              ),
        );
      }}
    />
  );
}

/**
 * The columns outside the label shares, whose width the table measures (§18.6): the checkbox and
 * the identifier – a project key has up to ten characters – at their width, the title at its
 * narrowest.
 */
const LABEL_RESERVE: Readonly<Partial<Record<string, TableLabelReserve>>> = {
  select: 'width',
  identifier: 'width',
  title: 'min-width',
};

/**
 * The list as a table on tablets and desktops (§8.1, §18.5): rendered from the table's row model
 * and selection, like the cards of phones. A sortable column's header is a button with
 * `aria-sort`; `onSort` changes the URL.
 */
export function TicketTable({
  table,
  sorting,
  onSort,
  rowActions,
}: {
  table: TicketTableInstance;
  sorting: TicketListSorting;
  onSort: (columnId: string) => void;
  rowActions?: (ticket: TicketListItem) => React.ReactNode;
}) {
  const t = useTranslations('tickets.list');
  // Without organizations the table has no organization column (§8.1), so one narrow column less
  // shares the width from `2xl` on.
  const hasOrganizationColumn = table
    .getAllLeafColumns()
    .some((column) => column.id === 'organization');
  return (
    // The labels of the narrow columns take the width of their text and wrap only beyond their
    // share of the table's width (#295, #581 step 5d-1), so a short value stays on one line and a
    // long one – often a translation – cannot widen the table. The share divides the width less
    // the checkbox, the identifier and the narrowest title, measured by the table (`labelReserve`;
    // 240 px – 44 + 83 + 112 for the demo keys – on the server and before the first measurement),
    // among the narrow columns visible at a width: four below `lg`, five from `xl`
    // (project and organization hidden), seven from `2xl` – six without organizations. A large tablet (`lg` to `xl`) has no
    // limit: its labels wrap at their spaces, which leaves the title more room than a share would
    // (8 instead of 7 demo tickets at 1024 × 768 px), and its four columns fit in every language.
    <Table
      className={cn(
        'table-label-reserved-60 max-lg:table-label-share-4 xl:table-label-share-5',
        hasOrganizationColumn ? '2xl:table-label-share-7' : '2xl:table-label-share-6',
      )}
    >
      <TableCaption visuallyHidden>{t('title')}</TableCaption>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id}>
            {group.headers.map((header) => {
              const direction = directionOf(sorting, header.column.id);
              return (
                <TableHead
                  key={header.id}
                  sortDirection={direction}
                  labelReserve={LABEL_RESERVE[header.column.id]}
                  className={COLUMN_CLASS[header.column.id]}
                >
                  {header.column.id === 'select' ? (
                    <SelectAllCheckbox table={table} />
                  ) : direction === undefined ? (
                    <TableCellLabel>
                      <table.FlexRender header={header} />
                    </TableCellLabel>
                  ) : (
                    <TableSortButton type="button" onClick={() => onSort(header.column.id)}>
                      <table.FlexRender header={header} />
                    </TableSortButton>
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => {
          const isSelected = row.getIsSelected();
          return (
            <TableRow key={row.id} data-state={isSelected ? 'selected' : undefined}>
              {row.getAllCells().map((cell) =>
                cell.column.id === 'identifier' ? (
                  // The identifier names the ticket of the row: short, and without the actions
                  // the title cell may hold, which a screen reader would repeat with every cell.
                  <TableRowHeader
                    key={cell.id}
                    className={cn('type-body', COLUMN_CLASS[cell.column.id])}
                  >
                    <table.FlexRender cell={cell} />
                  </TableRowHeader>
                ) : (
                  <TableCell key={cell.id} className={cn(COLUMN_CLASS[cell.column.id])}>
                    {cell.column.id === 'select' ? (
                      <TicketCheckbox table={table} ticket={row.original} isSelected={isSelected} />
                    ) : cell.column.id === 'title' && rowActions !== undefined ? (
                      // The row actions sit under the title, as on the cards of phones, so they
                      // are never behind horizontal scrolling (S1-13 QA).
                      <div className="flex flex-col gap-2">
                        <table.FlexRender cell={cell} />
                        {rowActions(row.original)}
                      </div>
                    ) : (
                      <table.FlexRender cell={cell} />
                    )}
                  </TableCell>
                ),
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

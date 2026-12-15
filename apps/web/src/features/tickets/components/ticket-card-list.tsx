'use client';

import type { TicketListItem } from '@trybun/contracts/tickets';
import { Identifier } from '@trybun/ui/components/identifier';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import Link from 'next/link';
import { useKeepFocusInList } from '@trybun/ui/hooks/use-keep-focus-in-list';
import { useRef, type ReactNode } from 'react';
import { PriorityBadge } from './priority-badge.js';
import { StatusBadge } from './status-badge.js';
import {
  AssigneeName,
  TicketCheckbox,
  type TicketTable,
  ticketHref,
  useTicketFieldLabels,
} from './ticket-list-columns.js';

/**
 * The list as cards on phones (§2.9, S1-13 Q14): one card per row of the same row model and
 * selection as the table, with the identifier and the type ("Not set" without one) on one line,
 * the title (two lines at most), the status, the priority, the assignee and a 44 px checkbox –
 * always visible, never a long press (Rule 9). The separator is hidden from assistive technology,
 * so the link's name is the identifier, the type and the title (§8.1). A card that leaves with the
 * focus – a decided sharing request in its view – gives the focus to the next card.
 */
export function TicketCardList({
  table,
  rowActions,
}: {
  table: TicketTable;
  rowActions?: (ticket: TicketListItem) => ReactNode;
}) {
  const labels = useTicketFieldLabels();
  // A card that leaves with the focus gives it to the next card (§18.5, #775).
  const list = useRef<HTMLUListElement>(null);
  useKeepFocusInList(list);
  return (
    <ul ref={list} className="flex flex-col gap-2">
      {table.getRowModel().rows.map((row) => {
        const ticket = row.original;
        const isSelected = row.getIsSelected();
        return (
          <li
            key={row.id}
            data-state={isSelected ? 'selected' : undefined}
            className={cn(
              'flex gap-1 rounded-container border border-border bg-card p-2 text-card-foreground',
              // The same selected background as a table row; the checkbox is the second cue.
              isSelected && 'bg-selected',
            )}
          >
            <span className="flex size-11 shrink-0 items-center justify-center">
              <TicketCheckbox table={table} ticket={ticket} isSelected={isSelected} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
              <Link
                href={ticketHref(ticket)}
                className="flex min-h-11 flex-col gap-0.5"
                {...loadMoreItem(ticket.id)}
              >
                <span className="type-caption text-muted-foreground">
                  <Identifier>{ticket.identifier}</Identifier> <span aria-hidden="true">·</span>{' '}
                  <span>{labels.type(ticket)}</span>
                </span>{' '}
                {/* The space separates the type and the title in the link's name; a flex
                    container does not render it. */}
                <Text render={<span />} variant="body-strong" className="line-clamp-2">
                  {ticket.title}
                </Text>
              </Link>
              <div className="flex flex-wrap items-center gap-2 type-body">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <span className="truncate">
                  <AssigneeName person={ticket.assignee} />
                </span>
              </div>
              {rowActions?.(ticket)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

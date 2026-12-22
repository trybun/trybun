'use client';

import { keepPreviousData, useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { type RowSelectionState, useTable } from '@tanstack/react-table';
import {
  type BulkChangeResult,
  type BulkTicketChange,
  MAX_TICKET_FILTER_VALUES,
  type TicketListFilters,
  type TicketListItem,
  type TicketListItemResponse,
} from '@trybun/contracts/tickets';
import { Button, buttonVariants } from '@trybun/ui/components/button';
import { Empty } from '@trybun/ui/components/empty';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import { Tabs, TabsList, TabsTrigger } from '@trybun/ui/components/tabs';
import { Text } from '@trybun/ui/components/text';
import { announceChange, toast } from '@trybun/ui/components/toast';
import { announceFromElement } from '@trybun/ui/lib/announce-from-element';
import { isFocusLost } from '@trybun/ui/lib/keep-focus-in-list';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { cn } from '@trybun/ui/lib/utils';
import { SearchXIcon, TicketIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { useEmptyAnnouncement } from '../../app-shell/use-empty-announcement.js';
import { type TicketVersion, useBulkChangeTickets } from '../mutations.js';
import { newTicketHref } from '../hrefs.js';
import { ticketListInfiniteQueryOptions } from '../queries.js';
import {
  predefinedViewSchema,
  stateOfView,
  TICKET_LIST_HEADING_ID,
  type TicketListFilterKey,
  type TicketListSorting,
  type TicketListState,
  type TicketListView,
  ticketListHref,
  withFilters,
} from '../ticket-list.js';
import type { UnchangedTicket } from './bulk-change-result-dialog.js';
import { LazyBulkChangeResultDialog, LazyBulkRejectDialog } from './lazy-bulk-dialogs.js';
import { LazyRefuseSharingDialog, LazyShareDialog } from './lazy-sharing-dialogs.js';
import { TicketBulkActionBar } from './ticket-bulk-action-bar.js';
import { TicketCardList } from './ticket-card-list.js';
import { TicketFilterBar, TicketSortSelect } from './ticket-filter-bar.js';
import {
  SelectionChangedByPerson,
  SORT_OF_COLUMN,
  TICKET_TABLE_FEATURES,
  ticketHref,
  useTicketColumns,
} from './ticket-list-columns.js';
import { TicketTable } from './ticket-table.js';

const VIEWS: readonly TicketListView[] = [...predefinedViewSchema.options, 'custom'];

/** A list item of a team account: the team's shape (§3.2). */
function isTeamItem(item: TicketListItemResponse): item is TicketListItem {
  return 'status' in item;
}

const NO_ITEMS: TicketListItem[] = [];
const NO_FILTER_KEYS: readonly TicketListFilterKey[] = [];

/** The open result dialog of a bulk change. */
interface BulkOutcome {
  change: BulkTicketChange;
  changed: number;
  total: number;
  unchanged: UnchangedTicket[];
  left: number;
}

/**
 * The view picker (§8.1): the predefined views as tabs from the tablet width on, a select on
 * phones. After a filter change no predefined view is marked ("Custom filter").
 */
function TicketViewPicker({
  view,
  onViewChange,
}: {
  view: TicketListView;
  onViewChange: (view: TicketListView) => void;
}) {
  const t = useTranslations('tickets.list.views');
  const items = VIEWS.map((value) => ({ value, label: t(value) }));
  const choose = (next: unknown) => {
    const value = VIEWS.find((candidate) => candidate === next);
    if (value !== undefined && value !== view) {
      onViewChange(value);
    }
  };
  return (
    <>
      <div className="md:hidden">
        <Select items={items} value={view} onValueChange={choose}>
          <SelectTrigger aria-label={t('label')} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Tabs value={view} onValueChange={choose} className="hidden md:flex">
        <TabsList aria-label={t('label')} className="flex-wrap">
          {VIEWS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(value)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </>
  );
}

/**
 * A sharing action shrinks and wraps its label between words – within a word only when one word
 * is wider than the title cell – so in every language it stays inside the cell instead of drawing
 * over the Status column (#296); a `Button` does not shrink by default. Its height follows the
 * lines, also at the compact desktop size, as the time zone button of the account settings does.
 */
const SHARING_ACTION_CLASS = cn(
  'h-auto min-h-control-sm shrink py-2 text-center wrap-anywhere whitespace-normal xl:pointer-fine:py-1',
);

/** The actions on a pending sharing request (S1-13 Q11), by its `allowedActions`. */
function SharingActions({ ticket }: { ticket: TicketListItem }) {
  const t = useTranslations('tickets.list.sharing');
  const [dialog, setDialog] = useState<'approve' | 'refuse' | null>(null);
  const version: TicketVersion = ticket;
  // A decided request leaves Pending sharing approvals with its row: the outcome is said, and the
  // list gives the focus to the same action of the next request (`TableBody`, §18.5; #719 step
  // 4b2a).
  return (
    <div className="flex flex-wrap gap-2">
      {ticket.allowedActions.includes('approve_sharing') && (
        <Button
          type="button"
          size="sm"
          className={SHARING_ACTION_CLASS}
          onClick={() => setDialog('approve')}
        >
          {t('approve')}
        </Button>
      )}
      {ticket.allowedActions.includes('reject_sharing') && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={SHARING_ACTION_CLASS}
          onClick={() => setDialog('refuse')}
        >
          {t('refuse')}
        </Button>
      )}
      {dialog === 'approve' && (
        <LazyShareDialog
          ticket={version}
          approve
          viewHref={ticketHref(ticket)}
          onDone={() => announceChange(t('approved', { identifier: ticket.identifier }))}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'refuse' && (
        <LazyRefuseSharingDialog
          ticket={version}
          onDone={() => announceChange(t('refused', { identifier: ticket.identifier }))}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

/** The tickets of the list's state, page by page (§18.4), with the key of their query. */
function useTicketListQuery(state: TicketListState) {
  const options = ticketListInfiniteQueryOptions(browserApiClient, state);
  // A filter applies at once (#279): while the next page loads, the rows of the last one stay.
  const tickets = useInfiniteQuery({ ...options, placeholderData: keepPreviousData });
  return { tickets, queryKey: options.queryKey };
}

type TicketListQuery = ReturnType<typeof useTicketListQuery>['tickets'];

/**
 * The team's ticket list (§8.1, S1-13): the view picker, the filter bar and the tickets. The
 * filter bar stays mounted across a change of the address, so an open picker stays open while its
 * changes apply (#279); the tickets render anew for every address, which clears the selection
 * (Q17). All state but the selection lives in the URL (§18.5). A filter of the address that kept
 * only its first values (`filtersOverLimit`) is named below the filter bar (#291).
 */
export function TicketList({
  state,
  currentUserId,
  organizationsExist,
  filtersOverLimit = NO_FILTER_KEYS,
}: {
  state: TicketListState;
  currentUserId: string;
  organizationsExist: boolean;
  filtersOverLimit?: readonly TicketListFilterKey[];
}) {
  const tf = useTranslations('tickets.list.filters');
  const router = useRouter();
  const go = (next: TicketListState) => router.replace(ticketListHref(next), { scroll: false });
  const { tickets, queryKey } = useTicketListQuery(state);
  const isEmpty =
    tickets.isSuccess &&
    !tickets.isPlaceholderData &&
    !tickets.data.pages.some((page) => page.items.some(isTeamItem));
  // A change of the view or the filters that leaves the list empty is said (WCAG 4.1.3).
  useEmptyAnnouncement(isEmpty, ticketListHref(state), useTicketListEmpty(state).title);
  // The chips and the pickers show a change at once, before the server renders the new address.
  const [, startTransition] = useTransition();
  const [filters, setOptimisticFilters] = useOptimistic(state.filters);
  const sorting: TicketListSorting = { sort: state.sort, order: state.order };

  return (
    // Room for the bar fixed at the bottom of phones, also when its error makes it taller.
    <div className="flex flex-col gap-4 pb-below-bottom-bar-40 md:pb-0">
      <TicketViewPicker view={state.view} onViewChange={(view) => go(stateOfView(view))} />
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <TicketFilterBar
          filters={filters}
          organizationsExist={organizationsExist}
          onFiltersChange={(next: TicketListFilters) =>
            startTransition(() => {
              setOptimisticFilters(next);
              go(withFilters(state, next));
            })
          }
        />
        <TicketSortSelect sorting={sorting} onSortingChange={(next) => go({ ...state, ...next })} />
      </div>
      {/* Rendered with the page from the address, so a note rather than a live region. */}
      {filtersOverLimit.map((key) => (
        <Text key={key} className="text-muted-foreground">
          {tf('overLimit', { filter: tf(`names.${key}`), count: MAX_TICKET_FILTER_VALUES })}
        </Text>
      ))}
      <TicketResults
        key={ticketListHref(state)}
        state={state}
        tickets={tickets}
        queryKey={queryKey}
        currentUserId={currentUserId}
        organizationsExist={organizationsExist}
        onStateChange={go}
        onClearFilters={() =>
          // As the Clear filters of the filter bar: the chips go at once.
          startTransition(() => {
            setOptimisticFilters({});
            go(withFilters(state, {}));
          })
        }
      />
    </div>
  );
}

/**
 * The place in the list where the focus returns when the bulk bar has left: the checkbox of the
 * selection used last, while it is on the page – of the layout shown, as the table and the cards
 * are both rendered and switched by CSS –, else the heading of the list.
 */
function selectionPlace(checkbox: HTMLElement | null): HTMLElement | null {
  if (checkbox?.isConnected === true) {
    const name = checkbox.getAttribute('aria-label') ?? '';
    const shown = [
      checkbox,
      ...document.querySelectorAll<HTMLElement>(
        `[data-selection-checkbox][aria-label="${CSS.escape(name)}"]`,
      ),
    ].find((element) => typeof element.checkVisibility !== 'function' || element.checkVisibility());
    if (shown !== undefined) {
      return shown;
    }
  }
  return document.getElementById(TICKET_LIST_HEADING_ID);
}

/**
 * The tickets of the list: as a table from the tablet width on and as cards on phones – both from
 * one TanStack Table row model and selection (Q14), switched by CSS so the server's HTML is right
 * on every device – **Show more** (Q19), and the bulk actions with their results (Q1, Q17). While
 * the browser reads the first page, a status says so in place of the tickets (§18.5, #428).
 *
 * The bar leaves with the selection – after a change of every selected ticket or **Clear
 * selection** – and with it the control that held the focus. The focus then goes back to the
 * checkbox the person used last, of a row, a card or the header (React Spectrum's action bar
 * restores the focus to the collection), else, when that row left the list, to the heading of the
 * page – only when it fell to `<body>` (§18 situation map, item 7). The result of a full change is
 * the bulk toast, the recorded exception of the map, which stays until it is closed.
 */
function TicketResults({
  state,
  tickets,
  queryKey,
  currentUserId,
  organizationsExist,
  onStateChange: go,
  onClearFilters,
}: {
  state: TicketListState;
  tickets: TicketListQuery;
  queryKey: QueryKey;
  currentUserId: string;
  organizationsExist: boolean;
  onStateChange: (state: TicketListState) => void;
  onClearFilters: () => void;
}) {
  const t = useTranslations('tickets.list');
  const errorMessage = useErrorMessage();
  const list = useRef<HTMLDivElement>(null);
  const items = useMemo(
    () => tickets.data?.pages.flatMap((page) => page.items).filter(isTeamItem) ?? NO_ITEMS,
    [tickets.data],
  );
  const columns = useTicketColumns(organizationsExist);
  const table = useTable({
    features: TICKET_TABLE_FEATURES,
    columns,
    data: items,
    getRowId: (ticket) => ticket.id,
  });
  const bulkChange = useBulkChangeTickets();
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  // The selection whose rejection the reason dialog asks for: the dialog shows while that selection
  // stands and has tickets left – a new selection, or a reading of the list that emptied it,
  // closes it – and while its change is sent.
  const [rejecting, setRejecting] = useState<RowSelectionState | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  // The checkbox of the selection the person used last, where the focus returns when the bar
  // leaves; and whether it should, once the bar has left.
  const lastCheckbox = useRef<HTMLElement | null>(null);
  const returnsFocus = useRef(false);
  // The person changed the selection with a checkbox: the bar says its new count once rendered.
  const isSelectionChanged = useRef(false);
  const selectionCount = useRef<HTMLParagraphElement>(null);
  // Asks for the return once more: the reading of the list after a change may have taken the bar
  // away – its rows left the view – before the change's result is in.
  const [focusReturn, setFocusReturn] = useState(0);
  // Where the reject dialog gives the focus when it closes, decided when its change is in (`run`):
  // none while the result dialog takes it, the place in the list once the bar has left; else back
  // to its opener, the status picker of the bar.
  const rejectFocus = useRef<'opener' | 'result' | 'selection'>('opener');
  // The result toast shown last: a new result replaces it, as no toast closes by itself.
  const resultToast = useRef<string | null>(null);

  // A selected ticket that left the list (after a refetch) is no longer selected (Q17).
  const selected = items.filter((ticket) => table.state.rowSelection[ticket.id] === true);
  const sorting: TicketListSorting = { sort: state.sort, order: state.order };

  /**
   * Sends a bulk change and shows its result. A change refused as a whole rejects, for the place
   * that sent it to show (the bar, the reject dialog, the result dialog). `onSent` runs once the
   * results are in, before they show: the reject dialog closes then.
   */
  const run = async (
    change: BulkTicketChange,
    targets: TicketListItem[],
    left = 0,
    onSent?: () => void,
  ) => {
    const { results }: { results: BulkChangeResult[] } = await bulkChange.mutateAsync({
      tickets: targets,
      change,
    });
    const unchangedCount = results.filter((result) => result.status !== 200).length;
    rejectFocus.current = unchangedCount > 0 || left > 0 ? 'result' : 'selection';
    onSent?.();
    const byId = new Map(targets.map((ticket) => [ticket.id, ticket]));
    const unchanged = results.flatMap((result) => {
      const ticket = byId.get(result.id);
      return result.status === 200 || ticket === undefined ? [] : [{ ticket, result }];
    });
    const changed = results.length - unchanged.length;
    // Tickets that were not changed stay selected for Reload and retry (Q17).
    table.setRowSelection(Object.fromEntries(unchanged.map(({ ticket }) => [ticket.id, true])));
    if (unchanged.length === 0 && left === 0) {
      returnsFocus.current = true;
      setFocusReturn((count) => count + 1);
      setOutcome(null);
      const waiting = results.filter(
        (result) =>
          result.status === 200 &&
          change.field === 'status' &&
          change.status !== 'waiting_for_requester' &&
          'status' in result.ticket &&
          result.ticket.status === 'waiting_for_requester',
      ).length;
      if (resultToast.current !== null) {
        toast.close(resultToast.current);
      }
      resultToast.current = toast.add({
        title: t('bulk.updated', { count: changed }),
        description: waiting > 0 ? t('bulk.waiting', { count: waiting }) : undefined,
        type: 'success',
        // The recorded exception of the map: its bar has left, so the result stays until closed.
        timeout: 0,
      });
      return;
    }
    setOutcome({ change, changed, total: results.length, unchanged, left });
  };

  const retry = async () => {
    if (outcome === null) {
      return;
    }
    // One press, two requests in turn – the list, then the change: pending from the first to the
    // last (§18.5).
    setIsRetrying(true);
    setRetryError(null);
    try {
      await retryChange(outcome);
    } catch (refusal) {
      setRetryError(errorMessage(refusal));
    } finally {
      setIsRetrying(false);
    }
  };
  const retryChange = async (outcome: BulkOutcome) => {
    const refetched = await tickets.refetch();
    const current = new Map(
      (refetched.data?.pages.flatMap((page) => page.items).filter(isTeamItem) ?? []).map(
        (ticket) => [ticket.id, ticket],
      ),
    );
    const targets = outcome.unchanged.flatMap(({ ticket }) => {
      const fresh = current.get(ticket.id);
      return fresh === undefined ? [] : [fresh];
    });
    const left = outcome.unchanged.length - targets.length;
    if (targets.length === 0) {
      table.setRowSelection({});
      setOutcome({ ...outcome, changed: 0, total: 0, unchanged: [], left });
      return;
    }
    await run(outcome.change, targets, left);
  };

  // The count of the selection, said when the person's own checkbox changed it – never when a
  // reading of the list dropped a ticket (§18 situation map, item 47; question 14).
  useEffect(() => {
    if (isSelectionChanged.current) {
      isSelectionChanged.current = false;
      // The next change withdraws a count not said yet, so only the last one is said.
      return announceFromElement(selectionCount.current);
    }
  }, [selected.length]);
  useEffect(() => {
    if (selected.length === 0 && returnsFocus.current) {
      returnsFocus.current = false;
      // A dialog that held the focus gives it back itself (`finalFocus`).
      if (isFocusLost()) {
        const place = selectionPlace(lastCheckbox.current);
        if (place !== null) {
          moveFocusTo(place);
        }
      }
    }
  }, [selected.length, focusReturn]);

  const onSort = (columnId: string) => {
    const sort = SORT_OF_COLUMN[columnId];
    if (sort !== undefined) {
      go({
        ...state,
        sort,
        order: state.sort === sort && state.order === 'desc' ? 'asc' : 'desc',
      });
    }
  };
  const rowActions =
    state.view === 'pending_sharing_approvals'
      ? (ticket: TicketListItem) => <SharingActions ticket={ticket} />
      : undefined;

  return (
    <SelectionChangedByPerson
      value={() => {
        isSelectionChanged.current = true;
      }}
    >
      <div className="flex flex-col gap-4" aria-busy={tickets.isPlaceholderData}>
        {selected.length > 0 && (
          <TicketBulkActionBar
            selected={selected}
            currentUserId={currentUserId}
            countRef={selectionCount}
            pendingField={bulkChange.isPending ? bulkChange.variables.change.field : null}
            onChange={(change) => run(change, selected)}
            onClear={() => {
              returnsFocus.current = true;
              setFocusReturn((count) => count + 1);
              table.resetRowSelection();
            }}
            onReject={() => {
              rejectFocus.current = 'opener';
              setRejecting(table.state.rowSelection);
            }}
          />
        )}
        {rejecting !== null &&
          rejecting === table.state.rowSelection &&
          (selected.length > 0 || bulkChange.isPending) && (
            <LazyBulkRejectDialog
              count={selected.length}
              isPending={bulkChange.isPending}
              onReject={(rejectionReason) =>
                run({ field: 'status', status: 'rejected', rejectionReason }, selected, 0, () =>
                  setRejecting(null),
                )
              }
              onClose={() => setRejecting(null)}
              // Back to the status picker of the bar while it is there; once the bar has left with the
              // selection, to the place in the list; none while the result dialog takes it.
              finalFocus={() =>
                rejectFocus.current === 'result'
                  ? false
                  : rejectFocus.current === 'selection' ||
                      document.querySelector('[data-slot="bulk-action-bar"]') === null
                    ? selectionPlace(lastCheckbox.current)
                    : null
              }
            />
          )}
        {/* A refusal shows the wait of `Retry-After` (#433), `h2` under the `h1` of the page; the
          filters above stay usable. **Show more** tries a refused page again and keeps the loaded
          pages (#434). */}
        <InfiniteListState
          query={tickets}
          queryKey={queryKey}
          loadingText={t('loading')}
          errorMessage={() => t('loadFailed')}
          shows={isTeamItem}
          headingLevel={2}
          empty={<TicketListEmpty state={state} onClearFilters={onClearFilters} />}
          list={list}
        >
          {() => (
            // One element around the cards and the table, where **Show more** finds the new tickets.
            <div
              ref={list}
              className="contents"
              onFocus={(event) => {
                if (event.target.closest('[data-selection-checkbox]') !== null) {
                  lastCheckbox.current = event.target;
                }
              }}
            >
              <div className="md:hidden">
                <TicketCardList table={table} rowActions={rowActions} />
              </div>
              <div className="hidden md:block">
                <TicketTable
                  table={table}
                  sorting={sorting}
                  onSort={onSort}
                  rowActions={rowActions}
                />
              </div>
            </div>
          )}
        </InfiniteListState>
        {outcome !== null && (
          <LazyBulkChangeResultDialog
            changed={outcome.changed}
            total={outcome.total}
            unchanged={outcome.unchanged}
            left={outcome.left}
            isRetrying={isRetrying}
            isBusy={bulkChange.isPending || tickets.isRefetching}
            error={retryError}
            onRetry={() => void retry()}
            onClose={() => {
              setRetryError(null);
              setOutcome(null);
            }}
          />
        )}
      </div>
    </SelectionChangedByPerson>
  );
}

/**
 * What the empty list says for a state (#719 step 3c, ADR 0021): a predefined view, informational
 * with **Show all tickets** (#412); own filters, no results with **Clear filters**; no filters at
 * all, first use with **New ticket**, the link of the header – which every team account has (S1-10
 * Q7), the form saying when no project takes a ticket.
 */
function useTicketListEmpty(state: TicketListState) {
  const t = useTranslations('tickets.list.empty');
  if (state.view !== 'custom') {
    return {
      kind: 'view' as const,
      title: t(`${state.view}.title`),
      description: t(`${state.view}.description`),
    };
  }
  return Object.keys(state.filters).length > 0
    ? { kind: 'noMatch' as const, title: t('noMatch.title'), description: t('noMatch.description') }
    : {
        kind: 'firstUse' as const,
        title: t('firstUse.title'),
        description: t('firstUse.description'),
      };
}

/**
 * The empty list. **Show all tickets** – a link, as the views are addresses – and **Clear
 * filters** go away with the list they leave, so the focus moves first to the heading of the
 * page, which names the list (#719 step 3 decisions).
 */
function TicketListEmpty({
  state,
  onClearFilters,
}: {
  state: TicketListState;
  onClearFilters: () => void;
}) {
  const t = useTranslations('tickets.list.empty');
  const tf = useTranslations('tickets.list.filters');
  const empty = useTicketListEmpty(state);
  const focusHeading = () => {
    const heading = document.getElementById(TICKET_LIST_HEADING_ID);
    if (heading !== null) {
      moveFocusTo(heading);
    }
  };
  return (
    <Empty
      icon={empty.kind === 'noMatch' ? SearchXIcon : TicketIcon}
      title={empty.title}
      headingLevel={2}
      action={
        empty.kind === 'view' ? (
          // A link to the list of every ticket (#412), replacing the address as the views do.
          <Link
            href={ticketListHref(stateOfView('custom'))}
            replace
            scroll={false}
            onClick={focusHeading}
            className={buttonVariants({ variant: 'outline' })}
          >
            {t('showAll')}
          </Link>
        ) : empty.kind === 'noMatch' ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              focusHeading();
              onClearFilters();
            }}
          >
            {tf('clear')}
          </Button>
        ) : (
          <Link href={newTicketHref()} className={buttonVariants()}>
            {t('newTicket')}
          </Link>
        )
      }
    >
      {empty.description}
    </Empty>
  );
}

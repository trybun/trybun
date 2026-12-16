'use client';

import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  BulkTicketChange,
  ChangeTicketStatusDto,
  CreateTicketDto,
  ResolutionAnswer,
  SetTicketVisibilityDto,
  Ticket,
  TicketResponse,
  UpdateTicketDto,
} from '@trybun/contracts/tickets';
import { closeUndoToast } from '@trybun/ui/components/toast';
import { dataOf } from '../../lib/api-client/api-client.js';
import { browserApiClient } from '../../lib/api-client/browser-api-client.js';
import { timelineQueryOptions } from '../comments/queries.js';
import { ticketQueryOptions } from './queries.js';
import {
  createTicketChangeChain,
  isDroppedAfterRefusal,
  recordOwnChange,
  type TicketChangeChain,
  versionToSend,
} from './ticket-change-chain.js';

/** Invalidates every query of the tickets: the lists and the details. */
function useInvalidateTickets() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['tickets'] });
}

/** The weak ETag of the version the person has seen (§17.2). */
function ifMatch(ticket: Pick<Ticket, 'version'>) {
  return { 'If-Match': `W/"${ticket.version}"` };
}

/** A ticket as a change addresses it: its ID, its identifier and the version the person has seen. */
export type TicketVersion = Pick<Ticket, 'id' | 'identifier' | 'version'>;

/** The mutation key of every change of a ticket with `If-Match`: its fields and its status. */
const TICKET_CHANGE_KEY = ['tickets', 'change'] as const;

/** The chains of the own changes of each ticket, per query client (one per tab, one per test). */
const chains = new WeakMap<QueryClient, Map<string, TicketChangeChain>>();

function chainOf(queryClient: QueryClient, ticketId: string): TicketChangeChain {
  let byTicket = chains.get(queryClient);
  if (byTicket === undefined) {
    byTicket = new Map();
    chains.set(queryClient, byTicket);
  }
  let chain = byTicket.get(ticketId);
  if (chain === undefined) {
    chain = createTicketChangeChain();
    byTicket.set(ticketId, chain);
  }
  return chain;
}

/** How many changes of the ticket had been refused when a change was queued, by its variables. */
const refusalsWhenQueued = new WeakMap<object, number>();

/**
 * The rejection of a change that was queued behind a refused one and never sent (#775). The
 * refused change shows its message and the ticket is read again, so this one says nothing.
 */
export class DroppedTicketChange extends Error {
  constructor() {
    super('A change queued behind a refused change of the ticket was not sent');
    this.name = 'DroppedTicketChange';
  }
}

/** A change of a ticket: the ticket as the person saw it, and what changes. */
export interface TicketChange<TInput> {
  ticket: TicketVersion;
  input: TInput;
}

/**
 * A change of a ticket with `If-Match` (#775). No field waits for another change: the changes of
 * one ticket run one after another (the mutation `scope` of the ticket), each sent with the
 * version the person saw, carried forward through the own changes that ended before it
 * (`versionToSend`). A refused change drops the changes queued behind it (`DroppedTicketChange`).
 */
function useTicketChange<TInput>(
  ticketId: string,
  send: (ticket: TicketVersion, input: TInput) => Promise<TicketResponse>,
) {
  const queryClient = useQueryClient();
  const { onSuccess, onError } = useTicketChangeCallbacks();
  return useMutation({
    mutationKey: TICKET_CHANGE_KEY,
    scope: { id: `tickets.change.${ticketId}` },
    onMutate: (variables: TicketChange<TInput>) => {
      refusalsWhenQueued.set(variables, chainOf(queryClient, ticketId).refusals);
    },
    mutationFn: async (variables: TicketChange<TInput>) => {
      const chain = chainOf(queryClient, ticketId);
      if (isDroppedAfterRefusal(chain, refusalsWhenQueued.get(variables) ?? chain.refusals)) {
        throw new DroppedTicketChange();
      }
      const version = versionToSend(chain, variables.ticket.version);
      const updated = await send({ ...variables.ticket, version }, variables.input);
      recordOwnChange(chain, version, updated.version);
      return updated;
    },
    onSuccess,
    onError: (error: unknown, variables: TicketChange<TInput>) => {
      if (error instanceof DroppedTicketChange) {
        return;
      }
      chainOf(queryClient, ticketId).refusals += 1;
      onError(error, variables);
    },
  });
}

/**
 * What a change of a ticket in the view does (§18.5): it ends the undo toast of an earlier
 * change, and the ticket the API returns replaces the cached one – so a following change, or its
 * Undo, sends the new version – and its timeline and the lists are read again. A refused change (`412` after someone else's change,
 * `403`, `422`) reads the ticket again, so the view shows what the server holds; it is never
 * retried.
 */
function useTicketChangeCallbacks() {
  const queryClient = useQueryClient();
  const refresh = (ticket: TicketVersion) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] }),
      queryClient.invalidateQueries({
        queryKey: timelineQueryOptions(browserApiClient, ticket.id).queryKey,
      }),
    ]);
  return {
    onSuccess: (updated: TicketResponse) => {
      // A later change ends the Undo of an earlier one, as its toast did before the view confirmed
      // changes in place (ADR 0025, ADR 0027): In progress, then Done, would leave an Undo that
      // reopens the ticket. A change with Undo adds its own toast after this.
      closeUndoToast();
      queryClient.setQueryData(
        ticketQueryOptions(browserApiClient, updated.identifier).queryKey,
        updated,
      );
      return refresh(updated);
    },
    onError: (_error: unknown, { ticket }: { ticket: TicketVersion }) => {
      void queryClient.invalidateQueries({
        queryKey: ticketQueryOptions(browserApiClient, ticket.identifier).queryKey,
      });
      void refresh(ticket);
    },
  };
}

/**
 * Changes the title, the description, the type, the priority or the assignee of a ticket (§3.2)
 * with `If-Match`. The view sends the inverse change with the returned version as Undo (Q10).
 */
export function useUpdateTicket(ticketId: string) {
  return useTicketChange(ticketId, (ticket, input: UpdateTicketDto) =>
    dataOf(
      browserApiClient.PATCH('/api/v1/tickets/{ticketId}', {
        params: { path: { ticketId: ticket.id } },
        headers: ifMatch(ticket),
        body: input,
      }),
    ),
  );
}

/**
 * Creates a ticket (§3.3). The form disables **Submit** while the request is pending, so a double
 * press creates one ticket; the `Idempotency-Key` of §12.1 comes with S6-01 (Q20).
 */
export function useCreateTicket() {
  const invalidateTickets = useInvalidateTickets();
  return useMutation({
    mutationFn: (input: CreateTicketDto) =>
      dataOf(browserApiClient.POST('/api/v1/tickets', { body: input })),
    onSuccess: () => invalidateTickets(),
  });
}

/**
 * Changes the internal status of a ticket (§4.3) with `If-Match`, with the reason of a rejection
 * or the original of a duplicate. A requested `done` may come back as a wait for the requester's
 * confirmation (S1-06); the view reads the status of the response.
 */
export function useChangeTicketStatus(ticketId: string) {
  return useTicketChange(ticketId, (ticket, input: ChangeTicketStatusDto) =>
    dataOf(
      browserApiClient.PUT('/api/v1/tickets/{ticketId}/status', {
        params: { path: { ticketId: ticket.id } },
        headers: ifMatch(ticket),
        body: input,
      }),
    ),
  );
}

/**
 * Answers "Is your problem solved?" (§4.3): the ticket and its timeline change, so both are read
 * again – also after a `409`, when the team or the timer answered first. The reading is not
 * awaited: the ticket read again no longer offers the answer, so the panel that sent it unmounts,
 * and TanStack Query would skip the callbacks of `mutate()` – its toast – after that.
 */
export function useConfirmResolution() {
  const queryClient = useQueryClient();
  const invalidateTickets = useInvalidateTickets();
  return useMutation({
    mutationFn: ({ ticketId, answer }: { ticketId: string; answer: ResolutionAnswer }) =>
      dataOf(
        browserApiClient.POST('/api/v1/tickets/{ticketId}/resolution-confirmation', {
          params: { path: { ticketId } },
          body: { answer },
        }),
      ),
    onSettled: () => {
      void Promise.all([
        invalidateTickets(),
        queryClient.invalidateQueries({ queryKey: ['comments'] }),
      ]);
    },
  });
}

/**
 * Changes the visibility of a ticket (§5.3) with `If-Match`: for the requester, `all_customers`
 * requests sharing and `only_me` or `my_organization` withdraws a pending request (S1-11).
 */
export function useSetTicketVisibility(ticketId: string) {
  return useTicketChange(ticketId, (ticket, input: SetTicketVisibilityDto) =>
    dataOf(
      browserApiClient.PUT('/api/v1/tickets/{ticketId}/visibility', {
        params: { path: { ticketId: ticket.id } },
        headers: ifMatch(ticket),
        body: input,
      }),
    ),
  );
}

/**
 * Decides a pending sharing request (§5.2) with `If-Match`: shares the ticket with all customers,
 * or refuses with the required reason. A colleague who decided first answers `409`.
 */
export function useDecideSharing(ticketId: string) {
  return useTicketChange(ticketId, (ticket, { reason }: { reason?: string }) =>
    dataOf(
      reason === undefined
        ? browserApiClient.POST('/api/v1/tickets/{ticketId}/sharing/approve', {
            params: { path: { ticketId: ticket.id } },
            headers: ifMatch(ticket),
          })
        : browserApiClient.POST('/api/v1/tickets/{ticketId}/sharing/reject', {
            params: { path: { ticketId: ticket.id } },
            headers: ifMatch(ticket),
            body: { reason },
          }),
    ),
  );
}

/**
 * One change for the selected tickets of the list (§8.1, S1-13): the versions of the list's query
 * data are the bulk form of `If-Match` (§17.2). Afterwards the lists and the details of the
 * changed tickets – keyed by identifier (S1-10) – are read again; the results name each ticket
 * that was not changed.
 */
export function useBulkChangeTickets() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tickets, change }: { tickets: TicketVersion[]; change: BulkTicketChange }) =>
      dataOf(
        browserApiClient.POST('/api/v1/tickets/bulk-changes', {
          body: { tickets: tickets.map(({ id, version }) => ({ id, version })), change },
        }),
      ),
    onSettled: (_response, _error, { tickets }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] }),
        ...tickets.map((ticket) =>
          queryClient.invalidateQueries({
            queryKey: ticketQueryOptions(browserApiClient, ticket.identifier).queryKey,
          }),
        ),
      ]),
  });
}

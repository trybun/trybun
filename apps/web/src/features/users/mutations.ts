'use client';

import { type Mutation, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UpdateCurrentUserDto } from '@trybun/contracts/users';
import { dataOf } from '../../lib/api-client/api-client.js';
import { refreshUnlessConfirming } from '../../lib/confirmation/held-refresh.js';
import { browserApiClient } from '../../lib/api-client/browser-api-client.js';
import { currentUserQueryOptions } from './queries.js';

/** The queue of the changes of the signed-in account's settings. */
const ACCOUNT_CHANGES = 'users.me';

const isAccountChange = (mutation: Mutation<unknown, unknown, unknown, unknown>) =>
  mutation.options.scope?.id === ACCOUNT_CHANGES;

/**
 * Changes the settings of the signed-in account: the language and the time zone (§13.1) and
 * "Hide events" of the activity timeline (§4.5). The account in the cache changes at once, so a
 * toggle answers immediately (§18.5). The changes of the account are queued (`scope`, ADR 0026
 * widened by ADR 0029): a second choice waits for the first, so a later answer never overwrites a
 * newer choice. With changes queued, no snapshot is restored – a refused one would bring back the
 * earlier change's value –: the last change to settle reads the account again after a refusal, or
 * stores the answer, and an earlier one leaves the cache to the changes after it (TkDodo,
 * "Concurrent Optimistic Updates in React Query").
 */
export function useUpdateCurrentUser() {
  const queryClient = useQueryClient();
  const { queryKey } = currentUserQueryOptions(browserApiClient);
  return useMutation({
    meta: { personChange: true },
    scope: { id: ACCOUNT_CHANGES },
    mutationFn: (input: UpdateCurrentUserDto) =>
      dataOf(browserApiClient.PATCH('/api/v1/users/me', { body: input })),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      if (previous !== undefined) {
        const changes = Object.fromEntries(
          Object.entries(input).filter(([, value]) => value !== undefined),
        );
        queryClient.setQueryData(queryKey, { ...previous, ...changes });
      }
    },
    onSettled: (user, error) => {
      if (queryClient.isMutating({ predicate: isAccountChange }) > 1) {
        return undefined;
      }
      if (error === null && user !== undefined) {
        queryClient.setQueryData(queryKey, user);
        return undefined;
      }
      return queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** A change of an account on the Accounts page (§7.4, §7.5): its action code. */
export type AccountChange = 'deactivate' | 'reactivate' | 'grant_admin' | 'revoke_admin';

/** Accounts have no version, so the changes send no `If-Match`. */
function changeAccount(change: AccountChange, userId: string): Promise<unknown> {
  const params = { params: { path: { userId } } };
  switch (change) {
    case 'deactivate':
      return dataOf(browserApiClient.POST('/api/v1/users/{userId}/deactivation', params));
    case 'reactivate':
      return dataOf(browserApiClient.POST('/api/v1/users/{userId}/reactivation', params));
    case 'grant_admin':
      return dataOf(browserApiClient.PUT('/api/v1/users/{userId}/administrator-role', params));
    case 'revoke_admin':
      return dataOf(browserApiClient.DELETE('/api/v1/users/{userId}/administrator-role', params));
  }
}

/**
 * Deactivates or reactivates an account, or grants or revokes its Administrator role; the lists
 * of accounts are refreshed afterwards, also after a refusal (e.g. `user.last_administrator`).
 */
export function useChangeAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { personChange: true },
    mutationFn: ({ change, userId }: { change: AccountChange; userId: string }) =>
      changeAccount(change, userId),
    onSettled: (_data, error) =>
      refreshUnlessConfirming(error, () =>
        queryClient.invalidateQueries({ queryKey: ['users', 'list'] }),
      ),
  });
}

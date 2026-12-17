import { MutationCache, QueryClient, type QueryClientConfig } from '@tanstack/react-query';
import { startChange, succeedChange } from '@trybun/ui/lib/undo-toast-state';
import { BROWSER_QUERY_CLIENT_CONFIG } from './query-client-config.js';

/**
 * What a mutation is (§18.5), declared by every `useMutation` (lint: `meta` is required). A change
 * a person makes ends the Undo of an earlier change (ADR 0025, ADR 0030); a write in the
 * background (the progress of a tour) or a part of composing (a draft attachment) does not.
 */
export interface MutationMeta extends Record<string, unknown> {
  personChange: boolean;
}

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: MutationMeta;
  }
}

/** The number of a person's change, in the order the changes started, by its mutation. */
const changeNumbers = new WeakMap<object, number>();

/**
 * The mutation cache of the browser: the one place that ends a stale Undo (ADR 0030). When a
 * person's change succeeds, it ends the Undo of every change that started before it – also of one
 * still running when it started – never the Undo of a change that started after it
 * (`undo-toast-state`). TanStack Query runs these callbacks before those of the mutation and of
 * `mutate()`, so a removal with Undo adds its own toast after this.
 */
function createMutationCache(): MutationCache {
  return new MutationCache({
    onMutate: (_variables, mutation) => {
      if (mutation.meta?.personChange === true) {
        changeNumbers.set(mutation, startChange());
      }
    },
    onSuccess: (_data, _variables, _onMutateResult, mutation) => {
      const change = changeNumbers.get(mutation);
      if (change !== undefined) {
        succeedChange(change);
      }
    },
  });
}

/** The query client of the browser, of the application and of its component tests (§18.5). */
export function createBrowserQueryClient(
  config: QueryClientConfig = BROWSER_QUERY_CLIENT_CONFIG,
): QueryClient {
  return new QueryClient({ ...config, mutationCache: createMutationCache() });
}

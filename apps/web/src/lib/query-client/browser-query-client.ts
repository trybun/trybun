import { MutationCache, QueryClient, type QueryClientConfig } from '@tanstack/react-query';
import { closeUndoToastIfShown, shownUndoToastId } from '@trybun/ui/lib/undo-toast-state';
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

/** The undo toast that showed when a person's change started, by the mutation of that change. */
const undoAtStart = new WeakMap<object, string>();

/**
 * The mutation cache of the browser: the one place that ends a stale Undo (ADR 0030). When a
 * person's change succeeds, it ends the Undo that showed when the change started – never one a
 * later change has shown since. TanStack Query runs these callbacks before those of the mutation
 * and of `mutate()`, so a removal with Undo adds its own toast after this.
 */
function createMutationCache(): MutationCache {
  return new MutationCache({
    onMutate: (_variables, mutation) => {
      const shown = shownUndoToastId();
      if (mutation.meta?.personChange === true && shown !== undefined) {
        undoAtStart.set(mutation, shown);
      }
    },
    onSuccess: (_data, _variables, _onMutateResult, mutation) => {
      const shown = undoAtStart.get(mutation);
      if (shown !== undefined) {
        closeUndoToastIfShown(shown);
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

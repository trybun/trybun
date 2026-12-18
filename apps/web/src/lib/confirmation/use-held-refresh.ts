'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { isNoLongerPossible } from '../errors/no-longer-possible.js';
import { holdWhileConfirming } from './held-refresh.js';

/**
 * The page held still while a confirmation is open (§18 situation map, question 26): a refusal no
 * retry can overcome does not read the page again (`refreshUnlessConfirming`), which would take
 * the confirmation away with its row. The returned `released(refusal)` is called as it closes: it
 * reads the page again after such a refusal.
 */
export function useHeldRefresh(): (refusal: unknown) => void {
  const queryClient = useQueryClient();
  useEffect(() => holdWhileConfirming(), []);
  return (refusal) => {
    if (isNoLongerPossible(refusal)) {
      void queryClient.invalidateQueries();
    }
  };
}

/**
 * The refusal of a dialog that decides something with a form (refuse sharing, reject, mark as a
 * duplicate, redact): `refused(error)` records it; after one no retry can overcome (`isFinal`) the
 * dialog offers only Close, and `closing()`, called as it closes, reads the page again (§18
 * situation map, question 26) – as `LazyConfirmDialog` does for a confirmation.
 */
export function useFinalRefusal() {
  const released = useHeldRefresh();
  const [refusal, setRefusal] = useState<unknown>(null);
  return {
    refused: (error: unknown) => setRefusal(error),
    isFinal: isNoLongerPossible(refusal),
    closing: () => released(refusal),
  };
}

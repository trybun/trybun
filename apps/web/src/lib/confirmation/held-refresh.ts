import { isNoLongerPossible } from '../errors/no-longer-possible.js';

// How many confirmations are open; module state, as the mutations that refresh after a refusal
// are not rendered where the confirmation is.
let openConfirmations = 0;

/** Marks a confirmation open until the returned function is called (`LazyConfirmDialog`). */
export function holdWhileConfirming(): () => void {
  openConfirmations += 1;
  return () => {
    openConfirmations -= 1;
  };
}

/**
 * The refresh a mutation makes after it settled – unless a confirmation is open that shows a
 * refusal no retry can overcome (§18 situation map, question 26): the refresh would take away the
 * row, and with it the confirmation and its message. The confirmation reads the page again when
 * it closes then.
 */
export function refreshUnlessConfirming<T>(error: unknown, refresh: () => T): T | undefined {
  return openConfirmations > 0 && isNoLongerPossible(error) ? undefined : refresh();
}

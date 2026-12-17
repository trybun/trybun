import { MutationObserver } from '@tanstack/react-query';
import {
  clearShownUndoToast,
  setShownUndoToast,
  shownUndoToastId,
} from '@trybun/ui/lib/undo-toast-state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserQueryClient } from './browser-query-client.js';

/** An undo toast on the screen; closing it is recorded. */
function showUndo(id: string) {
  const close = vi.fn(() => clearShownUndoToast(id));
  setShownUndoToast(id, close);
  return close;
}

/** A mutation of the query client of the browser, with its mark and its outcome. */
function mutation(personChange: boolean, outcome: Promise<unknown> = Promise.resolve('saved')) {
  return new MutationObserver(createBrowserQueryClient(), {
    meta: { personChange },
    mutationFn: () => outcome,
  });
}

afterEach(() => {
  const shown = shownUndoToastId();
  if (shown !== undefined) {
    clearShownUndoToast(shown);
  }
});

// ADR 0030: one place ends a stale Undo – a later change of the person ends the Undo of an earlier
// one, as the next toast does (ADR 0025).
describe('the query client of the browser', () => {
  it('ends the Undo that showed when a change of the person started, when it succeeds', async () => {
    const close = showUndo('undo-1');

    await mutation(true).mutate();

    expect(close).toHaveBeenCalledOnce();
    expect(shownUndoToastId()).toBeUndefined();
  });

  it('leaves the Undo after a write in the background or of composing', async () => {
    const close = showUndo('undo-1');

    await mutation(false).mutate();

    expect(close).not.toHaveBeenCalled();
    expect(shownUndoToastId()).toBe('undo-1');
  });

  it('leaves the Undo after a change that failed', async () => {
    const close = showUndo('undo-1');

    await expect(mutation(true, Promise.reject(new Error('refused'))).mutate()).rejects.toThrow(
      'refused',
    );

    expect(close).not.toHaveBeenCalled();
  });

  // A change that started before a newer Undo appeared never ends that newer Undo.
  it('never ends an Undo shown after the change started', async () => {
    const earlier = showUndo('undo-1');
    let answer: (value: unknown) => void = () => undefined;
    const pending = mutation(true, new Promise((resolve) => (answer = resolve))).mutate();
    const newer = showUndo('undo-2');

    answer('saved');
    await pending;

    expect(earlier).not.toHaveBeenCalled();
    expect(newer).not.toHaveBeenCalled();
    expect(shownUndoToastId()).toBe('undo-2');
  });

  it('does nothing when no Undo showed', async () => {
    await mutation(true).mutate();

    expect(shownUndoToastId()).toBeUndefined();
  });
});

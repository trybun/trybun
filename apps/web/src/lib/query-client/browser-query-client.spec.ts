import { MutationObserver, onlineManager } from '@tanstack/react-query';
import {
  clearShownUndoToast,
  setShownUndoToast,
  shownUndoToastId,
} from '@trybun/ui/lib/undo-toast-state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserQueryClient } from './browser-query-client.js';

/** An undo toast on the screen, as the toaster records it; closing it is recorded. */
function showUndo(id: string) {
  const close = vi.fn(() => clearShownUndoToast(id));
  setShownUndoToast(id, close);
  return close;
}

/** A change sent through the query client of the browser, answered when `answer` is called. */
function change(personChange: boolean, client = createBrowserQueryClient()) {
  const outcome = Promise.withResolvers<unknown>();
  const sent = new MutationObserver(client, {
    meta: { personChange },
    mutationFn: () => outcome.promise,
  }).mutate();
  return {
    succeed: async () => {
      outcome.resolve('saved');
      await sent;
    },
    fail: async () => {
      outcome.reject(new Error('refused'));
      await expect(sent).rejects.toThrow('refused');
    },
  };
}

afterEach(() => {
  const shown = shownUndoToastId();
  if (shown !== undefined) {
    clearShownUndoToast(shown);
  }
});

// ADR 0030: one place ends a stale Undo – a later change of the person ends the Undo of an earlier
// one, as the next toast does (ADR 0025). "Earlier" is the order in which the changes started.
describe('the query client of the browser', () => {
  it('ends the Undo of an earlier change when a change of the person succeeds', async () => {
    const close = showUndo('undo-1');

    await change(true).succeed();

    expect(close).toHaveBeenCalledOnce();
    expect(shownUndoToastId()).toBeUndefined();
  });

  it('leaves the Undo after a write in the background or of composing', async () => {
    const close = showUndo('undo-1');

    await change(false).succeed();

    expect(close).not.toHaveBeenCalled();
    expect(shownUndoToastId()).toBe('undo-1');
  });

  it('leaves the Undo after a change that failed', async () => {
    const close = showUndo('undo-1');

    await change(true).fail();

    expect(close).not.toHaveBeenCalled();
  });

  // A change still running when a later one started shows its Undo after that one started: the
  // later change's success ends it all the same (review of #781).
  it('ends the Undo of a change that started before, even if it showed later', async () => {
    const client = createBrowserQueryClient();
    const earlier = change(true, client);
    const later = change(true, client);

    await earlier.succeed();
    const close = showUndo('undo-of-the-earlier-change');
    await later.succeed();

    expect(close).toHaveBeenCalledOnce();
  });

  // A change that started before a newer Undo's change never ends that newer Undo.
  it('never ends the Undo of a change that started after it', async () => {
    const client = createBrowserQueryClient();
    const earlier = change(true, client);
    const later = change(true, client);

    await later.succeed();
    const close = showUndo('undo-of-the-later-change');
    await earlier.succeed();

    expect(close).not.toHaveBeenCalled();
    expect(shownUndoToastId()).toBe('undo-of-the-later-change');
  });

  it('does nothing when no Undo showed', async () => {
    await change(true).succeed();

    expect(shownUndoToastId()).toBeUndefined();
  });
});

// §18 situation map, question 28: a change is sent at once also offline, and a failed connection
// is a refusal – never a change that waits, pending, for the network.
describe('a change made offline', () => {
  afterEach(() => onlineManager.setOnline(true));

  it('is sent at once and fails, instead of waiting for the network', async () => {
    onlineManager.setOnline(false);
    const failure = new TypeError('Failed to fetch');
    const observer = new MutationObserver(createBrowserQueryClient(), {
      meta: { personChange: true },
      mutationFn: () => Promise.reject(failure),
    });

    await expect(observer.mutate()).rejects.toBe(failure);
    expect(observer.getCurrentResult()).toMatchObject({ status: 'error', isPaused: false });
  });
});

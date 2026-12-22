// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRef, useState } from 'react';
import { ApiError } from '../../../lib/errors/api-error.js';
import { findFocusedFormError } from '../../../../test/dom/form-error.js';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { LazyConfirmDialog } from './lazy-confirm-dialog.js';

afterEach(cleanup);

const CONFLICT = new ApiError(409, 'invitation.not_pending');
const FAILURE = new ApiError(500, 'server.internal_error');

/** A confirmation opened by a button, as its callers render it while a state says so. */
function renderConfirmation(props: Partial<Parameters<typeof LazyConfirmDialog>[0]> = {}) {
  const onClose = vi.fn();
  renderAnnouncer();
  renderInApp(
    <>
      <button type="button">Remove</button>
      <LazyConfirmDialog
        title="Remove Ada?"
        confirmLabel="Remove member"
        cancelLabel="Cancel"
        isDestructive
        pendingMessage="Removing…"
        onConfirm={() => Promise.resolve()}
        onClose={onClose}
        {...props}
      />
    </>,
  );
  return { onClose, events: userEvent.setup() };
}

async function confirmIn(events: ReturnType<typeof userEvent.setup>) {
  const dialog = await screen.findByRole('alertdialog', { name: 'Remove Ada?' });
  await events.click(within(dialog).getByRole('button', { name: 'Remove member' }));
  return dialog;
}

// §18 situation map: B2–B4, C10 and questions 21–22.
describe('LazyConfirmDialog', () => {
  it('is an alertdialog with the focus first on Cancel', async () => {
    renderConfirmation();

    const dialog = await screen.findByRole('alertdialog', { name: 'Remove Ada?' });
    await waitFor(() =>
      expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' })),
    );
  });

  it('closes through onClose when the change is done', async () => {
    const onConfirm = vi.fn(() => Promise.resolve());
    const { onClose, events } = renderConfirmation({ onConfirm });

    await confirmIn(events);

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('cannot be closed while its change is sent: Cancel keeps the focus, Escape is ignored', async () => {
    const answer = Promise.withResolvers<void>();
    const { onClose, events } = renderConfirmation({ onConfirm: () => answer.promise });

    const dialog = await confirmIn(events);
    const confirm = within(dialog).getByRole('button', { name: 'Remove member' });
    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    // (The same message as in an earlier test of this file differs by a no-break space.)
    await waitFor(() => expect(announced()?.trim()).toBe('Removing…'));
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel.getAttribute('aria-disabled')).toBe('true');
    // A keyboard user reaches it and presses it: nothing happens, the focus stays.
    await events.tab({ shift: true });
    expect(document.activeElement).toBe(cancel);
    await events.keyboard('{Enter}');
    await events.keyboard(' ');
    expect(document.activeElement).toBe(cancel);
    await events.click(cancel);
    await events.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBe(dialog);

    answer.resolve();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('stays open with the refusal inside, focused, and takes the change again', async () => {
    const onConfirm = vi.fn().mockRejectedValueOnce(FAILURE).mockResolvedValueOnce(undefined);
    const { onClose, events } = renderConfirmation({ onConfirm });

    const dialog = await confirmIn(events);

    expect((await findFocusedFormError(dialog)).textContent).toBe(
      'Something went wrong. Try again later.',
    );
    expect(onClose).not.toHaveBeenCalled();
    await events.click(within(dialog).getByRole('button', { name: 'Remove member' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('says the same refusal again anew, and focuses it', async () => {
    const onConfirm = vi.fn().mockRejectedValue(FAILURE);
    const { events } = renderConfirmation({ onConfirm });

    const dialog = await confirmIn(events);
    await findFocusedFormError(dialog);
    const confirm = within(dialog).getByRole('button', { name: 'Remove member' });
    await events.click(confirm);

    await findFocusedFormError(dialog);
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  // §18 situation map, question 26: the thing is gone, decided or archived meanwhile.
  it('offers only Close after a refusal no retry can overcome', async () => {
    const { onClose, events } = renderConfirmation({
      onConfirm: () => Promise.reject(CONFLICT),
    });

    const dialog = await confirmIn(events);

    expect((await findFocusedFormError(dialog)).textContent).toBe(
      'This invitation was already accepted or revoked.',
    );
    expect(within(dialog).queryByRole('button', { name: 'Remove member' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Cancel' })).toBeNull();
    await events.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('reads the page again when it closes after a refusal no retry can overcome', async () => {
    const onClose = vi.fn();
    const events = userEvent.setup();
    renderAnnouncer();
    const { client } = renderInApp(
      <LazyConfirmDialog
        title="Remove Ada?"
        confirmLabel="Remove member"
        cancelLabel="Cancel"
        pendingMessage="Removing…"
        onConfirm={() => Promise.reject(new ApiError(404, 'request.not_found'))}
        onClose={onClose}
      />,
    );
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    const dialog = await confirmIn(events);
    await findFocusedFormError(dialog);
    expect(invalidate).not.toHaveBeenCalled();
    await events.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(invalidate).toHaveBeenCalledWith();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open without a message after a refusal said elsewhere already', async () => {
    const { onClose, events } = renderConfirmation({
      onConfirm: () => Promise.reject(CONFLICT),
      isSaidError: (error) => error === CONFLICT,
    });

    const dialog = await confirmIn(events);

    const confirm = within(dialog).getByRole('button', { name: 'Remove member' });
    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).not.toBe('true'));
    expect(dialog.querySelector('[data-slot="form-error"]')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays pending after a change that leaves the page, until the page has left', async () => {
    const { onClose, events } = renderConfirmation({ leavesPage: true });

    const dialog = await confirmIn(events);
    const confirm = within(dialog).getByRole('button', { name: 'Remove member' });

    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves a confirmation that sends nothing to close itself', async () => {
    const onConfirm = vi.fn();
    const { onClose, events } = renderConfirmation({
      title: 'Remove Ada?',
      onConfirm,
      pendingMessage: undefined,
    });

    await confirmIn(events);

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  describe('the focus when it closes (§18 situation map, the focus table)', () => {
    /** A field that goes on after the change, and the button that opens the confirmation. */
    function Opener({ onConfirm }: { onConfirm: () => Promise<unknown> }) {
      const field = useRef<HTMLInputElement>(null);
      const [isOpen, setIsOpen] = useState(false);
      return (
        <>
          <input ref={field} aria-label="E-mail address" />
          <button type="button" onClick={() => setIsOpen(true)}>
            Move
          </button>
          {isOpen && (
            <LazyConfirmDialog
              title="Move Ada?"
              confirmLabel="Move member"
              cancelLabel="Cancel"
              pendingMessage="Moving…"
              successFocus={field}
              onConfirm={onConfirm}
              onClose={() => setIsOpen(false)}
            />
          )}
        </>
      );
    }

    async function open(props: Parameters<typeof Opener>[0]) {
      const events = userEvent.setup();
      renderAnnouncer();
      renderInApp(<Opener {...props} />);
      await events.click(screen.getByRole('button', { name: 'Move' }));
      return { events, dialog: await screen.findByRole('alertdialog', { name: 'Move Ada?' }) };
    }

    const opener = () => screen.getByRole('button', { name: 'Move' });

    it('returns to the opener after Cancel and after Escape', async () => {
      const { events, dialog } = await open({ onConfirm: () => Promise.resolve() });
      await events.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(document.activeElement).toBe(opener()));

      await events.click(opener());
      await screen.findByRole('alertdialog');
      await events.keyboard('{Escape}');
      await waitFor(() => expect(document.activeElement).toBe(opener()));
    });

    it('goes to the place of the outcome after the change is done', async () => {
      const { events, dialog } = await open({ onConfirm: () => Promise.resolve() });
      await events.click(within(dialog).getByRole('button', { name: 'Move member' }));

      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('textbox', { name: 'E-mail address' }),
        ),
      );
    });

    it('returns to the opener after Close of a change that can no longer be made', async () => {
      const { events, dialog } = await open({ onConfirm: () => Promise.reject(CONFLICT) });
      await events.click(within(dialog).getByRole('button', { name: 'Move member' }));
      await findFocusedFormError(dialog);
      await events.click(within(dialog).getByRole('button', { name: 'Close' }));

      await waitFor(() => expect(document.activeElement).toBe(opener()));
    });
  });
});

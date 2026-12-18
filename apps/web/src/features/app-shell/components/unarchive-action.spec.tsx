// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { toast } from '@trybun/ui/components/toast';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../lib/errors/api-error.js';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { UnarchiveAction } from './unarchive-action.js';

afterEach(cleanup);

/** A page with its heading and the banner of an archived record; `leave()` shows it unarchived. */
function renderPage(unarchive: () => Promise<unknown>) {
  const page: { leave: () => void } = { leave: () => undefined };
  function Page() {
    const [isArchived, setIsArchived] = useState(true);
    const [isPending, setIsPending] = useState(false);
    page.leave = () => act(() => setIsArchived(false));
    return (
      <>
        <h1 id="page-heading" tabIndex={-1}>
          Acme
        </h1>
        {isArchived && (
          <UnarchiveAction
            label="Unarchive organization"
            pendingMessage="Unarchiving…"
            unarchivedMessage="Organization unarchived"
            isPending={isPending}
            unarchive={async () => {
              setIsPending(true);
              try {
                return await unarchive();
              } finally {
                setIsPending(false);
              }
            }}
            heading={() => document.getElementById('page-heading')}
          />
        )}
        <button type="button">Elsewhere</button>
      </>
    );
  }
  renderAnnouncer();
  renderInApp(<Page />);
  return page;
}

// §18 situation map: Unarchive in the banner (question 6), said in place (A2), the focus on the
// page's heading when the banner leaves (C), its refusal under it (A1).
describe('UnarchiveAction', () => {
  it('says the outcome and gives the focus to the heading when the banner leaves', async () => {
    const page = renderPage(() => Promise.resolve());
    const button = screen.getByRole('button', { name: 'Unarchive organization' });

    await userEvent.click(button);
    page.leave();

    await waitFor(() => expect(announced()).toBe('Organization unarchived'));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Acme' }));
  });

  it('leaves the focus where the person moved it meanwhile', async () => {
    const answer = Promise.withResolvers<void>();
    const page = renderPage(() => answer.promise);

    await userEvent.click(screen.getByRole('button', { name: 'Unarchive organization' }));
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
    answer.resolve();
    await waitFor(() => expect(announced()).toBe('Organization unarchived'));
    page.leave();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Elsewhere' }));
  });

  it('shows a refusal under the button, linked to it, and no toast', async () => {
    const toasts = vi.spyOn(toast, 'add');
    renderPage(() => Promise.reject(new ApiError(500, 'server.internal_error')));
    const button = screen.getByRole('button', { name: 'Unarchive organization' });

    await userEvent.click(button);

    await waitFor(() => {
      const ids = (button.getAttribute('aria-describedby') ?? '').split(/\s+/);
      expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain(
        'Something went wrong. Try again later.',
      );
    });
    expect(document.activeElement).toBe(button);
    expect(toasts).not.toHaveBeenCalled();
    toasts.mockRestore();
  });
});

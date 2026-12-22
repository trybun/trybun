// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { announced, renderAnnouncer } from '../../../../test/dom/pending.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { InvitationLink } from './invitation-link.js';

const LINK = 'https://trybun.example.com/invitations#token=token-of-the-link';

/** The live region of `renderAnnouncer()`, which repeats the text it says. */
const ANNOUNCER = '[data-slot="announcer"]';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderLink() {
  renderInApp(<InvitationLink link={LINK} expiresAt="2026-11-05T09:30:00.000Z" />);
  renderAnnouncer();
  return screen.getByRole('button', { name: 'Copy link' });
}

describe('InvitationLink', () => {
  it('says a copy at the button, once per press, and keeps it until the next press (A3)', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const copy = renderLink();

    await user.click(copy);

    expect(writeText).toHaveBeenCalledWith(LINK);
    const copied = await screen.findByText('Link copied', { ignore: ANNOUNCER });
    expect(copied.closest('[data-slot="saved-message"]')).not.toBeNull();
    await waitFor(() => expect(announced()).toContain('Link copied'));
    expect(document.activeElement).toBe(copy);

    // A copy again shows its message anew, which is said again.
    const before = announced();
    await user.click(copy);

    await waitFor(() => expect(announced()).not.toBe(before));
    await waitFor(() => expect(announced()).toContain('Link copied'));
    expect(screen.getAllByText('Link copied', { ignore: ANNOUNCER })).toHaveLength(1);
  });

  it('shows only the outcome of the latest press, when an earlier copy ends later', async () => {
    const user = userEvent.setup();
    let refuseFirst: (reason: Error) => void = () => undefined;
    vi.spyOn(navigator.clipboard, 'writeText')
      .mockImplementationOnce(
        () =>
          new Promise<void>((_resolve, reject) => {
            refuseFirst = reject;
          }),
      )
      .mockResolvedValue();
    const copy = renderLink();

    await user.click(copy);
    await user.click(copy);
    expect(await screen.findByText('Link copied', { ignore: ANNOUNCER })).toBeDefined();
    refuseFirst(new Error('denied'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(copy.getAttribute('aria-describedby')).toBeNull();
    expect(screen.getByText('Link copied', { ignore: ANNOUNCER })).toBeDefined();
  });

  it('shows a refused copy under the button, with the way to copy by hand', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    const copy = renderLink();

    await user.click(copy);

    await waitFor(() => expect(copy.getAttribute('aria-describedby')).not.toBeNull());
    const error = document.getElementById(copy.getAttribute('aria-describedby')!)!;
    expect(error.textContent).toBe('The link could not be copied. Select it and copy it yourself.');
    await waitFor(() => expect(announced()).toContain(error.textContent));
    expect(screen.queryByText('Link copied', { ignore: ANNOUNCER })).toBeNull();
  });

  it('clears a refusal when the next copy succeeds', async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('denied'))
      .mockResolvedValue();
    const copy = renderLink();

    await user.click(copy);
    await waitFor(() => expect(copy.getAttribute('aria-describedby')).not.toBeNull());
    await user.click(copy);

    expect(await screen.findByText('Link copied', { ignore: ANNOUNCER })).toBeDefined();
    expect(copy.getAttribute('aria-describedby')).toBeNull();
    expect(writeText).toHaveBeenCalledTimes(2);
  });
});

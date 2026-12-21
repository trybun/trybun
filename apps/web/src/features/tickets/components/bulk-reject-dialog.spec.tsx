// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { TABLET_MEDIA_QUERY } from '@trybun/ui/hooks/use-media-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectFocusedFieldError } from '../../../../test/dom/form-error.js';
import { renderInApp } from '../../../../test/dom/render.js';
import { BulkRejectDialog } from './bulk-reject-dialog.js';

// The lazily loaded editor is imported before the tests (#511).
await import('@trybun/ui/components/markdown-editor');

// A tablet: the dialog instead of the bottom sheet (jsdom has no `matchMedia`).
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query === TABLET_MEDIA_QUERY,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

afterEach(cleanup);

describe('BulkRejectDialog', () => {
  it.each([
    ['Write', false],
    ['Preview', true],
  ] as const)(
    'focuses an empty reason sent from the %s tab in its field (§18.5, #790)',
    async (_tab, isFromPreview) => {
      const user = userEvent.setup();
      const onReject = vi.fn();
      renderInApp(
        <BulkRejectDialog
          count={2}
          isPending={false}
          onReject={onReject}
          onClose={() => undefined}
          finalFocus={() => null}
        />,
      );
      const dialog = within(await screen.findByRole('dialog', { name: 'Reject 2 tickets' }));
      const reason = await dialog.findByRole('textbox', { name: 'Reason' });

      if (isFromPreview) {
        await user.click(dialog.getByRole('tab', { name: 'Preview' }));
      }
      await user.click(dialog.getByRole('button', { name: 'Reject tickets' }));

      await expectFocusedFieldError(reason, 'Enter the reason for the rejection');
      expect(dialog.getByRole('tab', { name: 'Write' }).getAttribute('aria-selected')).toBe('true');
      expect(onReject).not.toHaveBeenCalled();
    },
  );
});

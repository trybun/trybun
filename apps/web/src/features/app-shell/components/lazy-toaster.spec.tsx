// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { toast } from '@trybun/ui/components/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInApp } from '../../../../test/dom/render.js';
import { LazyToaster } from './lazy-toaster.js';

// The toast reads the width of the screen (jsdom has no `matchMedia`).
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

afterEach(cleanup);

describe('LazyToaster', () => {
  it('mounts no region until a toast waits for it, then shows that toast (#425)', async () => {
    renderInApp(<LazyToaster />);
    expect(document.querySelector('[data-slot="toast-viewport"]')).toBeNull();

    act(() => {
      toast.add({ title: 'Signing out failed.', type: 'error' });
    });

    expect(await screen.findByText('Signing out failed.')).toBeTruthy();
  });
});

// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

// React's act() in a test environment without Testing Library.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const providedNonce = vi.fn();
function PassThroughProvider({ nonce, children }: { nonce?: string; children: ReactNode }) {
  providedNonce(nonce);
  return children;
}
vi.mock('@base-ui/react/csp-provider', () => ({ CSPProvider: PassThroughProvider }));

const { CSPProvider } = await import('./csp-provider.js');

describe('CSPProvider (#730)', () => {
  it("keeps the nonce of the document's policy when a refresh renders a new one", () => {
    const container = document.createElement('div');
    const root = createRoot(container);

    act(() => root.render(<CSPProvider nonce="first">page</CSPProvider>));
    act(() => root.render(<CSPProvider nonce="after-refresh">page</CSPProvider>));

    expect(providedNonce.mock.calls).toEqual([['first'], ['first']]);
    act(() => root.unmount());
  });
});

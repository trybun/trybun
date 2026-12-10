// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Table, TableBody, TableHead, TableHeader, TableRow } from './table.js';

// React's act() in a test environment without Testing Library.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A stand-in of `ResizeObserver` (jsdom has none) whose callback the test calls. */
class FakeResizeObserver {
  static callbacks: (() => void)[] = [];
  constructor(callback: () => void) {
    FakeResizeObserver.callbacks.push(callback);
  }
  observe() {}
  disconnect() {}
}

describe('the label reserve of Table (§18.6)', () => {
  let root: Root;
  let container: HTMLDivElement;
  let width: number;
  let frames: FrameRequestCallback[];

  beforeEach(() => {
    FakeResizeObserver.callbacks = [];
    frames = [];
    width = 120;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ width }) as DOMRect,
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead labelReserve="width">ID</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody />
        </Table>,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const reserve = () =>
    container.querySelector('table')!.style.getPropertyValue('--table-label-reserved');

  it('measures at once, and after a resize only in the next frame (#730)', () => {
    expect(reserve()).toBe('120px');

    width = 160;
    for (const callback of FakeResizeObserver.callbacks) callback();
    // Written in the callback, the new reserve would resize the observed headers in the same
    // frame: the browser reports a loop of undelivered notifications.
    expect(reserve()).toBe('120px');

    for (const frame of frames.splice(0)) frame(0);
    expect(reserve()).toBe('160px');
  });

  it('writes the reserve only when it changed', () => {
    const setProperty = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty');

    for (const callback of FakeResizeObserver.callbacks) callback();
    for (const frame of frames.splice(0)) frame(0);

    expect(setProperty).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBottomBarHeight } from './use-bottom-bar-height.js';

/** A bar positioned by `position`, `height` px high as the browser would lay it out. */
function Bar({ position, height }: { position: 'fixed' | 'static'; height: number }) {
  const bar = useRef<HTMLDivElement>(null);
  useBottomBarHeight(bar);
  return (
    <div
      ref={(element) => {
        bar.current = element;
        if (element !== null) {
          vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ height } as DOMRect);
        }
      }}
      style={{ position }}
    />
  );
}

const barHeight = () => document.documentElement.style.getPropertyValue('--bottom-bar-height');

afterEach(cleanup);

describe('useBottomBarHeight', () => {
  it('gives the page the height of a bar fixed at the bottom while it is shown', () => {
    const { unmount } = render(<Bar position="fixed" height={152} />);
    expect(barHeight()).toBe('152px');

    unmount();
    expect(barHeight()).toBe('');
  });

  it('gives no height for a bar that stands in the page (from the tablet width on)', () => {
    render(<Bar position="static" height={52} />);
    expect(barHeight()).toBe('');
  });
});

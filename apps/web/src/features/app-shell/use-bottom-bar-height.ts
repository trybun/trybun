import { type RefObject, useLayoutEffect } from 'react';

/**
 * Sets `--bottom-bar-height` on the page while the bar of `bar` is fixed at the bottom of the
 * screen – a bar of phones over the bottom navigation, such as the bar of a selection of tickets –,
 * so the scroll padding of the page keeps a focused element clear of it (WCAG 2.2 2.4.11, #755).
 * It follows the bar's height, which changes with its content, and removes the value when the bar
 * goes or stops being fixed (from the tablet width on it stands in the page).
 */
export function useBottomBarHeight(bar: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const element = bar.current;
    if (element === null) {
      return undefined;
    }
    const root = document.documentElement;
    const update = () => {
      if (getComputedStyle(element).position === 'fixed') {
        root.style.setProperty(
          '--bottom-bar-height',
          `${element.getBoundingClientRect().height}px`,
        );
      } else {
        root.style.removeProperty('--bottom-bar-height');
      }
    };
    update();
    // Without `ResizeObserver` (jsdom) the first measurement stays, as in `ScrollFade`.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty('--bottom-bar-height');
    };
  }, [bar]);
}

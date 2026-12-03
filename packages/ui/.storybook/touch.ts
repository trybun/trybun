/**
 * The run of the story tests with a touch screen (vitest.config.ts): a browser context with
 * `hasTouch`, where `(pointer: fine)` does not match, so the size tokens stay 44 px also at the
 * desktop width (§2.9) – a tablet in landscape or a laptop with a touch screen. Chromium makes
 * `(pointer: coarse)` match only through `hasTouch`; emulating the media feature over the DevTools
 * protocol has no effect (#581). The run takes only the stories tagged `touch`.
 */

import { expect, waitFor } from 'storybook/test';

/** Whether this run of the story tests is the one with a touch screen (vitest.config.ts). */
export const IS_TOUCH = Boolean(import.meta.env.STORYBOOK_TOUCH);

/**
 * The size of an element sized by a token, at the desktop width: the compact size with a precise
 * pointer, 44 px with a touch screen.
 */
export function desktopSize(compact: number): number {
  return IS_TOUCH ? 44 : compact;
}

/**
 * Checks that every item of a menu or a list has the size of the token `menu-item`: its computed
 * `min-height` and its height are exactly `size`. It waits, as a popup zooms in when it opens, so
 * the boxes are final only after its motion.
 */
export async function expectItemSize(items: readonly Element[], size: number): Promise<void> {
  await waitFor(async () => {
    for (const item of items) {
      await expect(getComputedStyle(item).minHeight).toBe(`${size}px`);
      await expect(item.getBoundingClientRect().height).toBe(size);
    }
  });
}

/**
 * The hit area of a control: the box of the points where `elementFromPoint` returns the control
 * or an element inside it – its `after` element included – scanned every half pixel around its
 * centre, after scrolling it into view. Unlike the size of the `after` element it is what a
 * pointer really hits, after the elements around the control have taken their share.
 */
export function hitAreaOf(target: Element): { width: number; height: number; right: number } {
  target.scrollIntoView({ block: 'center', inline: 'center' });
  const box = target.getBoundingClientRect();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  let [left, right, top, bottom] = [x, x, y, y];
  for (let dx = -40; dx <= 40; dx += 0.5) {
    for (let dy = -40; dy <= 40; dy += 0.5) {
      const hit = document.elementFromPoint(x + dx, y + dy);
      if (hit && target.contains(hit)) {
        left = Math.min(left, x + dx);
        right = Math.max(right, x + dx + 0.5);
        top = Math.min(top, y + dy);
        bottom = Math.max(bottom, y + dy + 0.5);
      }
    }
  }
  return { width: right - left, height: bottom - top, right };
}

/**
 * Checks that the `after` element, which is the hit area of a checkbox or a radio button, is
 * `size` square: 44 px for touch, 24 px on a desktop with a precise pointer, so an unlabelled
 * control meets WCAG 2.5.8 by its size (#658). It is laid out on the padding box, inside the 1 px
 * border, so an inset of 4 px would give only 22 px.
 */
export async function expectHitArea(target: Element, size: number): Promise<void> {
  const hit = getComputedStyle(target, '::after');
  await expect(parseFloat(hit.width)).toBe(size);
  await expect(parseFloat(hit.height)).toBe(size);
}

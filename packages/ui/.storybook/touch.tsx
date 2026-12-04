/**
 * The run of the story tests with a touch screen (vitest.config.ts): a browser context with
 * `hasTouch`, where `(pointer: fine)` does not match, so the size tokens stay 44 px also at the
 * desktop width (§2.9) – a tablet in landscape or a laptop with a touch screen. Chromium makes
 * `(pointer: coarse)` match only through `hasTouch`; emulating the media feature over the DevTools
 * protocol has no effect (#581). The run takes only the stories tagged `touch`.
 */

import type { Decorator } from '@storybook/react-vite';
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

/** How far from the centre of a control `hitAreaOf` looks, in CSS pixels, on each side. */
const HIT_AREA_REACH = 40;

/**
 * The hit area of a control: the box of the pixels at which `elementFromPoint` returns the control
 * or an element inside it – its `after` element included – after scrolling it into view. Unlike
 * the size of the `after` element it is what a pointer really hits, after the elements around the
 * control have taken their share. Each pixel is sampled at its top-left corner: Chromium's
 * `elementFromPoint` also returns an element for a point less than 1 px before its left or top
 * edge (measured for #658), so a sample at the centre of the pixel before the edge would count it.
 * The edges are exact on whole pixels; an edge between pixels is off by less than 1 px. Only pixels
 * up to `HIT_AREA_REACH` from the centre are scanned, so an area larger than 80 px is cut off.
 */
export function hitAreaOf(target: Element): {
  left: number;
  right: number;
  top: number;
  bottom: number;
} {
  target.scrollIntoView({ block: 'center', inline: 'center' });
  const box = target.getBoundingClientRect();
  const [x0, y0] = [Math.floor(box.x + box.width / 2), Math.floor(box.y + box.height / 2)];
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let x = x0 - HIT_AREA_REACH; x < x0 + HIT_AREA_REACH; x++) {
    for (let y = y0 - HIT_AREA_REACH; y < y0 + HIT_AREA_REACH; y++) {
      const hit = document.elementFromPoint(x, y);
      if (hit && target.contains(hit)) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
  }
  return { left, right, top, bottom };
}

/**
 * Checks that the `after` element, which is the hit area of a checkbox, a radio button or a
 * switch, is `size` square: 44 px for touch, and for a checkbox or a radio button 24 px on a
 * desktop with a precise pointer, so an unlabelled control meets WCAG 2.5.8 by its size (#658); a
 * switch has no `after` element there, as its 44 × 24 px track is the hit area (#669). It has a
 * fixed size centred on the control, as a border is rounded to whole device pixels (0.67 px at
 * 150 %) and an area set by insets would grow; the run at that scale
 * (`ui-stories-fractional-pixel-ratio`) takes the stories tagged `hit-area`.
 */
export async function expectHitArea(target: Element, size: number): Promise<void> {
  const hit = getComputedStyle(target, '::after');
  await expect(parseFloat(hit.width)).toBe(size);
  await expect(parseFloat(hit.height)).toBe(size);
}

/**
 * Checks the real hit area of a checkbox, a radio button or a switch, as `hitAreaOf` measures it:
 * at least `width` × `height` and at most 1 px more, as an edge that falls between pixels is off by
 * less than 1 px,
 * and centred on the control within 1 px. Unlike `expectHitArea` it fails for an area of the right
 * size in the wrong place or one that takes no pointer events (#669, #673). The story needs
 * `withRoom`, or the scan is cut off at the edge of the story.
 */
export async function expectRealHitArea(
  target: Element,
  width: number,
  height: number,
): Promise<void> {
  const area = hitAreaOf(target);
  const box = target.getBoundingClientRect();
  await expect(area.right - area.left).toBeGreaterThanOrEqual(width);
  await expect(area.right - area.left).toBeLessThanOrEqual(width + 1);
  await expect(area.bottom - area.top).toBeGreaterThanOrEqual(height);
  await expect(area.bottom - area.top).toBeLessThanOrEqual(height + 1);
  await expect(
    Math.abs((area.left + area.right) / 2 - (box.left + box.width / 2)),
  ).toBeLessThanOrEqual(1);
  await expect(
    Math.abs((area.top + area.bottom) / 2 - (box.top + box.height / 2)),
  ).toBeLessThanOrEqual(1);
}

/**
 * Room around a story for `hitAreaOf`: `elementFromPoint` finds nothing outside the viewport, and a
 * control at the edge of the story cannot be scrolled into the centre, so the part of its hit area
 * beyond the edge would be lost (#669, #673).
 */
export const withRoom: Decorator = (story) => <div className="p-6">{story()}</div>;

import { expect, type Locator, type TestInfo } from '@playwright/test';

/** The minimum size of a touch target (§2.9); compact sizes only on desktop (§18.6). */
export function minimumTargetSize(testInfo: TestInfo): number {
  return testInfo.project.name === 'desktop' ? 32 : 44;
}

/**
 * Checks the size of a touch target, measured until it is stable. The menus of the header load
 * after the first paint (#72) and the help results render again after hydration, so the element
 * found by one call can be replaced before the next: a single `boundingBox()` then returns `null`.
 */
export async function expectTouchTarget(
  target: Locator,
  minimum: number,
  dimensions: readonly ('height' | 'width')[] = ['height'],
): Promise<void> {
  for (const dimension of dimensions) {
    await expect
      .poll(async () => (await target.boundingBox())?.[dimension] ?? 0, {
        message: `${dimension} of ${target.toString()}`,
      })
      .toBeGreaterThanOrEqual(minimum);
  }
}

/**
 * The size of the hit area of a checkbox, a radio button or a switch: 44 px on touch, 24 px on
 * desktop with a precise pointer (§2.9, §18.6).
 */
export function hitAreaSize(testInfo: TestInfo): number {
  return testInfo.project.name === 'desktop' ? 24 : 44;
}

/**
 * Checks that each control keeps a hit area of at least `size` px of its own, measured along the
 * vertical line through its centre with `elementFromPoint`: where the areas of two controls overlap,
 * the later one wins, and the earlier one loses that part (#670). Each control is scrolled into the
 * centre first, so the edge of the viewport does not cut the scan.
 */
export async function expectOwnHitAreas(controls: Locator, size: number): Promise<void> {
  for (const control of await controls.all()) {
    const own = await control.evaluate((element, reach) => {
      element.scrollIntoView({ block: 'center' });
      const box = element.getBoundingClientRect();
      const x = Math.floor(box.left + box.width / 2);
      const y = Math.floor(box.top + box.height / 2);
      const hits = (dy: number) => {
        const hit = document.elementFromPoint(x, y + dy);
        return hit !== null && element.contains(hit);
      };
      let top = 0;
      while (top > -reach && hits(top - 1)) {
        top--;
      }
      let bottom = 0;
      while (bottom < reach && hits(bottom + 1)) {
        bottom++;
      }
      return bottom + 1 - top;
    }, size);
    expect(own, `own hit area of ${control.toString()}`).toBeGreaterThanOrEqual(size);
  }
}

import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Whether the project can check forced colours (the contrast themes of Windows): Playwright
 * forces the colours in Chromium only – WebKit changes the media query and nothing else.
 */
export function forcesColours(projectName: string): boolean {
  return projectName !== 'tablet';
}

/**
 * In forced colours, which remove the focus ring (a box shadow), an element that has the focus
 * from the keyboard shows an outline in the colour of the system for the selection (§13.4, #610).
 * For the parts of the application that have no story; the emulation ends with the check.
 */
export async function expectFocusOutlineInForcedColours(
  page: Page,
  target: Locator,
): Promise<void> {
  await page.emulateMedia({ forcedColors: 'active' });
  await target.focus();
  // Away and back with the keyboard: a focus set by script need not be a visible one.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
  const focused = await target.evaluate((element) => {
    const computed = (colour: string) => {
      const probe = document.createElement('div');
      probe.style.color = colour;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const style = getComputedStyle(element);
    return {
      // A colour that is written must not come back, or nothing is forced.
      isForcing: computed('rgb(255, 0, 0)') !== 'rgb(255, 0, 0)',
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      outlineColour: style.outlineColor,
      selectionColour: computed('Highlight'),
    };
  });
  expect(focused.isForcing, 'the colours are forced').toBe(true);
  expect(focused.outlineStyle).not.toBe('none');
  expect(focused.outlineWidth).toBeGreaterThan(0);
  expect(focused.outlineColour).toBe(focused.selectionColour);
  await page.emulateMedia({ forcedColors: null });
}

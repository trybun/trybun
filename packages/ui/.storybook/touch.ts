/**
 * The run of the story tests with a touch screen (vitest.config.ts): a browser context with
 * `hasTouch`, where `(pointer: fine)` does not match, so the size tokens stay 44 px also at the
 * desktop width (§2.9) – a tablet in landscape or a laptop with a touch screen. Chromium makes
 * `(pointer: coarse)` match only through `hasTouch`; emulating the media feature over the DevTools
 * protocol has no effect (#581). The run takes only the stories tagged `touch`.
 */

/** Whether this run of the story tests is the one with a touch screen (vitest.config.ts). */
export const IS_TOUCH = Boolean(import.meta.env.STORYBOOK_TOUCH);

/**
 * The size of an element sized by a token, at the desktop width: the compact size with a precise
 * pointer, 44 px with a touch screen.
 */
export function desktopSize(compact: number): number {
  return IS_TOUCH ? 44 : compact;
}

/**
 * The release of the element `moveFocusTo` focused last, until it has run. WebKit fires no `blur`
 * when the focused element leaves the page, so the next call runs it: one listener at most stays
 * on the document (review of #763).
 */
let pendingRelease: (() => void) | null = null;

/**
 * Moves the focus to `element`. A text or a landmark becomes focusable for a script only
 * (`tabindex="-1"`), and only until the focus leaves it or the pointer is pressed anywhere: it need
 * not take the focus again, and would otherwise take it on every click on it (`setFocus` of
 * GOV.UK Frontend). A focused container would also be where a click inside it leaves the keyboard:
 * Chromium starts the next Tab or Shift+Tab from the focused element, not from the click, so the
 * attribute goes on the first `pointerdown` as well – before the click that would focus it (ADR
 * 0024, #762). A window that loses the focus keeps the element as the active one of its document,
 * so the person who returns finds their place.
 */
export function moveFocusTo(element: HTMLElement) {
  releaseMovedFocus();
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
    element.tabIndex = -1;
    const release = () => {
      element.removeAttribute('tabindex');
      element.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerdown', release, true);
      if (pendingRelease === release) {
        pendingRelease = null;
      }
    };
    const onBlur = () => {
      if (document.activeElement !== element) {
        release();
      }
    };
    element.addEventListener('blur', onBlur);
    document.addEventListener('pointerdown', release, true);
    pendingRelease = release;
  }
  element.focus();
}

/**
 * Runs the release of the element `moveFocusTo` focused last, if it has not run: for a focus moved
 * by other means, e.g. the focus handle of the Markdown editor (`useFocusWhenShown`).
 */
export function releaseMovedFocus() {
  pendingRelease?.();
}

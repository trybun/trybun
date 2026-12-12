/**
 * Moves the focus to `element`. A text becomes focusable for a script only (`tabindex="-1"`), and
 * only until the focus leaves it: it need not take the focus again, and would otherwise take it on
 * every click on it (`setFocus` of GOV.UK Frontend). A window that loses the focus keeps the
 * element as the active one of its document, so the person who returns finds their place.
 */
export function moveFocusTo(element: HTMLElement) {
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
    element.tabIndex = -1;
    const onBlur = () => {
      if (document.activeElement !== element) {
        element.removeAttribute('tabindex');
        element.removeEventListener('blur', onBlur);
      }
    };
    element.addEventListener('blur', onBlur);
  }
  element.focus();
}

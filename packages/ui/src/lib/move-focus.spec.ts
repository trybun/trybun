// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { moveFocusTo, releaseMovedFocus } from './move-focus.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** An element of the page that cannot take the focus by itself, and a control after it. */
function place() {
  const target = document.createElement('main');
  const control = document.createElement('button');
  document.body.append(target, control);
  return { target, control };
}

describe('moveFocusTo', () => {
  it('focuses an element that takes no focus by itself, for a script only', () => {
    const { target } = place();

    moveFocusTo(target);

    expect(document.activeElement).toBe(target);
    expect(target.getAttribute('tabindex')).toBe('-1');
  });

  it('takes the tabindex away when the focus leaves the element, and stops listening to the pointer', () => {
    const { target, control } = place();
    const removed = vi.spyOn(document, 'removeEventListener');
    moveFocusTo(target);

    control.focus();

    expect(target.hasAttribute('tabindex')).toBe(false);
    expect(removed).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
    removed.mockRestore();
  });

  it('releases the element it focused before at the next call, also one that left the page unblurred', () => {
    const { target } = place();
    const other = document.createElement('h2');
    document.body.append(other);
    moveFocusTo(target);
    // WebKit fires no blur when the focused element leaves the page.
    const blur = vi.spyOn(target, 'removeEventListener');
    target.remove();

    moveFocusTo(other);

    expect(target.hasAttribute('tabindex')).toBe(false);
    expect(blur).toHaveBeenCalledWith('blur', expect.any(Function));
    expect(other.getAttribute('tabindex')).toBe('-1');
    blur.mockRestore();
  });

  it('takes the tabindex away on the first press of the pointer, before a click could focus the element (#762)', () => {
    const { target, control } = place();
    moveFocusTo(target);

    control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

    expect(target.hasAttribute('tabindex')).toBe(false);
    // Once only: a later press finds nothing to take away.
    target.tabIndex = 0;
    control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(target.getAttribute('tabindex')).toBe('0');
  });

  it('leaves an element that is focusable by itself as it is', () => {
    const { control } = place();

    moveFocusTo(control);
    control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

    expect(document.activeElement).toBe(control);
    expect(control.hasAttribute('tabindex')).toBe(false);
  });

  it('keeps its own tabindex on an element that has one', () => {
    const { target } = place();
    target.setAttribute('tabindex', '-1');

    moveFocusTo(target);
    target.blur();

    expect(target.getAttribute('tabindex')).toBe('-1');
  });

  it('releases the element it focused when the focus is moved by other means (#790)', () => {
    const { target } = place();
    moveFocusTo(target);
    // WebKit fires no `blur` when the focused element leaves the page.
    target.remove();

    releaseMovedFocus();

    expect(target.hasAttribute('tabindex')).toBe(false);
  });
});

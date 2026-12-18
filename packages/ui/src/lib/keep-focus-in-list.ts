import { moveFocusTo } from '@trybun/ui/lib/move-focus';

const FOCUSABLE =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/** A dialog or a popup opened from a row gives the focus back: the list keeps its place for it. */
const GIVES_FOCUS_BACK = '[role="dialog"], [role="alertdialog"], [role="menu"]';

/** Where the focus was in the list: its row's position and the control's position in the row. */
interface Place {
  row: Element;
  rowIndex: number;
  controlIndex: number;
}

/** The controls of a row, disabled ones included: a place counts them all. */
function controlsOf(row: Element): HTMLElement[] {
  return [...row.querySelectorAll<HTMLElement>(FOCUSABLE)];
}

/** `focus()` does nothing on a disabled control. */
function isEnabled(control: HTMLElement): boolean {
  return !control.matches(':disabled');
}

/** Whether the focus has fallen out of the page's controls: nothing or `<body>` has it. */
export function isFocusLost(): boolean {
  const active = document.activeElement;
  return active === null || active === document.body || !active.isConnected;
}

/**
 * Where the focus goes when the list has no row left: the heading that names the section of `list`
 * (`aria-labelledby` of its `section`, as `Section` of `@trybun/ui` renders it), else the heading
 * of the page (a list that is the page's content, such as the tickets).
 */
function headingOf(list: HTMLElement): HTMLElement | null {
  const id = list.closest('section[aria-labelledby]')?.getAttribute('aria-labelledby');
  const sectionHeading = id === undefined || id === null ? null : document.getElementById(id);
  return (
    sectionHeading ?? document.querySelector<HTMLElement>('main h1') ?? document.querySelector('h1')
  );
}

/**
 * Keeps the focus in `list` when the row that holds it is removed (#775): the focus moves to the
 * control at the same place in the row that takes the removed row's place, else in the row before
 * it, else to the heading of the list's section (`moveFocusTo`) – never to `<body>`, where a
 * keyboard or screen-reader user would lose their place (WCAG 2.4.3; React Aria's collections
 * focus the next item, then the previous one; Roselli, the container or its heading when the list
 * is empty).
 *
 * - The removal is seen by a `MutationObserver`: WebKit fires no `blur` when the focused element
 *   leaves the page, and no browser fires `focusout` for a removed element. A row that React only
 *   moved (a new order) is still in the list and is not a removal.
 * - The place is kept only while the focus is in the list, or in a dialog or a popup opened from
 *   it, which gives the focus back. The focus moving anywhere else – also to `<body>` by a click
 *   on the page – forgets it, so a later removal never pulls the focus back.
 * - A dialog that holds the focus when the row – or the whole list – leaves moves nothing at once:
 *   an observer of the page waits for the dialog to leave and uses the place if the focus fell.
 * - The list itself leaving – its last row removed, where a section shows its empty text – is the
 *   returned clean-up's job. It uses the heading while the heading is on the page, and does
 *   nothing when the page itself has gone.
 * - A list that belongs to a field rather than to a section – the files of a form below its editor
 *   – names where the focus goes when its last row leaves (`onEmpty`): its field, not a heading
 *   far above it.
 */
export function keepFocusInList(
  list: HTMLElement,
  { onEmpty }: { onEmpty?: () => void } = {},
): () => void {
  let place: Place | null = null;
  // A row removed while a dialog held the focus: used once the focus falls.
  let orphaned: Place | null = null;
  let isListGone = false;
  const heading = headingOf(list);

  const placeOf = (target: Element): Place | null => {
    const row = [...list.children].find((child) => child.contains(target));
    if (row === undefined) {
      return null;
    }
    return {
      row,
      rowIndex: [...list.children].indexOf(row),
      controlIndex: controlsOf(row).indexOf(target as HTMLElement),
    };
  };

  const focusHeading = () => {
    if (onEmpty !== undefined) {
      onEmpty();
    } else if (heading?.isConnected === true) {
      moveFocusTo(heading);
    }
  };

  // The control a restore waits for: disabled for the moment, as a list disables the other rows'
  // actions while one of them runs (§18.5).
  let enabling: MutationObserver | null = null;
  const stopEnabling = () => {
    enabling?.disconnect();
    enabling = null;
  };

  /** The row's first enabled control, else the row itself. */
  const focusRow = (row: Element) => {
    const control = controlsOf(row).find(isEnabled);
    if (control === undefined) {
      moveFocusTo(row as HTMLElement);
    } else {
      control.focus();
    }
  };

  const restore = (lost: Place) => {
    stopEnabling();
    const rows = isListGone ? [] : [...list.children];
    const row = rows[lost.rowIndex] ?? rows[lost.rowIndex - 1];
    if (row === undefined) {
      focusHeading();
      return;
    }
    const control = controlsOf(row)[lost.controlIndex];
    if (control === undefined) {
      focusRow(row);
    } else if (isEnabled(control)) {
      control.focus();
    } else {
      // Wait for the action that disabled it to end – the next change of `disabled` in the list –
      // then use it, or the row's first enabled control if it stays disabled. Without a timer.
      enabling = new MutationObserver(() => {
        stopEnabling();
        if (!isFocusLost() || !row.isConnected) {
          return;
        }
        if (control.isConnected && isEnabled(control)) {
          control.focus();
        } else {
          focusRow(row);
        }
      });
      enabling.observe(list, { subtree: true, attributes: true, attributeFilter: ['disabled'] });
    }
  };

  const onFocusIn = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    stopEnabling();
    if (!isListGone && list.contains(target)) {
      wait(null);
      place = placeOf(target);
    } else if (target.closest(GIVES_FOCUS_BACK) === null) {
      place = null;
      wait(null);
    }
  };

  // A click on the page moves the focus to `<body>` without a `focusin`. Chromium also fires a
  // `focusout` to nothing while it removes the focused element – before the element has left – so
  // the decision waits for a microtask: an element still on the page then was left by a move.
  const onFocusOut = (event: FocusEvent) => {
    const target = event.target;
    if (event.relatedTarget !== null || !(target instanceof Element)) {
      return;
    }
    queueMicrotask(() => {
      if (target.isConnected && isFocusLost()) {
        place = null;
        wait(null);
      }
    });
  };

  const stopListening = () => {
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
  };

  // Watches the page only while a place waits for a dialog to give the focus back.
  const fall = new MutationObserver(() => {
    if (orphaned !== null && isFocusLost()) {
      const lost = orphaned;
      wait(null);
      restore(lost);
    }
  });
  function wait(lost: Place | null) {
    orphaned = lost;
    if (lost !== null) {
      fall.observe(document.body, { childList: true, subtree: true });
      return;
    }
    fall.disconnect();
    // A list that has left listens only for the dialog it waited for.
    if (isListGone) {
      stopListening();
    }
  }

  const observer = new MutationObserver(() => {
    if (place === null || list.contains(place.row)) {
      return;
    }
    const lost = place;
    place = null;
    if (isFocusLost()) {
      restore(lost);
    } else {
      wait(lost);
    }
  });

  observer.observe(list, { childList: true });
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);

  return () => {
    observer.disconnect();
    stopEnabling();
    const held = place ?? orphaned;
    place = null;
    isListGone = true;
    if (held === null) {
      wait(null);
      return;
    }
    // Look once the commit has settled: the list may stay on the page (the effect run again).
    queueMicrotask(() => {
      if (list.isConnected || isFocusLost()) {
        wait(null);
        if (!list.isConnected) {
          focusHeading();
        }
        return;
      }
      // A dialog opened from the list holds the focus: wait for it as for a row.
      wait(held);
    });
  };
}

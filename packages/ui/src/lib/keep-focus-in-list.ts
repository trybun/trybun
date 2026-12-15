import { moveFocusTo } from '@trybun/ui/lib/move-focus';

const FOCUSABLE =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/** Where the focus was in the list: its row's position and the control's position in the row. */
interface Place {
  row: Element;
  rowIndex: number;
  controlIndex: number;
}

function controlsOf(row: Element): HTMLElement[] {
  return [...row.querySelectorAll<HTMLElement>(FOCUSABLE)];
}

/** Whether the focus has fallen out of the page's controls: nothing or `<body>` has it. */
function isFocusLost(): boolean {
  const active = document.activeElement;
  return active === null || active === document.body || !active.isConnected;
}

/**
 * The heading that names the section of `list` (`aria-labelledby` of its `section`, as `Section`
 * of `@trybun/ui` renders it): where the focus goes when the list has no row left.
 */
function headingOf(list: HTMLElement): HTMLElement | null {
  const id = list.closest('section[aria-labelledby]')?.getAttribute('aria-labelledby');
  return id === undefined || id === null ? null : document.getElementById(id);
}

/**
 * Keeps the focus in `list` when the row that holds it is removed (#775): the focus moves to the
 * control at the same place in the row that takes the removed row's place, else in the row before
 * it, else to the heading of the list's section (`moveFocusTo`) – never to `<body>`, where a
 * keyboard or screen-reader user would lose their place (WCAG 2.4.3; React Aria's collections
 * focus the next item, then the previous one; Roselli, the container or its heading when the list
 * is empty).
 *
 * The removal is seen by a `MutationObserver` – WebKit fires no `blur` when the focused element
 * leaves the page. It moves the focus only when the focus was in the removed row and has fallen
 * to `<body>`. A dialog that still holds the focus moves nothing: while such a place waits, a second
 * observer of the page sees the dialog leave – no browser fires `focusout` for an element that is
 * removed – and the place is used if the focus has fallen. The list itself leaving – its last
 * row removed, where a section shows its empty text instead – is the returned clean-up's job: it
 * moves the focus to the heading while the heading is still on the page, and does nothing when the
 * page itself has gone.
 */
export function keepFocusInList(list: HTMLElement): () => void {
  let place: Place | null = null;
  // A row removed while the focus was elsewhere (an open confirmation): used once the focus falls.
  let orphaned: Place | null = null;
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

  const restore = (lost: Place) => {
    const rows = [...list.children];
    const row = rows[lost.rowIndex] ?? rows[lost.rowIndex - 1];
    if (row !== undefined) {
      const controls = controlsOf(row);
      const control = controls[lost.controlIndex] ?? controls[0];
      if (control !== undefined) {
        control.focus();
        return;
      }
      moveFocusTo(row as HTMLElement);
      return;
    }
    if (heading?.isConnected === true) {
      moveFocusTo(heading);
    }
  };

  // The focus moved somewhere else on the page: the list no longer holds a place to give back. A
  // dialog or a popup opened from a row (a confirmation, a menu) keeps it: it gives the focus back.
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (list.contains(target)) {
      wait(null);
      place = placeOf(target);
    } else if (target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]') === null) {
      place = null;
      wait(null);
    }
  };

  // Watches the page only while a place waits for a dialog to give the focus back.
  const fall = new MutationObserver(() => {
    if (orphaned !== null && isFocusLost()) {
      const lost = orphaned;
      wait(null);
      restore(lost);
    }
  });
  const wait = (lost: Place | null) => {
    orphaned = lost;
    if (lost === null) {
      fall.disconnect();
    } else {
      fall.observe(document.body, { childList: true, subtree: true });
    }
  };

  const observer = new MutationObserver((mutations) => {
    if (place === null) {
      return;
    }
    const isRowRemoved = mutations.some((mutation) =>
      [...mutation.removedNodes].some((node) => node === place?.row),
    );
    if (!isRowRemoved) {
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

  return () => {
    observer.disconnect();
    document.removeEventListener('focusin', onFocusIn, true);
    const hasHeldFocus = place !== null || orphaned !== null;
    fall.disconnect();
    // React removes the list before it runs the clean-up of its effect.
    queueMicrotask(() => {
      if (hasHeldFocus && !list.isConnected && isFocusLost() && heading?.isConnected === true) {
        moveFocusTo(heading);
      }
    });
  };
}

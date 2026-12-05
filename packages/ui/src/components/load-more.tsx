'use client';

import { LOAD_MORE_ITEM_ATTRIBUTE } from '@trybun/ui/lib/load-more-item';
import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from './button.js';

/** The marked elements of `list` that are shown, in document order. */
function shownItems(list: HTMLElement | null | undefined): HTMLElement[] {
  if (list === null || list === undefined) {
    return [];
  }
  return [...list.querySelectorAll<HTMLElement>(`[${LOAD_MORE_ITEM_ATTRIBUTE}]`)].filter(
    // A list rendered twice – a table for wide screens, cards for phones – shows one of them.
    (item) => item.getClientRects().length > 0,
  );
}

function idOf(item: HTMLElement): string {
  return item.getAttribute(LOAD_MORE_ITEM_ATTRIBUTE) ?? '';
}

/**
 * Moves the focus to `element`. A text becomes focusable for a script only (`tabindex="-1"`), and
 * only until the focus leaves it: it need not take the focus again, and would otherwise take it on
 * every click on it (`setFocus` of GOV.UK Frontend). A window that loses the focus keeps the
 * element as the active one of its document, so the person who returns finds their place.
 */
function moveFocusTo(element: HTMLElement) {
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

/** Where the new items are: in a list of marked records, or not on the page. */
type Place =
  | {
      /** The element that holds the records, each marked with `loadMoreItem`. */
      list: RefObject<HTMLElement | null>;
      itemCount?: never;
      fallbackFocus?: never;
    }
  | {
      list?: never;
      /** The number of items read so far, for a list that is not on the page (a closed picker). */
      itemCount: number;
      /** What takes the focus when the last page removes the button, e.g. the picker. */
      fallbackFocus: RefObject<HTMLElement | null>;
    };

/**
 * The end of a list read page by page: the button that reads the next page (the "load more"
 * pattern of GitLab Pajamas and Primer over the button of the library). No list is numbered, as
 * the API pages by a cursor without a total.
 *
 * - While a page is read the button says so and is `aria-disabled`, not `disabled`: a disabled
 *   button would lose the focus to the document (HTML Standard), and with it the person's place.
 *   `isBusy` does the same without the text, while the list is read again in the background, when
 *   a click would cancel that read (TanStack Query, "Infinite Queries").
 * - When the page has come, the focus goes to its first record (`loadMoreItem`) – the new records
 *   stand above the button, so from the button a keyboard would walk back through all of them
 *   (Primer "Focus management", GitLab Pajamas "Loading more"). Nothing is announced then: the
 *   record that takes the focus is the message, and a status at the same moment can replace it in
 *   a screen reader.
 * - The polite status says "Loading…" while the page is read – the changed name of a focused
 *   button is not announced reliably (Primer, Base UI) – and after it speaks only where the focus
 *   does not land on a new record (WCAG 4.1.3): for the person who moved on during the read –
 *   their focus is left alone –, for a list that is not on the page, and for a read that showed
 *   nothing new. It says how many records came, counted as shown; that all are shown; or, when
 *   nothing new is shown and a page is still to come – the read was cancelled by another read of
 *   the list, or every record of the page is already shown or left out –, that nothing new was
 *   loaded and the button reads again. It keeps its text until the next press: no moment is right
 *   to empty it by a timer.
 * - The button is removed only after the focus has left it, so the last page never drops the
 *   focus to the document – or, in a dialog, to the dialog itself. When the last page showed
 *   nothing new – or a read in the background ended the list under the person who rests on the
 *   button –, the focus goes to the last record and the status says that all are shown.
 * - A press is decided by the end of its own read: `onLoadMore` returns a promise that settles when
 *   that read has ended, whatever its outcome, and the place has rendered the outcome. A render
 *   that shows the read under way is not awaited: a fast or cached page can come in the same
 *   update as the press, with no such render between them (#677). Until it is decided the button
 *   takes no press.
 * - A read that another read of the list cancelled is decided when that read has ended, by what it
 *   brought – its promise settles then: until then the button takes no press, so nothing tells
 *   the person to press it.
 * - The button is dimmed while it takes no press, to 65 %: its text keeps a contrast of 4.5:1
 *   (5.17:1 on the light theme), as it stays focusable and WCAG has not decided whether such a
 *   control is "inactive" (w3c/wcag#5053).
 * - `isPaused`: a read of the list waits for the network (the browser is offline). The read of a
 *   press is then still under way – the button keeps saying so and takes no press – and the
 *   status says that loading resumes with the connection, as a list says in place of its first
 *   page. A read that brought nothing is not decided before it has continued; a page that has
 *   come is, as the wait may be that of another query of the list.
 * - `hasFailed`: the place shows an error of a read of the list. A read that brought nothing new
 *   then says nothing – the error is the message, and the focus stays for the retry. A page that
 *   did bring records is treated as any other: the error is not its own (a list of two queries),
 *   or an old one that the library keeps until a read succeeds.
 *
 * The place always gives the focus somewhere to go: `list` is the element of the records, which
 * takes the focus itself when it holds no marked record, and a place without a list passes
 * `fallbackFocus`.
 *
 * `label` replaces "Show more", e.g. with a noun. The button is as wide as the list on phones;
 * `className` reaches it.
 */
function LoadMore({
  hasNextPage,
  isLoading,
  isBusy = false,
  isPaused = false,
  hasFailed = false,
  onLoadMore,
  onReadingChange,
  label,
  list,
  itemCount = 0,
  fallbackFocus,
  className,
}: {
  hasNextPage: boolean;
  isLoading: boolean;
  isBusy?: boolean;
  isPaused?: boolean;
  hasFailed?: boolean;
  /**
   * Reads the next page. The promise settles when the read of this press has ended – with a page,
   * with nothing new, failed, or cancelled together with the read that replaced it – and the
   * place renders that outcome; it is never awaited for its value.
   */
  onLoadMore: () => Promise<unknown>;
  /**
   * Told whether the read of a press is under way, a wait for the network included: the place
   * that shows the error of the last read above the button takes it away for that time.
   */
  onReadingChange?: (isReading: boolean) => void;
  label?: ReactNode;
  className?: string;
} & Place) {
  const t = useTranslations('ui.loadMore');
  const [message, setMessage] = useState('');
  // The status is there from the first button on, so it exists before its text changes (ARIA22),
  // and stays after the last page, once it has spoken; a list of one page has none.
  const [hasSpoken, setHasSpoken] = useState(false);
  // The button stays while it has the focus, also when no page is left: the focus is moved first.
  const [hasFocus, setHasFocus] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  /** What was there when the button was pressed, until its read is decided. */
  const pressed = useRef<{ ids: Set<string>; itemCount: number; hasEnded: boolean } | null>(null);
  // The same for the render: a press is not decided yet.
  const [isUndecided, setIsUndecided] = useState(false);
  // Counts the reads of presses that have ended, so that the end of a read renders.
  const [endedReads, setEndedReads] = useState(0);
  // The read of a press waits for the network: it is still being read, and continues by itself.
  const isWaiting = isPaused && isUndecided;
  const isReading = isLoading || isWaiting;

  useEffect(() => {
    onReadingChange?.(isReading);
  }, [isReading, onReadingChange]);

  useEffect(() => {
    const isStillHere = button.current !== null && document.activeElement === button.current;
    /** Where the focus goes from a button that no page is left for. */
    const leaveTheButton = (shown: HTMLElement[]) => {
      const target = fallbackFocus?.current ?? shown.at(-1) ?? list?.current;
      if (target !== null && target !== undefined) {
        moveFocusTo(target);
      }
    };
    const decide = () => {
      pressed.current = null;
      setIsUndecided(false);
    };
    const before = pressed.current;
    /** The list has ended under the person who rests on the button: it goes, and they move. */
    const endTheList = () => {
      if (isStillHere) {
        leaveTheButton(shownItems(list?.current));
        setHasSpoken(true);
        setMessage(t('allShown'));
      }
    };
    if (before === null) {
      // No press is being decided. When the list has ended meanwhile – a read in the background
      // brought its last page –, the button goes once no read is under way.
      if (!isLoading && !hasNextPage) {
        endTheList();
      }
      return;
    }
    if (!before.hasEnded || isLoading) {
      // The read of the press has not ended, or the place does not show its outcome yet. A read
      // that has not ended and waits for the connection for a list that has ended meanwhile is
      // over with it: it would read nothing, and the button would stay until the connection
      // returns. `!isLoading` guards the contract: a place may report `isPaused` that is not that
      // of the read of the press, which is then still under way (TanStack Query does not, from one
      // query).
      if (!isLoading && isPaused && !hasNextPage) {
        decide();
        endTheList();
      }
      return;
    }
    const shown = shownItems(list?.current);
    const fresh = shown.filter((item) => !before.ids.has(idOf(item)));
    const added =
      list === undefined
        ? Math.max(itemCount - before.itemCount, 0)
        : new Set(fresh.map(idOf)).size;
    if (added === 0 && (isBusy || isPaused)) {
      // Another read of the list cancelled the read and is still running, or the read waits for
      // the connection and continues when it returns: what comes decides, also over an error
      // that the place still shows from an earlier read. A page that has come is never held back.
      return;
    }
    decide();
    const firstNew = fresh[0];
    if (isStillHere && firstNew !== undefined) {
      moveFocusTo(firstNew);
      return;
    }
    if (isStillHere && !hasNextPage) {
      leaveTheButton(shown);
    }
    if (added > 0) {
      setMessage(t('loaded', { count: added }));
    } else if (!hasFailed) {
      setMessage(hasNextPage ? t('notLoaded') : t('allShown'));
    }
  }, [
    endedReads,
    isLoading,
    isBusy,
    isPaused,
    hasFailed,
    hasNextPage,
    list,
    itemCount,
    fallbackFocus,
    t,
  ]);

  return (
    <>
      {(hasNextPage || hasFocus || hasSpoken) && (
        <span data-slot="load-more-status" role="status" className="sr-only">
          {isWaiting ? t('waitingForConnection') : isLoading ? t('loading') : message}
        </span>
      )}
      {(hasNextPage || hasFocus) && (
        <Button
          ref={button}
          data-slot="load-more"
          type="button"
          variant="outline"
          className={cn(
            'w-full aria-disabled:pointer-events-none aria-disabled:opacity-65 md:w-fit',
            className,
          )}
          disabled={isReading || isUndecided || isBusy || !hasNextPage}
          focusableWhenDisabled
          onFocus={() => setHasFocus(true)}
          // A window that loses the focus blurs the button, which stays the active element.
          onBlur={(event) => setHasFocus(document.activeElement === event.currentTarget)}
          onClick={(event) => {
            // Safari does not focus a button on a click, and the focus says who is still here.
            event.currentTarget.focus();
            const press = {
              ids: new Set(shownItems(list?.current).map(idOf)),
              itemCount,
              hasEnded: false,
            };
            pressed.current = press;
            setIsUndecided(true);
            setHasSpoken(true);
            setMessage('');
            // A read that ends after its press was decided marks only that press, which is gone.
            // A read that fails or throws ends too, so the button never stays without a press.
            const onEnd = () => {
              press.hasEnded = true;
              setEndedReads((count) => count + 1);
            };
            try {
              void onLoadMore().then(onEnd, onEnd);
            } catch (error) {
              // A read never throws (`fetchNextPage` does not): this is an error of the place, so it
              // is reported, and the button still takes the next press.
              onEnd();
              reportError(error);
            }
          }}
        >
          {isReading ? t('loading') : (label ?? t('show'))}
        </Button>
      )}
    </>
  );
}

export { LoadMore };

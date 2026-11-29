'use client';

import { cn } from '@trybun/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from './button.js';

/** The items of `list` that are shown, in document order. */
function shownItems(list: HTMLElement | null | undefined, selector: string): HTMLElement[] {
  if (list === null || list === undefined) {
    return [];
  }
  return [...list.querySelectorAll<HTMLElement>(selector)].filter(
    // A list rendered twice – a table for wide screens, cards for phones – shows one of them.
    (item) => item.getClientRects().length > 0,
  );
}

/**
 * Moves the focus to `item`: to the link of the record when the item is or holds one, else to the
 * item itself – never to another control of it, e.g. a button that removes the record.
 */
function focusItem(item: HTMLElement) {
  const link = item.matches('a[href]') ? item : item.querySelector<HTMLElement>('a[href]');
  if (link !== null) {
    link.focus();
    return;
  }
  item.tabIndex = -1;
  item.focus();
}

/**
 * The end of a list read page by page: the button that reads the next page. It is the pattern of
 * GitLab Pajamas, Carbon and BBC GEL over the button of the library; no list is numbered, as the
 * API pages by a cursor without a total.
 *
 * - While a page is read the button says so and is `aria-disabled`, not `disabled`: a disabled
 *   button would lose the focus to the document (HTML Standard), and with it the person's place.
 *   `isBusy` does the same without the text, e.g. while the list is read again in the background,
 *   when a click would cancel that read (TanStack Query).
 * - When the page has come, a polite status says how many items it added (WCAG 4.1.3), and the
 *   focus goes to the first of them – they stand above the button, so from the button a keyboard
 *   would have to walk back through all of them (BBC GEL, Primer, GitLab). `list` is the element
 *   that holds the items and `itemSelector` finds them in it. Without `list` the focus stays on
 *   the button; when the last page removes the button, it goes to the status.
 * - The focus is moved only for the person who pressed the button and is still on it.
 *
 * `itemCount` is the number of items read so far. `label` replaces "Show more", e.g. with a noun.
 * The button is as wide as the list on phones; `className` reaches it.
 */
function LoadMore({
  hasNextPage,
  isLoading,
  isBusy = false,
  onLoadMore,
  itemCount,
  label,
  list,
  itemSelector = ':scope > li',
  className,
}: {
  hasNextPage: boolean;
  isLoading: boolean;
  isBusy?: boolean;
  onLoadMore: () => void;
  itemCount: number;
  label?: ReactNode;
  list?: RefObject<HTMLElement | null>;
  itemSelector?: string;
  className?: string;
}) {
  const t = useTranslations('ui.loadMore');
  const [message, setMessage] = useState('');
  // The status is there from the first button on, so it exists before its text changes (ARIA22),
  // and stays after the last page, when the button is gone; a list of one page has none.
  const [hasBeenPressed, setHasBeenPressed] = useState(false);
  const status = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  /** What was there when the button was pressed, until its page has come or failed. */
  const pressed = useRef<{ itemCount: number; shown: number } | null>(null);

  useEffect(() => {
    if (isLoading || pressed.current === null) {
      return;
    }
    const before = pressed.current;
    pressed.current = null;
    const added = itemCount - before.itemCount;
    if (added <= 0) {
      // The read failed: its alert says so, and the focus stays on the button for the retry.
      return;
    }
    setMessage(t('loaded', { count: added }));
    const active = document.activeElement;
    const isStillHere = active === null || active === document.body || active === button.current;
    if (!isStillHere) {
      return;
    }
    const firstNew = shownItems(list?.current, itemSelector)[before.shown];
    if (firstNew !== undefined) {
      focusItem(firstNew);
    } else if (!hasNextPage) {
      status.current?.focus();
    }
  }, [isLoading, itemCount, hasNextPage, list, itemSelector, t]);

  return (
    <>
      {(hasNextPage || hasBeenPressed) && (
        <span
          ref={status}
          data-slot="load-more-status"
          role="status"
          tabIndex={-1}
          className="sr-only"
        >
          {message}
        </span>
      )}
      {hasNextPage && (
        <Button
          ref={button}
          data-slot="load-more"
          type="button"
          variant="outline"
          className={cn('w-full md:w-fit', className)}
          disabled={isLoading || isBusy}
          focusableWhenDisabled
          onClick={() => {
            pressed.current = {
              itemCount,
              shown: shownItems(list?.current, itemSelector).length,
            };
            setHasBeenPressed(true);
            setMessage('');
            onLoadMore();
          }}
        >
          {isLoading ? t('loading') : (label ?? t('show'))}
        </Button>
      )}
    </>
  );
}

export { LoadMore };

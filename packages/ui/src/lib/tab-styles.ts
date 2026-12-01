import { cn } from '@trybun/ui/lib/utils';

/**
 * The look of an underlined tab, shared by `TabsTrigger` (a tab that shows a panel) and
 * `TabNavLink` (a link to another page), so the two cannot drift apart: the size, the text, the
 * colours, the mark of the current item (`data-active`), the focus ring and the transition. What
 * only one of them needs stays with it. The ring is inside the item, as the row scrolls sideways
 * and would cut off a ring around it. In forced colours, which remove the ring, the outline is
 * the indicator: it is set only on focus (`focus-visible:outline-hidden` – without the variant it
 * would be drawn around every tab at rest) and inside the item too (`-outline-offset-2`), where
 * the bar cannot cut it off.
 *
 * The mark of the current item is its bottom border; every other item has a transparent one, so
 * that the ring ends above the place of the line. Forced colours draw a transparent border, which
 * would underline every item: there an item that is not the current one has a border of no width
 * and padding in its place, as the tabs of the WAI-ARIA APG and the service navigation of GOV.UK
 * have. And the line of the current item is twice as thick there, as the colour of the text,
 * which marks it otherwise, is gone, and on a tab that is a button the line has the colour of
 * the line under the row while the tab has no focus (§13.4). The border and the padding are 4 px together in that mode on
 * every item, so no text moves between them.
 *
 * The classes are written through `cn`, so the lint and Prettier check them like those of a
 * `className` (§18.6).
 */
export const TAB_CLASS_NAME = cn(
  '-mb-px inline-flex h-11 items-center gap-1.5 border-b-2 border-transparent px-3 type-body-strong whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:-outline-offset-2 focus-visible:ring-inset forced-colors:border-b-0 forced-colors:pb-1 xl:pointer-fine:h-8 data-active:border-primary data-active:text-foreground forced-colors:data-active:border-b-4 forced-colors:data-active:pb-0 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
);

/** The line under a row of tabs, on which the mark of the current tab sits. */
export const TAB_ROW_CLASS_NAME = cn('border-b border-border');

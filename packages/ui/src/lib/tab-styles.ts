import { cn } from '@trybun/ui/lib/utils';

/**
 * The look of an underlined tab, shared by `TabsTrigger` (a tab that shows a panel) and
 * `TabNavLink` (a link to another page), so the two cannot drift apart: the size, the text, the
 * colours, the mark of the current item (`data-active`), the focus ring and the transition. What
 * only one of them needs stays with it. The mark is a line drawn by the border of an `::after`
 * that only the current item has: a transparent border on every item, to keep the place of the
 * line, is drawn in forced colours and would underline them all (§13.4). The padding keeps the
 * place instead. In forced colours, where the line has the colour of the text and of the line
 * under the row, it is twice as thick. The ring is inside the item, as the row scrolls sideways
 * and would cut off a ring around it. In forced colours, which remove the ring, the outline is
 * the indicator: it is set only on focus (`focus-visible:outline-hidden` – without the variant it
 * would be drawn around every tab at rest) and inside the item too (`-outline-offset-2`), where
 * the bar cannot cut it off. The classes are written through `cn`, so the lint and Prettier check
 * them like those of a `className` (§18.6).
 */
export const TAB_CLASS_NAME = cn(
  'relative -mb-px inline-flex h-11 items-center gap-1.5 px-3 pb-0.5 type-body-strong whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:-outline-offset-2 focus-visible:ring-inset xl:pointer-fine:h-8 data-active:text-foreground data-active:after:absolute data-active:after:inset-x-0 data-active:after:bottom-0 data-active:after:border-b-2 data-active:after:border-primary forced-colors:data-active:after:border-b-4 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
);

/** The line under a row of tabs, on which the mark of the current tab sits. */
export const TAB_ROW_CLASS_NAME = cn('border-b border-border');

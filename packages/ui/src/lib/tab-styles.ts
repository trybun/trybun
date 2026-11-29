import { cn } from '@trybun/ui/lib/utils';

/**
 * The look of an underlined tab, shared by `TabsTrigger` (a tab that shows a panel) and
 * `TabNavLink` (a link to another page), so the two cannot drift apart: the size, the text, the
 * colours, the mark of the current item (`data-active`), the focus ring and the transition. What
 * only one of them needs stays with it. The ring is inside the item, as the row scrolls sideways
 * and would cut off a ring around it. In forced colours, which remove the ring, the outline is
 * the indicator: it is set only on focus (`focus-visible:outline-hidden` – without the variant it
 * would be drawn around every tab at rest) and inside the item too (`-outline-offset-2`), where
 * the bar cannot cut it off. The classes are written through `cn`, so the lint and Prettier check
 * them like those of a `className` (§18.6).
 */
export const TAB_CLASS_NAME = cn(
  '-mb-px inline-flex h-11 items-center gap-1.5 border-b-2 border-transparent px-3 type-body-strong whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:-outline-offset-2 focus-visible:ring-inset xl:pointer-fine:h-8 data-active:border-primary data-active:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
);

/** The line under a row of tabs, on which the mark of the current tab sits. */
export const TAB_ROW_CLASS_NAME = cn('border-b border-border');

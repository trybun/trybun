import { cn } from './utils.js';

/**
 * The look of an underlined tab, shared by `TabsTrigger` (a tab that shows a panel) and
 * `TabNavLink` (a link to another page), so the two cannot drift apart. Both mark the current
 * item with `data-active`. The module has no `'use client'`, so server code may use it too.
 */
export const TAB_CLASS_NAME = cn(
  '-mb-px inline-flex h-11 shrink-0 items-center justify-center gap-1.5 border-b-2 border-transparent px-3 type-body-strong whitespace-nowrap text-muted-foreground transition-colors outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 xl:pointer-fine:h-8 data-active:border-primary data-active:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
);

/** The line under a row of tabs, on which the mark of the current tab sits. */
export const TAB_ROW_CLASS_NAME = cn('border-b border-border');

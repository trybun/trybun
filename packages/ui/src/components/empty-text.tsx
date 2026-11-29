import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps } from 'react';

/**
 * The text that stands in for an empty list or a list with no candidates: UI text in the
 * muted colour, as the compact empty state of Plane and Carbon ("if space is limited, use just
 * text"). A page that needs a heading and an action uses `Notice` instead.
 */
function EmptyText({ className, ...props }: ComponentProps<'p'>) {
  return <Text className={cn('text-muted-foreground', className)} {...props} />;
}

export { EmptyText };

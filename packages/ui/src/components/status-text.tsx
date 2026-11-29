import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps } from 'react';

/**
 * A short line that says what the application is doing now – checking a link, redirecting,
 * reading a list: muted UI text in a `role="status"` element, announced politely
 * (WCAG 2.2 SC 4.1.3). `reading` is for a page of reading text, e.g. an invitation or the setup
 * wizard (16 px). A list that waits for its query uses `LoadingStatus`, which adds the offline
 * text.
 */
function StatusText({
  reading = false,
  className,
  ...props
}: { reading?: boolean } & ComponentProps<'p'>) {
  return (
    <Text
      role="status"
      variant={reading ? 'body-reading' : 'body'}
      className={cn('text-muted-foreground', className)}
      {...props}
    />
  );
}

export { StatusText };

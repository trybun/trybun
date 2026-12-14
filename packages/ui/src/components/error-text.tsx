import type { ComponentProps } from 'react';
import { cn } from '@trybun/ui/lib/utils';
import { Text } from './text.js';

/**
 * A short error in the text of a place, said as it appears (`role="alert"`): the error of a read
 * that failed (`QueryErrorAlert`), a sign-out that failed under its button (#425). An error that
 * the keyboard must continue from – the error of a whole form – is `FormError`, which takes the
 * focus instead.
 */
function ErrorText({ className, ...props }: ComponentProps<typeof Text>) {
  return (
    <Text
      role="alert"
      data-slot="error-text"
      className={cn('text-destructive', className)}
      {...props}
    />
  );
}

export { ErrorText };

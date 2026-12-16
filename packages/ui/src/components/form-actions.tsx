import { cn } from '@trybun/ui/lib/utils';
import type { ComponentProps } from 'react';

/**
 * The Save button of a page form with its `SavedMessage`: in one row from `md`, the message after
 * the button; on a phone, where the button is full width, the message under it.
 */
function FormActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="form-actions"
      className={cn('flex flex-col gap-2 md:flex-row md:items-center md:gap-3', className)}
      {...props}
    />
  );
}

export { FormActions };

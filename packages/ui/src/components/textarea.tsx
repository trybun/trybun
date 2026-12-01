import { Field as FieldPrimitive } from '@base-ui/react/field';
import { cn } from '@trybun/ui/lib/utils';
import type * as React from 'react';

// A Base UI `Field.Control` rendered as a textarea, so `FieldLabel`, `FieldDescription` and
// `FieldError` link to it like to `Input`. It grows with its content up to a maximum height, then
// scrolls; 16 px text on touch devices, so that iOS does not zoom in on focus (§2.9); the focus
// and invalid states are those of `Input`.
function Textarea({ className, value, defaultValue, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <FieldPrimitive.Control
      value={value}
      defaultValue={defaultValue}
      render={
        <textarea
          data-slot="textarea"
          className={cn(
            'flex field-sizing-content max-h-96 min-h-24 w-full rounded-control border border-input bg-transparent px-3 py-2.5 text-base transition-colors placeholder:text-muted-foreground hover:border-input-hover focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 disabled:hover:not-aria-invalid:border-input aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive xl:pointer-fine:px-2.5 xl:pointer-fine:py-2 xl:pointer-fine:text-sm',
            className,
          )}
          {...props}
        />
      }
    />
  );
}

export { Textarea };

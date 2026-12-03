'use client';

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import { cn } from '@trybun/ui/lib/utils';
import { CheckIcon } from 'lucide-react';

// The box is 16 px; the `after` element extends the hit area to 44 px on phones and tablets (§2.9)
// and to 24 px on desktop with a precise pointer, so an unlabelled checkbox meets WCAG 2.5.8 by its
// size (#658). The element is laid out inside the 1 px border, so 15 and 5 px insets. Inside a
// choice card – a `FieldLabel` around a `Field` – the whole card is the hit area and shows the
// focus; the card rules are important, because the group selector is weaker than `focus-visible:*`.
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer relative flex size-4 shrink-0 items-center justify-center rounded-inner border border-input transition-colors group-has-[:focus-visible]/field-label:ring-0! group-has-[:focus-visible]/field-label:ring-offset-0! group-has-[:focus-visible]/field-label:not-data-checked:border-input! after:absolute after:-inset-3.75 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive aria-invalid:aria-checked:border-primary xl:pointer-fine:after:-inset-1.25 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none [&>svg]:size-3.5"
      >
        <CheckIcon aria-hidden />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };

'use client';

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import { useFormBusy } from '@trybun/ui/components/form';
import { cn } from '@trybun/ui/lib/utils';
import { CheckIcon } from 'lucide-react';

// The box is 16 px (`--choice-size`); the `after` element extends the hit area (`--hit-area`) to 44
// px on phones and tablets (§2.9) and to 24 px on desktop with a precise pointer, so an unlabelled
// checkbox meets WCAG 2.5.8 by its size (#658). It has a fixed size and is centred on the box, not
// set by insets: an inset counts from inside the border, and browsers round a border down to whole
// device pixels (CSS Values 4), so at 150 % a 1 px border is 0.67 px and an inset area would grow.
// Inside a choice card – a `FieldLabel` around a `Field` – the whole card is the hit area and shows
// the focus; the card rules are important, because the group selector is weaker than
// `focus-visible:*`. In a form that is being sent it takes no change and keeps the focus (`Form`).
function Checkbox({ className, readOnly, ...props }: CheckboxPrimitive.Root.Props) {
  const isBusy = useFormBusy();
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      readOnly={isBusy || readOnly}
      {...(isBusy && { 'aria-disabled': true })}
      className={cn(
        'peer relative flex size-(--choice-size) shrink-0 items-center justify-center rounded-inner border border-input transition-colors group-has-[:focus-visible]/field-label:ring-0! group-has-[:focus-visible]/field-label:ring-offset-0! group-has-[:focus-visible]/field-label:not-data-checked:border-input! after:absolute after:top-1/2 after:left-1/2 after:size-(--hit-area) after:-translate-1/2 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden not-data-disabled:aria-disabled:opacity-80 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive aria-invalid:aria-checked:border-primary data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none [&>svg]:size-icon-compact"
      >
        <CheckIcon aria-hidden />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };

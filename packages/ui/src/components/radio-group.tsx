'use client';

import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';
import { useFormBusy } from '@trybun/ui/components/form';
import { cn } from '@trybun/ui/lib/utils';

// In a form that is being sent it takes no choice and keeps the focus (`Form`).
function RadioGroup({ className, readOnly, ...props }: RadioGroupPrimitive.Props) {
  const isBusy = useFormBusy();
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      readOnly={isBusy || readOnly}
      {...(isBusy && { 'aria-disabled': true })}
      className={cn('grid w-full gap-2', className)}
      {...props}
    />
  );
}

// The circle is 16 px; the `after` element extends the hit area to 44 px on phones and tablets
// (§2.9) and to 24 px on desktop with a precise pointer, so an unlabelled radio button meets WCAG
// 2.5.8 by its size (#658). It has a fixed size and is centred on the circle, not set by insets: an
// inset counts from inside the border, and browsers round a border down to whole device pixels (CSS
// Values 4), so at 150 % a 1 px border is 0.67 px and an inset area would grow. Inside a choice
// card – a `FieldLabel` around a `Field` – the whole card is the hit area and shows the focus; the
// card rules are important, because the group selector is weaker than `focus-visible:*`. The dot is
// drawn by a border, not by a background: forced colours remove a background, and a checked radio
// button would look like one that is not (§13.4).
function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  const isBusy = useFormBusy();
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      {...(isBusy && { 'aria-disabled': true })}
      className={cn(
        'group/radio-group-item peer relative flex aspect-square size-(--choice-size) shrink-0 rounded-full border border-input group-has-[:focus-visible]/field-label:ring-0! group-has-[:focus-visible]/field-label:ring-offset-0! group-has-[:focus-visible]/field-label:not-data-checked:border-input! after:absolute after:top-1/2 after:left-1/2 after:size-(--hit-area) after:-translate-1/2 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden not-data-disabled:aria-disabled:opacity-80 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive aria-invalid:aria-checked:border-primary data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="flex size-(--choice-size) items-center justify-center"
      >
        <span className="absolute top-1/2 left-1/2 size-0 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-primary-foreground" />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  );
}

export { RadioGroup, RadioGroupItem };

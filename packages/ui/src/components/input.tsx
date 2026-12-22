import { Input as InputPrimitive } from '@base-ui/react/input';
import { useFormBusy } from '@trybun/ui/components/form';
import { cn } from '@trybun/ui/lib/utils';
import type * as React from 'react';

// 44 px high and 16 px text on touch devices, so that iOS does not zoom in on focus (§2.9).
// In a form that is being sent it is read-only (`Form`).
function Input({ className, type, readOnly, ...props }: React.ComponentProps<'input'>) {
  const isBusy = useFormBusy();
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      data-busy={isBusy ? '' : undefined}
      readOnly={isBusy || readOnly}
      className={cn(
        'h-control w-full min-w-0 rounded-control border border-input bg-transparent px-3 py-1 text-base transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground hover:border-input-hover focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive not-focus-visible:data-busy:border-input-unavailable xl:pointer-fine:px-2.5 xl:pointer-fine:text-sm',
        className,
      )}
      {...props}
    />
  );
}

export { Input };

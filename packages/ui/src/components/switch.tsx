'use client';

import { Switch as SwitchPrimitive } from '@base-ui/react/switch';
import { cn } from '@trybun/ui/lib/utils';

// The track is 24 px high; the `after` element extends the hit area to 44 px on phones and
// tablets (§2.9). It has a fixed size centred on the track, as a border is rounded to whole
// device pixels (0.67 px at 150 %) and an area set by insets would grow with it (#669). On
// desktop with a precise pointer the track is the hit area.
// Forced colours remove the backgrounds and the shadow, which are the thumb and the mark of the
// state: there the transparent borders of the track and of the thumb are drawn, and the track of
// a switch that is on is filled with the colour of the system for the selection, by a rule of
// `globals.css` (§13.4).
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent bg-input transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive xl:pointer-fine:after:content-none data-checked:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-(--switch-thumb-size) translate-x-0.5 rounded-full border border-transparent bg-background shadow-raised transition-transform [--switch-thumb-size:--spacing(5)] data-checked:translate-x-5.5"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };

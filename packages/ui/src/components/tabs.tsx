'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { TAB_CLASS_NAME, TAB_ROW_CLASS_NAME } from '@trybun/ui/lib/tab-styles';
import { cn } from '@trybun/ui/lib/utils';
import { useState } from 'react';
import { ScrollFade } from './scroll-fade.js';

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  );
}

// The list scrolls horizontally on narrow screens instead of wrapping; a fade shows the side that
// hides more tabs, and the selected tab is scrolled into view (Rule 9).
function TabsList({ className, ref, ...props }: TabsPrimitive.List.Props) {
  const [list, setList] = useState<HTMLDivElement | null>(null);
  return (
    <ScrollFade scroller={list}>
      <TabsPrimitive.List
        ref={(element: HTMLDivElement | null) => {
          setList(element);
          if (typeof ref === 'function') {
            ref(element);
          } else if (ref) {
            ref.current = element;
          }
        }}
        data-slot="tabs-list"
        className={cn(
          'flex w-full items-center justify-start overflow-x-auto',
          TAB_ROW_CLASS_NAME,
          className,
        )}
        {...props}
      />
    </ScrollFade>
  );
}

// Triggers are 44 px touch targets (§2.9); compact only on desktop with a precise pointer.
function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        TAB_CLASS_NAME,
        'shrink-0 justify-center select-none disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn(
        'text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };

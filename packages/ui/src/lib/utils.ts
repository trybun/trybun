import { createCn } from 'cn/config';

/**
 * `cn` that knows the role names of the theme (`globals.css`): the radii `rounded-inner`,
 * `-control`, `-container` and `-dialog`, and the shadows `shadow-raised`, `-overlay` and `-modal`.
 * The plain `cn` of the `cn` package keeps an unknown name next to a conflicting class, so a
 * caller's `className` would no longer win (§18.6). Every component of `@trybun/ui` and of the web
 * application imports `cn` from here, never from `cn` directly.
 */
export const cn = createCn({
  extend: {
    theme: {
      radius: ['inner', 'control', 'container', 'dialog'],
      shadow: ['raised', 'overlay', 'modal'],
    },
  },
});

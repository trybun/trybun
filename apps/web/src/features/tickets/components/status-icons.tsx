import { createLucideIcon } from 'lucide-react';

// Lucide has no progress circles. These two are drawn on its 24-unit grid with its stroke, so
// they sit beside its icons in a status badge (#719): a circle with a filled pie of a half and of
// three quarters, which tells `in_progress` and `in_verification` apart in greyscale.

/** A circle filled to its half: work in progress. */
export const CircleHalfIcon = createLucideIcon('circle-half', [
  ['circle', { cx: '12', cy: '12', r: '10', key: 'circle' }],
  ['path', { d: 'M12 2a10 10 0 0 1 0 20Z', fill: 'currentColor', key: 'half' }],
]);

/** A circle filled to three quarters: work under verification. */
export const CircleThreeQuartersIcon = createLucideIcon('circle-three-quarters', [
  ['circle', { cx: '12', cy: '12', r: '10', key: 'circle' }],
  ['path', { d: 'M12 2a10 10 0 1 1-10 10h10Z', fill: 'currentColor', key: 'pie' }],
]);

import { createCn } from 'cn/config';

/**
 * `cn` that knows the role names of the theme (`globals.css`): the radii `rounded-inner`,
 * `-control`, `-container` and `-dialog`, the shadows `shadow-raised`, `-overlay` and `-modal`, the
 * sizes `control`, `control-sm`, `menu-item`, `nav-item`, `row` and `target` (`h-control`,
 * `min-h-target`, `min-h-menu-item`, `min-h-nav-item`, `h-row`, `pr-control`), the icon sizes
 * `icon`, `icon-badge`, `icon-compact`, `icon-nav` and `icon-bar` (`size-icon`), the durations
 * `duration-fast`, `-default`, `-base`, `-toast`, `-slow`, `-swipe`, `-drawer` and `-stack`, the
 * easings `ease-default`, `-emphasized`, `-sheet` and `-spring`, and the text styles `type-*`.
 * The plain `cn` of the `cn` package keeps an unknown name next to a conflicting class,
 * and reads `type-body` as a text colour, so a caller's `className` would no longer win (§18.6).
 * Every component of `@trybun/ui` and of the web application imports `cn` from here, never from
 * `cn` directly.
 *
 * A text style sets size, line height, weight and letter spacing, so a later `type-*` replaces an
 * earlier one and any of those four. A later `font-medium` or `leading-none` stays next to it and
 * wins in the CSS, which lists the `type-*` utilities first.
 */
export const cn = createCn<'type'>({
  extend: {
    theme: {
      radius: ['inner', 'control', 'container', 'dialog'],
      shadow: ['raised', 'overlay', 'modal'],
      spacing: [
        'control',
        'control-sm',
        'menu-item',
        'nav-item',
        'row',
        'target',
        'icon',
        'icon-badge',
        'icon-compact',
        'icon-nav',
        'icon-bar',
      ],
      ease: ['default', 'emphasized', 'sheet', 'spring'],
    },
    classGroups: {
      duration: [
        { duration: ['fast', 'default', 'base', 'toast', 'slow', 'swipe', 'drawer', 'stack'] },
      ],
      type: [
        {
          type: [
            'title-page',
            'title-section',
            'title-group',
            'body-reading',
            'body-reading-strong',
            'body',
            'body-prose',
            'body-strong',
            'caption',
          ],
        },
      ],
    },
    conflictingClassGroups: {
      type: ['font-size', 'leading', 'font-weight', 'tracking'],
    },
  },
});

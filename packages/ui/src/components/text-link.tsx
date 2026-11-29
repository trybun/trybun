import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cn } from '@trybun/ui/lib/utils';

/**
 * A link that reads as text, not as a button, in the link colour.
 *
 * - On its own line (the default) it is UI text, 44 px high on touch and compact with a fine
 *   pointer on wide screens (§2.9), and underlined on hover, as the links of Primer and Radix.
 * - `inline` is a link inside a sentence: it keeps the size of the text around it and is always
 *   underlined, so it is not told apart by colour alone (WCAG 1.4.1, technique G183), as the
 *   links of `Markdown`.
 *
 * It renders an `a`; `render` gives the link of a router (`render={<Link href="/help" />}`), which
 * an application binds once in a wrapper of its own. It needs `href` or `render` to be a link.
 * `render` is an empty element: its own children would replace the content.
 */
function TextLink({
  inline = false,
  className,
  render,
  ...props
}: { inline?: boolean } & useRender.ComponentProps<'a'>) {
  return useRender({
    defaultTagName: 'a',
    render,
    props: mergeProps<'a'>(
      {
        className: cn(
          'rounded-inner font-medium text-link underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
          inline
            ? 'underline'
            : 'flex min-h-11 w-fit items-center type-body-strong hover:underline xl:pointer-fine:min-h-0',
          className,
        ),
      },
      props,
    ),
    state: { slot: 'text-link', inline },
  });
}

export { TextLink };

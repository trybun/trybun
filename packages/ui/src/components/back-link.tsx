import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cn } from '@trybun/ui/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';

/**
 * The link above the heading of a detail page back to the page it belongs to, as the back link
 * of GOV.UK and the parent link of Primer's page header: a real link to the parent page, whose
 * name is the label ("Projects"), never a history step. It is 44 px high on touch and compact
 * with a fine pointer on wide screens (§2.9).
 *
 * It renders an `a`; `render` gives the link of a router (`render={<Link href="/projects" />}`),
 * which an application binds once in a wrapper of its own. It needs `href` or `render` to be a link.
 * `render` is an empty element: its own children would replace the content.
 */
function BackLink({ className, children, render, ...props }: useRender.ComponentProps<'a'>) {
  return useRender({
    defaultTagName: 'a',
    render,
    props: mergeProps<'a'>(
      {
        className: cn(
          'flex min-h-11 w-fit items-center gap-1 rounded-inner type-body-strong text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden xl:pointer-fine:min-h-0',
          className,
        ),
        children: (
          <>
            <ChevronLeftIcon aria-hidden className="size-4" />
            {children}
          </>
        ),
      },
      props,
    ),
    state: { slot: 'back-link' },
  });
}

export { BackLink };

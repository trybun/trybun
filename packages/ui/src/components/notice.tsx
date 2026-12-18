import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { Heading, type HeadingLevel } from '@trybun/ui/components/heading';
import { Text } from '@trybun/ui/components/text';
import { cn } from '@trybun/ui/lib/utils';
import type { ReactNode } from 'react';

/**
 * A page or an area that only tells the person something and offers what to do next: a
 * heading, the explanation and one action – a page that was not found, an error, an empty area,
 * the end of a flow.
 * `headingLevel` continues the outline of the page around it. The explanation is reading text
 * (16 px), as it is the content of the page.
 *
 * `render={<section />}` with `headingId` makes it a region named by its heading. `render` is an
 * empty element that can take a name: its own children would replace the heading, the text and
 * the action, and its classes are joined, not merged, so classes of the place go on `Notice`.
 */
function Notice({
  title,
  headingLevel = 1,
  headingId,
  isPageHeading = false,
  render,
  children,
  action,
  className,
  ...props
}: {
  title: ReactNode;
  headingLevel?: HeadingLevel;
  /** The id of the heading; with `render` it also names the element (`aria-labelledby`). */
  headingId?: string;
  /**
   * The notice stands in for a page – not found, an error, too many requests –, so its heading is
   * the page's (`data-page-heading`, as `PageHeader` marks it), where an arrival puts the focus.
   */
  isPageHeading?: boolean;
  children?: ReactNode;
  /** The next step: a button or a link styled as one. */
  action?: ReactNode;
} & Omit<useRender.ComponentProps<'div'>, 'title' | 'children'>) {
  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps<'div'>(
      {
        className: cn('flex max-w-lg flex-col items-start gap-3', className),
        // A `div` without a role takes no name; an element given through `render` does.
        'aria-labelledby': render === undefined ? undefined : headingId,
        children: (
          <>
            <Heading
              level={headingLevel}
              id={headingId}
              data-page-heading={isPageHeading ? '' : undefined}
            >
              {title}
            </Heading>
            {children ? (
              <Text variant="body-reading" className="text-muted-foreground">
                {children}
              </Text>
            ) : null}
            {action}
          </>
        ),
      },
      props,
    ),
    state: { slot: 'notice' },
  });
}

export { Notice };

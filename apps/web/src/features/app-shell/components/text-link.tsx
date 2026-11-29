import { cn } from '@trybun/ui/lib/utils';
import Link from 'next/link';
import type { ComponentProps } from 'react';

/**
 * A link that reads as text, not as a button (Rule 6), in the link colour.
 *
 * - On its own line (the default) it is UI text, 44 px high on touch and compact with a fine
 *   pointer on wide screens (§2.9), and underlined on hover, as the links of Primer and Radix.
 * - `inline` is a link inside a sentence: it keeps the size of the text around it and is always
 *   underlined, so it is not told apart by colour alone (WCAG 1.4.1, technique G183), as the
 *   links of `Markdown`.
 *
 * `href` may be an external address (a licence, documentation); `next/link` renders it as a plain
 * link.
 */
export function TextLink({
  inline = false,
  className,
  ...props
}: { inline?: boolean } & ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        'rounded-inner font-medium text-link underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        inline
          ? 'underline'
          : 'flex min-h-11 w-fit items-center type-body-strong hover:underline xl:pointer-fine:min-h-0',
        className,
      )}
      {...props}
    />
  );
}

import { TextLink as UiTextLink } from '@trybun/ui/components/text-link';
import Link from 'next/link';
import type { ComponentProps } from 'react';

/**
 * `TextLink` of `@trybun/ui` with the link of Next.js, bound here once (§18.6): the application
 * uses this one, so every internal link navigates on the client and prefetches. `href` may be an
 * external address (a licence, documentation); `next/link` renders it as a plain link.
 */
export function TextLink({
  inline,
  className,
  children,
  ...link
}: { inline?: boolean } & ComponentProps<typeof Link>) {
  return (
    <UiTextLink
      {...(inline === undefined ? {} : { inline })}
      className={className}
      render={<Link {...link} />}
    >
      {children}
    </UiTextLink>
  );
}

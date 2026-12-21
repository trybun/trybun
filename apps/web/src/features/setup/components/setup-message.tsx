import { buttonVariants } from '@trybun/ui/components/button';
import { Notice } from '@trybun/ui/components/notice';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

/** The sign-in after the wizard returns to the getting-started checklist (§15.6). */
export const SIGN_IN_HREF = `/sign-in?${new URLSearchParams({ callbackUrl: '/admin' }).toString()}`;

/**
 * A state of the wizard without the form: invalid link, set up, account created. `ref` gives the
 * region, which takes the focus when it replaces the form after its submission: a callback, as
 * `Notice` is typed as the `div` it renders by default.
 */
export function SetupMessage({
  title,
  children,
  signIn = false,
  ref,
}: {
  title: string;
  children?: ReactNode;
  signIn?: boolean;
  ref?: (element: HTMLElement | null) => void;
}) {
  const t = useTranslations('setup');
  return (
    <Notice
      ref={ref}
      render={<section />}
      headingId="setup-message-title"
      headingLevel={2}
      title={title}
      className="max-w-none"
      action={
        signIn && (
          // A link styled as a button: it navigates, so it keeps the role of a link.
          <Link href={SIGN_IN_HREF} className={buttonVariants()}>
            {t('signIn')}
          </Link>
        )
      }
    >
      {children}
    </Notice>
  );
}

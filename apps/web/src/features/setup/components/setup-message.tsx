import { buttonVariants } from '@trybun/ui/components/button';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Notice } from '../../app-shell/components/notice.js';

/** The sign-in after the wizard returns to the getting-started checklist (§15.6). */
export const SIGN_IN_HREF = `/sign-in?${new URLSearchParams({ callbackUrl: '/admin' }).toString()}`;

/** A state of the wizard without the form: invalid link, set up, account created. */
export function SetupMessage({
  title,
  children,
  signIn = false,
}: {
  title: string;
  children?: ReactNode;
  signIn?: boolean;
}) {
  const t = useTranslations('setup');
  return (
    <Notice
      as="section"
      aria-labelledby="setup-message-title"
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

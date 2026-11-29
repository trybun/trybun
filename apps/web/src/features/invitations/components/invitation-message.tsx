import type { ReactNode } from 'react';
import { Notice } from '../../app-shell/components/notice.js';

/** A state of the acceptance page that ends the flow or needs the person's action (ADR 0009). */
export function InvitationMessage({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  /** A button that continues, e.g. Sign out or Try again. */
  action?: ReactNode;
}) {
  return (
    <Notice role="alert" title={title} headingLevel={2} action={action} className="max-w-none">
      {children}
    </Notice>
  );
}

'use client';

import { announce } from '@trybun/ui/lib/announce';
import { useEffect } from 'react';

/**
 * Says the message of a pending `Button` when the button becomes pending, and again when the
 * message changes while it is. It renders nothing: `Button` mounts it only while it is pending,
 * so `Button` itself stays a component that Server Components can render.
 */
function PendingAnnouncement({ message }: { message: string }) {
  // An action that ends before its message is said withdraws it: only the outcome is said.
  useEffect(() => announce(message), [message]);
  return null;
}

export { PendingAnnouncement };

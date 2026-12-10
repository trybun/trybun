'use client';

import { CSPProvider as BaseCSPProvider } from '@base-ui/react/csp-provider';
import { type ReactNode, useState } from 'react';

/**
 * The nonce of the Content Security Policy for the style elements Base UI renders (the one that
 * hides a scrollbar): without it the strict `style-src` of the application blocks them (#730). The
 * application renders it once, in its root layout, with the nonce of the request.
 *
 * It keeps the nonce of its first render, the one of the document's policy, which the hydration
 * receives: a refresh of the tree (`router.refresh()`, a server action that refreshes) renders the
 * layout in a new request with a new nonce, which the policy of the page does not allow.
 */
export function CSPProvider({ nonce, children }: { nonce?: string; children: ReactNode }) {
  const [documentNonce] = useState(nonce);
  return <BaseCSPProvider nonce={documentNonce}>{children}</BaseCSPProvider>;
}

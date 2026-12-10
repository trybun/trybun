import { headers } from 'next/headers.js';

/**
 * The request header through which `proxy.ts` passes the nonce of the page's Content Security
 * Policy to the rendering (the Next.js CSP guide): the root layout gives it to the components that
 * render their own style elements. The proxy sets it on every page request, so a value sent by the
 * browser never reaches a page.
 */
export const CSP_NONCE_HEADER = 'x-nonce';

/** The nonce of the page's policy, absent where the proxy does not run (the prefetches). */
export async function cspNonce(): Promise<string | undefined> {
  return (await headers()).get(CSP_NONCE_HEADER) ?? undefined;
}

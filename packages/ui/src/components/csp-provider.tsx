'use client';

/**
 * The nonce of the Content Security Policy for the style elements Base UI renders (the one that
 * hides a scrollbar): without it the strict `style-src` of the application blocks them (#730). The
 * application renders it once, in its root layout, with the nonce of the request.
 */
export { CSPProvider } from '@base-ui/react/csp-provider';

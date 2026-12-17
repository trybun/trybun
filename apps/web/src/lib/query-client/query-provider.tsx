'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { createBrowserQueryClient } from './browser-query-client.js';

/** The query cache of the browser: the only client-side store of server data (§18.5). */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createBrowserQueryClient);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

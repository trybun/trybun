'use client';

import { useQuery } from '@tanstack/react-query';
import type { Attachment } from '@trybun/contracts/attachments';
import { useState } from 'react';
import { browserApiClient } from '../../lib/api-client/browser-api-client.js';
import { attachmentsQueryOptions } from './queries.js';

/**
 * The attachments with these IDs, followed while one of them is being checked (Q7). `attachments`
 * is the latest answer, also while a changed set of IDs is read and when that read fails, so a file
 * whose check has ended never goes back to "Checking…". `answer` is the answer for exactly these
 * IDs, absent until it arrives.
 */
export function useAttachments(ids: readonly string[]): {
  attachments: readonly Attachment[];
  answer: readonly Attachment[] | undefined;
} {
  const { data, isPlaceholderData } = useQuery(attachmentsQueryOptions(browserApiClient, ids));
  const [latest, setLatest] = useState<readonly Attachment[]>([]);
  if (data !== undefined && data !== latest) {
    setLatest(data);
  }
  return { attachments: data ?? latest, answer: isPlaceholderData ? undefined : data };
}

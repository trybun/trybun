'use client';

import { referencedAttachmentIds, ticketImageIdsOf } from './markdown-references.js';
import { useAttachments } from './use-attachments.js';

/**
 * The images a ticket's Markdown shows inline (§13.3): the attachments it references, looked up by
 * their IDs independent of the pages of the attachment list, and kept when they are available
 * images of the same ticket. Polled while one of them is being checked (Q7).
 */
export function useTicketImageIds(ticketId: string, markdown: string): string[] {
  const { attachments } = useAttachments(referencedAttachmentIds(markdown));
  return ticketImageIdsOf(attachments, ticketId);
}

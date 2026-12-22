'use client';

import { useQuery } from '@tanstack/react-query';
import type { Attachment } from '@trybun/contracts/attachments';
import { browserApiClient } from '../../lib/api-client/browser-api-client.js';
import { currentUserQueryOptions } from '../users/queries.js';

/**
 * Whether a file of a ticket or a comment is the person's own upload, whose state changes – the
 * end of its check, read again after the form was sent – are later results of their own action
 * and are said (`saysState` of `AttachmentItem`, §18 situation map, item 47; question 14). The
 * files of others say nothing; until the account is read, none does.
 */
export function useIsOwnUpload(): (attachment: Pick<Attachment, 'uploadedBy'>) => boolean {
  const me = useQuery(currentUserQueryOptions(browserApiClient));
  const myId = me.data?.id;
  return (attachment) => myId !== undefined && attachment.uploadedBy?.id === myId;
}

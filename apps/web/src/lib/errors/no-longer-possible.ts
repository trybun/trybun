import { ApiError } from './api-error-class.js';

/**
 * The refusals no retry can overcome: the thing is gone (`404`), already decided by someone else
 * (an invitation no longer pending, a sharing request already decided), or archived meanwhile
 * (§18 situation map, question 26). A confirmation that meets one says why and offers only Close.
 */
const NO_LONGER_POSSIBLE = new Set<string>([
  'request.not_found',
  'organization.member_not_found',
  'invitation.not_pending',
  'ticket.sharing_not_pending',
  'project.archived',
  'organization.archived',
]);

export function isNoLongerPossible(error: unknown): boolean {
  return error instanceof ApiError && NO_LONGER_POSSIBLE.has(error.code);
}

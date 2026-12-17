'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AcceptInvitationDto, CreateInvitationDto } from '@trybun/contracts/invitations';
import { dataOf } from '../../lib/api-client/api-client.js';
import { ApiError } from '../../lib/errors/api-error.js';
import { browserApiClient } from '../../lib/api-client/browser-api-client.js';

/**
 * Invalidates the invitations, the projects and the accounts: issuing can also grant access
 * directly, which adds a member or the Administrator role, and creates an `invited` account (§7.4).
 */
export function useInvalidateInvitations() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['invitations'] }),
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
      queryClient.invalidateQueries({ queryKey: ['users', 'list'] }),
    ]);
}

/**
 * Whether the API refused an action that no retry can make succeed: the invitation is no longer
 * pending (§7.4) – accepted or revoked by someone else – or no longer visible (`404`, §17.2).
 */
export function isNoLongerActionable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'invitation.not_pending' || error.code === 'request.not_found')
  );
}

/**
 * The invitations are read again after a change – except after a refusal that no retry can
 * overcome: its confirmation says why and stays open, and the list it belongs to, which may leave
 * the page without its last invitation, is read again when the confirmation closes (§7.4).
 */
function invalidateUnlessFinal(invalidate: () => Promise<unknown>) {
  return (_data: unknown, error: unknown) =>
    isNoLongerActionable(error) ? undefined : invalidate();
}

/** Issues an invitation with its link, or grants the access to an active account (§7.4). */
/** The key of the issued invitations, for the dialog that waits on them. */
export const CREATE_INVITATION_KEY = ['invitations', 'create'];

export function useCreateInvitation() {
  const invalidate = useInvalidateInvitations();
  return useMutation({
    meta: { personChange: true },
    mutationKey: CREATE_INVITATION_KEY,
    mutationFn: (input: CreateInvitationDto) =>
      dataOf(browserApiClient.POST('/api/v1/invitations', { body: input })),
    onSettled: () => invalidate(),
  });
}

/** A new link for an invitation; the old link stops working (§7.4). */
export function useResendInvitation() {
  const invalidate = useInvalidateInvitations();
  return useMutation({
    meta: { personChange: true },
    mutationFn: (invitationId: string) =>
      dataOf(
        browserApiClient.POST('/api/v1/invitations/{invitationId}/resending', {
          params: { path: { invitationId } },
        }),
      ),
    onSettled: invalidateUnlessFinal(invalidate),
  });
}

/** Revokes a pending invitation (§7.4). */
export function useRevokeInvitation() {
  const invalidate = useInvalidateInvitations();
  return useMutation({
    meta: { personChange: true },
    mutationFn: (invitationId: string) =>
      dataOf(
        browserApiClient.POST('/api/v1/invitations/{invitationId}/revocation', {
          params: { path: { invitationId } },
        }),
      ),
    onSettled: invalidateUnlessFinal(invalidate),
  });
}

/** Accepts an invitation with a password or with the session of a provider sign-in (ADR 0009). */
export function useAcceptInvitation() {
  return useMutation({
    meta: { personChange: true },
    mutationFn: (input: AcceptInvitationDto) =>
      dataOf(browserApiClient.POST('/api/v1/invitations/acceptance', { body: input })),
  });
}

'use client';

import { INVITATION_VALIDITY_DAYS, type Invitation } from '@trybun/contracts/invitations';
import { Button } from '@trybun/ui/components/button';
import { DATE } from '@trybun/ui/components/timestamp';
import { announceChange } from '@trybun/ui/components/toast';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { useFormatter, useTranslations } from 'next-intl';
import { lazy, Suspense, useRef, useState, type Ref } from 'react';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import {
  isNoLongerActionable,
  useInvalidateInvitations,
  useResendInvitation,
  useRevokeInvitation,
} from '../mutations.js';
import type { IssuedInvitation } from './invitation-form.js';
import {
  ListRow,
  RowActions,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';
import { usePersonName } from '../../users/components/person-name.js';

// The new link opens only after a resending, so its dialog code loads then (§18.5).
const InvitationLinkDialog = lazy(() =>
  import('./invitation-link-dialog.js').then((module) => ({
    default: module.InvitationLinkDialog,
  })),
);

/** An action on an invitation that needs a confirmation first. */
type PendingAction = { kind: 'resend' | 'revoke'; invitation: Invitation };

/**
 * Pending invitations (§7.4) – of a project in its Members tab, of an account on the Accounts page
 * – each with its title, the inviting person and the expiry, with **Copy new link** – a resending
 * after a confirmation that the old link stops working, then the new link – and **Revoke**, each
 * only when the invitation's `allowedActions` list it.
 */
export function PendingInvitationList({
  invitations,
  titleOf,
  detailOf,
  nameOf,
  listRef,
  'aria-label': ariaLabel,
}: {
  invitations: Invitation[];
  /** The first line of an invitation, e.g. its address or its target. */
  titleOf: (invitation: Invitation) => string;
  /** What precedes the inviting person, e.g. the role. */
  detailOf?: (invitation: Invitation) => string | undefined;
  /** The invitation in the names of its buttons, unique in the list; its address by default. */
  nameOf?: (invitation: Invitation) => string;
  /**
   * The element of the rows, for a list read page by page – a project's, in `InfiniteListState`,
   * whose **Show more** takes the focus to its first new row; each title is then marked with
   * `loadMoreItem`. None for the invitations of an account, which are read at once.
   */
  listRef?: Ref<HTMLUListElement>;
  'aria-label'?: string;
}) {
  const t = useTranslations('invitations.pending');
  const personName = usePersonName();
  const format = useFormatter();
  const resend = useResendInvitation();
  const revoke = useRevokeInvitation();
  const invalidate = useInvalidateInvitations();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [newLink, setNewLink] = useState<IssuedInvitation | null>(null);
  // A refusal no retry can overcome leaves the list as it was while its confirmation says why.
  const isStale = useRef(false);

  // An invitation is named by its address; an account without one by the person's name.
  const emailOf = (invitation: Invitation) => invitation.user.email ?? personName(invitation.user);
  const accessibleNameOf = nameOf ?? emailOf;
  // No inviting person: the system issued the invitation (§7.4).
  const invitedByOf = ({ invitedBy }: Invitation) =>
    invitedBy === null ? t('invitedBySystem') : t('invitedBy', { name: personName(invitedBy) });

  // A refusal stays in the confirmation (§18 situation map, C10); one that no retry can overcome –
  // the invitation is no longer pending – offers only Close, and the list is read again then.
  const confirm = async ({ kind, invitation }: PendingAction) => {
    try {
      if (kind === 'resend') {
        const resent = await resend.mutateAsync(invitation.id);
        setNewLink({
          email: emailOf(invitation),
          link: resent.link,
          expiresAt: resent.invitation.expiresAt,
        });
        return;
      }
      await revoke.mutateAsync(invitation.id);
      announceChange(t('revoked'));
    } catch (error) {
      isStale.current = isNoLongerActionable(error);
      throw error;
    }
  };
  const close = () => {
    setPending(null);
    if (isStale.current) {
      isStale.current = false;
      void invalidate();
    }
  };

  return (
    <>
      <RowList ref={listRef} aria-label={ariaLabel}>
        {invitations.map((invitation) => (
          <ListRow key={invitation.id}>
            <RowContent>
              {/* Marked only as a paged list of its own: inside an account of the paged
                  accounts its rows would count as accounts. */}
              <RowTitle {...(listRef === undefined ? {} : loadMoreItem(invitation.id))}>
                {titleOf(invitation)}
              </RowTitle>
              <RowDescription>
                {[detailOf?.(invitation), invitedByOf(invitation)]
                  .filter((part) => part !== undefined)
                  .join(' · ')}
              </RowDescription>
              <RowDescription>
                {t('expires', {
                  date: format.dateTime(new Date(invitation.expiresAt), DATE),
                })}
              </RowDescription>
            </RowContent>
            <RowActions>
              {invitation.allowedActions.includes('resend') && (
                <Button
                  variant="outline"
                  className="flex-1 md:flex-none"
                  aria-label={t('copyNewLinkOf', { email: accessibleNameOf(invitation) })}
                  onClick={() => setPending({ kind: 'resend', invitation })}
                >
                  {t('copyNewLink')}
                </Button>
              )}
              {invitation.allowedActions.includes('revoke') && (
                <Button
                  variant="outline"
                  className="flex-1 md:flex-none"
                  aria-label={t('revokeOf', { email: accessibleNameOf(invitation) })}
                  onClick={() => setPending({ kind: 'revoke', invitation })}
                >
                  {t('revoke')}
                </Button>
              )}
            </RowActions>
          </ListRow>
        ))}
      </RowList>
      {pending !== null && (
        <LazyConfirmDialog
          title={
            pending.kind === 'resend'
              ? t('resendTitle', { email: emailOf(pending.invitation) })
              : t('revokeTitle', { email: emailOf(pending.invitation) })
          }
          description={
            pending.kind === 'resend'
              ? t('resendDescription', { days: INVITATION_VALIDITY_DAYS })
              : t('revokeDescription')
          }
          confirmLabel={pending.kind === 'resend' ? t('resendConfirm') : t('revokeConfirm')}
          cancelLabel={t('cancel')}
          // Both lose something the inverse cannot restore: the old link, or the invitation (B2).
          isDestructive
          pendingMessage={pending.kind === 'resend' ? t('resending') : t('revoking')}
          isFinalError={isNoLongerActionable}
          onConfirm={() => confirm(pending)}
          onClose={close}
        />
      )}
      {newLink !== null && (
        <Suspense>
          <InvitationLinkDialog
            title={t('newLinkTitle')}
            description={t('newLinkDescription', { email: newLink.email })}
            closeLabel={t('close')}
            link={newLink.link}
            expiresAt={newLink.expiresAt}
            onClose={() => setNewLink(null)}
          />
        </Suspense>
      )}
    </>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import type { Invitation } from '@trybun/contracts/invitations';
import type { User } from '@trybun/contracts/users';
import { Text } from '@trybun/ui/components/text';
import { LOAD_MORE_ITEM_ATTRIBUTE, shownItems } from '@trybun/ui/lib/load-more-item';
import { useTranslations } from 'next-intl';
import { useRef, type ReactNode } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorRetry } from '../../app-shell/components/query-error-retry.js';
import { useQueryRetry } from '../../app-shell/use-query-retry.js';
import { accountsInvitationsQueryOptions, hasPendingInvitations } from '../queries.js';
import { LazyInviteDialog } from './lazy-invite-dialog.js';
import { PendingInvitationList } from './pending-invitation-list.js';
import { usePersonName } from '../../users/components/person-name.js';

/**
 * The pending invitations of an account on the Accounts page (§7.4): target, inviting person and
 * expiry, with **Copy new link** and **Revoke** where allowed. They are read only for an account
 * whose `pendingInvitationCount` says it has some (`hasPendingInvitations`), with those of the other
 * accounts of its page in one query (`accountsInvitationsQueryOptions`, #357), loaded with the page
 * of accounts (`usersQueryOptions`) so the list never moves the rows below it (#310). An
 * `invited` account without one – reactivated, or all its invitations expired or revoked – has no
 * working link, so **Invite** is offered for its address right away. Deactivated accounts have
 * none: deactivating revokes them. A failed read shows its error with **Try again** at the first
 * account of the page with invitations and says so at the others (#471): the invitations never
 * just disappear. Nothing is rendered – not even `wrap` –
 * while there is nothing to show.
 */
export function AccountInvitations({
  user,
  pageAccounts,
  wrap,
}: {
  user: User;
  /** The accounts of the page of accounts the account was loaded with, itself included. */
  pageAccounts: readonly User[];
  /** The element of the list layout around the content, e.g. a row of the table. */
  wrap: (content: ReactNode) => ReactNode;
}) {
  const t = useTranslations('invitations');
  const personName = usePersonName();
  const errorMessage = useErrorMessage();
  const isInvitable = user.state === 'invited' || user.state === 'active';
  const hasInvitations = hasPendingInvitations(user);
  const invitationsOptions = accountsInvitationsQueryOptions(browserApiClient, pageAccounts);
  const invitations = useQuery({
    ...invitationsOptions,
    enabled: hasInvitations,
    select: (items) => items.filter((invitation) => invitation.user.id === user.id),
  });
  const items = invitations.data ?? [];
  const invitationsRead = useQueryRetry(invitations, invitationsOptions.queryKey);

  const targetOf = ({ target }: Invitation) =>
    target.type === 'project'
      ? t('targets.project', { name: target.project.name, role: t(`roles.${target.role}`) })
      : target.type === 'organization'
        ? t('targets.organization', { name: target.organization.name })
        : t('targets.administrator');

  // One read for the page of accounts (#357): its first account with invitations shows the error
  // and **Try again**, the others say only that theirs are missing, so one failure is announced
  // once. A refusal says when to try again, `h3` under the `h2` of the page like the errors of the
  // list; **Try again** reads the invitations of the page again, so it offers no **Reload page**,
  // which would drop the accounts loaded with **Show more** (§18.5). Invitations that are read take
  // the button away: their list, named by the account, takes the focus – or the line that says it
  // has no working link, or, when the account shows nothing more, its own title in the list.
  const shown = useRef<HTMLDivElement>(null);
  const isFirstOfPage = pageAccounts.find(hasPendingInvitations)?.id === user.id;
  const readError =
    hasInvitations &&
    invitationsRead.error !== null &&
    (isFirstOfPage ? (
      <QueryErrorRetry
        // Invitations still shown: their read again failed, a line above them (ADR 0020).
        isStale={invitations.data !== undefined}
        error={invitationsRead.error}
        isFetching={invitations.isFetching}
        isPaused={invitations.isPaused}
        onRetry={invitationsRead.retry}
        successFocus={() =>
          shown.current?.querySelector<HTMLElement>('ul, p') ??
          shownItems(document.body).find(
            (item) => item.getAttribute(LOAD_MORE_ITEM_ATTRIBUTE) === user.id,
          )
        }
        message={errorMessage(invitationsRead.error)}
        headingLevel={3}
      />
    ) : (
      // Not below invitations that are still shown: they are there, only not read again.
      invitations.data === undefined && (
        <Text className="text-muted-foreground">{t('pending.loadFailed')}</Text>
      )
    ));

  if (!isInvitable) {
    return null;
  }
  // Only a failure of the first read replaces the invitations; a failed read again (on focus, after
  // the cache time) keeps those shown, and says above them that they may be out of date.
  // The query is shared with the page, so an account without invitations sees its failure too.
  if (hasInvitations && invitations.data === undefined && invitationsRead.error !== null) {
    return wrap(readError);
  }
  if (hasInvitations && invitations.data === undefined) {
    return null;
  }
  if (items.length > 0) {
    const list = (
      <div ref={shown} className="contents">
        <PendingInvitationList
          aria-label={t('pending.listOf', { name: user.email ?? personName(user) })}
          invitations={items}
          titleOf={targetOf}
          nameOf={(invitation) => `${invitation.user.email ?? ''}, ${targetOf(invitation)}`}
        />
      </div>
    );
    return wrap(
      !readError ? (
        list
      ) : (
        <div className="flex flex-col gap-2">
          {readError}
          {list}
        </div>
      ),
    );
  }
  if (user.state !== 'invited' || user.email === null) {
    return null;
  }
  return wrap(
    <div ref={shown} className="flex flex-col gap-2 md:flex-row md:items-center">
      <Text className="text-muted-foreground md:flex-1">{t('invite.noLink')}</Text>
      <LazyInviteDialog email={user.email} kind={user.kind} />
    </div>,
  );
}

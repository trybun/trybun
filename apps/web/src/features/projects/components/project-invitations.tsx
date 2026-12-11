'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { Invitation } from '@trybun/contracts/invitations';
import { Section } from '@trybun/ui/components/section';
import { useTranslations } from 'next-intl';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { QueryErrorAlert } from '../../app-shell/components/query-error-alert.js';
import { PendingInvitationList } from '../../invitations/components/pending-invitation-list.js';
import { projectInvitationsQueryOptions } from '../../invitations/queries.js';
import { usePersonName } from '../../users/components/person-name.js';

/**
 * The pending invitations of a project in its Members tab (§7.4): address, role, inviting person
 * and expiry, with **Copy new link** and **Revoke** where allowed. Without pending invitations the
 * section is not shown; a failed read with nothing loaded shows its error under the heading (#437).
 */
export function ProjectInvitations({ projectId }: { projectId: string }) {
  const t = useTranslations('invitations');
  const personName = usePersonName();
  const errorMessage = useErrorMessage();
  const invitations = useInfiniteQuery(projectInvitationsQueryOptions(browserApiClient, projectId));

  const items = invitations.data?.pages.flatMap((page) => page.items) ?? [];
  // A failure replaces the list only when there is nothing to keep – the first read, or a refetch of
  // a project without pending invitations; a failed **Show more** keeps the invitations loaded
  // (#434). The heading stays, so the alert is not taken for one of the member list around it.
  const hasFailedWithNothingLoaded = invitations.isError && items.length === 0;
  if (items.length === 0 && !hasFailedWithNothingLoaded) {
    return null;
  }
  return (
    <Section headingId="project-invitations-title" title={t('pending.title')} headingLevel={3}>
      {hasFailedWithNothingLoaded ? (
        <QueryErrorAlert
          error={invitations.error}
          message={errorMessage(invitations.error)}
          headingLevel={4}
        />
      ) : (
        <PendingInvitationList
          invitations={items}
          titleOf={(invitation) => invitation.user.email ?? personName(invitation.user)}
          detailOf={({ target }: Invitation) =>
            target.type === 'project' ? t(`roles.${target.role}`) : undefined
          }
          paging={{
            hasNextPage: invitations.hasNextPage,
            isFetching: invitations.isFetching,
            isFetchingNextPage: invitations.isFetchingNextPage,
            isPaused: invitations.isPaused,
            error: invitations.error,
            // Under the `h3` of the section.
            headingLevel: 4,
            onLoadMore: () => invitations.fetchNextPage(),
          }}
        />
      )}
    </Section>
  );
}

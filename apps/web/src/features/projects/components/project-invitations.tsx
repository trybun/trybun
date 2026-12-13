'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { Invitation } from '@trybun/contracts/invitations';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Section } from '@trybun/ui/components/section';
import { useTranslations } from 'next-intl';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { useEffect, useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { useSectionShown } from '../../app-shell/use-section-shown.js';
import { PendingInvitationList } from '../../invitations/components/pending-invitation-list.js';
import { projectInvitationsQueryOptions } from '../../invitations/queries.js';
import { usePersonName } from '../../users/components/person-name.js';

/**
 * The pending invitations of a project in its Members tab (§7.4): address, role, inviting person
 * and expiry, with **Copy new link** and **Revoke** where allowed. The server prefetches them, so
 * without pending invitations the section is not shown; when the browser reads them – the prefetch
 * failed – the section shows its loading status, its error with **Try again** or, once shown, its
 * empty text (`useSectionShown`, #719 step 3b). The heading stays over an error, so the alert is
 * not taken for one of the member list around it (#437).
 */
const HEADING_ID = 'project-invitations-title';

export function ProjectInvitations({ projectId }: { projectId: string }) {
  const t = useTranslations('invitations');
  const personName = usePersonName();
  const errorMessage = useErrorMessage();
  const options = projectInvitationsQueryOptions(browserApiClient, projectId);
  const invitations = useInfiniteQuery(options);
  const list = useRef<HTMLUListElement>(null);
  const itemCount = invitations.data?.pages.reduce((count, page) => count + page.items.length, 0);
  // The last invitation revoked – or refused as no longer pending – takes its row away with the
  // confirmation and its focus: the heading of the section, which stays with its empty text,
  // takes the focus then.
  const hadItems = useRef(false);
  useEffect(() => {
    const hasItems = (itemCount ?? 0) > 0;
    if (hadItems.current && !hasItems && invitations.data !== undefined) {
      const heading = document.getElementById(HEADING_ID);
      if (
        heading !== null &&
        (document.activeElement === null || document.activeElement === document.body)
      ) {
        moveFocusTo(heading);
      }
    }
    hadItems.current = hasItems;
  }, [itemCount, invitations.data]);
  if (!useSectionShown(invitations, itemCount ?? 0)) {
    return null;
  }
  return (
    <Section headingId={HEADING_ID} title={t('pending.title')} headingLevel={3}>
      <InfiniteListState
        query={invitations}
        queryKey={options.queryKey}
        loadingText={t('pending.loading')}
        errorMessage={errorMessage}
        // Under the `h3` of the section.
        headingLevel={4}
        empty={<EmptyText>{t('pending.empty')}</EmptyText>}
        list={list}
      >
        {(items) => (
          <PendingInvitationList
            listRef={list}
            invitations={items}
            titleOf={(invitation) => invitation.user.email ?? personName(invitation.user)}
            detailOf={({ target }: Invitation) =>
              target.type === 'project' ? t(`roles.${target.role}`) : undefined
            }
          />
        )}
      </InfiniteListState>
    </Section>
  );
}

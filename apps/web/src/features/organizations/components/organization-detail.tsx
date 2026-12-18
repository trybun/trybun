'use client';

import { useQuery } from '@tanstack/react-query';
import { ArchivedBanner } from '@trybun/ui/components/archived-banner';
import { Heading } from '@trybun/ui/components/heading';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useNotFoundOnServer } from '../../app-shell/use-not-found-on-server.js';
import { organizationQueryOptions } from '../queries.js';
import { ORGANIZATIONS_HREF } from '../search-params.js';
import { OrganizationDangerZone } from './organization-danger-zone.js';
import { OrganizationDomains } from './organization-domains.js';
import { OrganizationGeneralForm } from './organization-general-form.js';
import { OrganizationMembers } from './organization-members.js';
import { OrganizationProjects } from './organization-projects.js';
import { useUnarchiveOrganization } from '../mutations.js';
import { UnarchiveAction } from '../../app-shell/components/unarchive-action.js';
import { BackLink } from '../../app-shell/components/back-link.js';

/**
 * An organization in the Administrator panel (§7.3): its name, e-mail domains, projects and
 * members on one page, and the Danger zone; every action is shown by `allowedActions` (§18.5).
 * An archived organization shows a banner with Unarchive, and its sections read-only.
 */
export function OrganizationDetail({ organizationId }: { organizationId: string }) {
  const t = useTranslations('organizations');
  const unarchive = useUnarchiveOrganization();
  // The banner and its Unarchive leave once it is done: the focus goes to the page's heading
  // (#775); Archive confirmed gives it to Unarchive, its counterpart (§18 situation map, C).
  const heading = useRef<HTMLHeadingElement>(null);
  const focusUnarchive = useFocusWhenShown<HTMLButtonElement>();
  const unarchiveButton = useRef<HTMLButtonElement | null>(null);
  const setUnarchiveButton = (button: HTMLButtonElement | null) => {
    unarchiveButton.current = button;
    focusUnarchive.target(button);
  };
  const { data: organization, error } = useQuery(
    organizationQueryOptions(browserApiClient, organizationId),
  );
  // The organization was deleted, e.g. by another Administrator.
  const isGone = useNotFoundOnServer(error);
  if (isGone || organization === undefined) {
    return null;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <BackLink href={ORGANIZATIONS_HREF}>{t('detail.back')}</BackLink>
        <Heading ref={heading} level={2} className="break-words">
          {organization.name}
        </Heading>
      </div>
      {organization.state === 'archived' && (
        <ArchivedBanner
          title={t('detail.archivedBanner')}
          description={t('detail.archivedDescription')}
          action={
            organization.allowedActions.includes('unarchive') && (
              <UnarchiveAction
                ref={setUnarchiveButton}
                label={t('danger.unarchive')}
                pendingMessage={t('danger.unarchiving')}
                unarchivedMessage={t('danger.unarchived')}
                isPending={unarchive.isPending}
                unarchive={() => unarchive.mutateAsync(organization)}
                heading={() => heading.current}
              />
            )
          }
        />
      )}
      <OrganizationGeneralForm key={organization.id} organization={organization} />
      <OrganizationDomains organization={organization} />
      <OrganizationProjects organization={organization} />
      <OrganizationMembers organization={organization} />
      <OrganizationDangerZone
        organization={organization}
        unarchiveButton={() => unarchiveButton.current}
        onArchived={focusUnarchive.request}
      />
    </div>
  );
}

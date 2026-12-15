'use client';

import { useQuery } from '@tanstack/react-query';
import { Alert, AlertDescription, AlertTitle } from '@trybun/ui/components/alert';
import { Button } from '@trybun/ui/components/button';
import { Heading } from '@trybun/ui/components/heading';
import { isFocusLost } from '@trybun/ui/lib/keep-focus-in-list';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { ArchiveIcon } from 'lucide-react';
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
import { useUnarchive } from './use-unarchive.js';
import { BackLink } from '../../app-shell/components/back-link.js';

/**
 * An organization in the Administrator panel (§7.3): its name, e-mail domains, projects and
 * members on one page, and the Danger zone; every action is shown by `allowedActions` (§18.5).
 * An archived organization shows a banner with Unarchive, and its sections read-only.
 */
export function OrganizationDetail({ organizationId }: { organizationId: string }) {
  const t = useTranslations('organizations');
  const { unarchive, isPending: isUnarchiving } = useUnarchive();
  // The banner and its Unarchive leave once it is done: the focus, if still on Unarchive or already
  // fallen, goes to the page's heading instead of to <body> (#775).
  const heading = useRef<HTMLHeadingElement>(null);
  const unarchiveButton = useRef<HTMLButtonElement>(null);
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
        <Alert variant="warning">
          <ArchiveIcon aria-hidden />
          <AlertTitle>{t('detail.archivedBanner')}</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            {t('detail.archivedDescription')}
            {organization.allowedActions.includes('unarchive') && (
              // Opaque, so its label keeps its contrast on the warning colour in both themes.
              <Button
                ref={unarchiveButton}
                variant="secondary"
                className="w-full md:w-fit"
                pending={isUnarchiving}
                pendingMessage={t('danger.unarchiving')}
                onClick={() =>
                  unarchive(organization, () => {
                    const isOnUnarchive = document.activeElement === unarchiveButton.current;
                    if (heading.current !== null && (isOnUnarchive || isFocusLost())) {
                      moveFocusTo(heading.current);
                    }
                  })
                }
              >
                {t('danger.unarchive')}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      <OrganizationGeneralForm key={organization.version} organization={organization} />
      <OrganizationDomains organization={organization} />
      <OrganizationProjects organization={organization} />
      <OrganizationMembers organization={organization} />
      <OrganizationDangerZone organization={organization} />
    </div>
  );
}

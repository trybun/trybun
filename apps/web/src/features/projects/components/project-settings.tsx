'use client';

import { useQuery } from '@tanstack/react-query';
import { ArchivedBanner } from '@trybun/ui/components/archived-banner';
import { PageHeader } from '@trybun/ui/components/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@trybun/ui/components/tabs';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { useRouter } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useNotFoundOnServer } from '../../app-shell/use-not-found-on-server.js';
import { UnarchiveAction } from '../../app-shell/components/unarchive-action.js';
import { useUnarchiveProject } from '../mutations.js';
import { projectQueryOptions } from '../queries.js';
import {
  type ProjectSettingsTab,
  projectSettingsHref,
  projectSettingsTabSchema,
} from '../search-params.js';
import { ProjectDangerZone } from './project-danger-zone.js';
import { ProjectGeneralForm } from './project-general-form.js';
import { ProjectKeyBadge } from './project-key-badge.js';
import { ProjectMembers } from './project-members.js';
import { ProjectOrganizations } from './project-organizations.js';
import { BackLink } from '../../app-shell/components/back-link.js';

/** The page's heading, which takes the focus when the banner leaves with Unarchive. */
const HEADING_ID = 'project-settings-title';

/**
 * The project settings (§3.1, §7.3, §7.4): the General, Members and Danger zone tabs, shown by
 * the project's `allowedActions` (§18.5); the tab is URL state. An archived project shows a
 * banner and offers only reading and unarchiving. The Administrator also sees the organizations
 * with access on the General tab.
 */
export function ProjectSettings({
  projectId,
  tab,
  canSeeOrganizations = false,
}: {
  projectId: string;
  tab: ProjectSettingsTab;
  /** Whether the person administers organizations (`create_organization`, §7.5). */
  canSeeOrganizations?: boolean;
}) {
  const t = useTranslations('projects');
  const router = useRouter();
  const { data: project, error } = useQuery(projectQueryOptions(browserApiClient, projectId));
  const unarchive = useUnarchiveProject();
  // Archive confirmed gives the focus to Unarchive in the banner, its counterpart; the banner
  // leaves with Unarchive, and the focus goes to the page's heading (§18 situation map, C).
  const focusUnarchive = useFocusWhenShown<HTMLButtonElement>();
  const unarchiveButton = useRef<HTMLButtonElement | null>(null);
  const setUnarchiveButton = (button: HTMLButtonElement | null) => {
    unarchiveButton.current = button;
    focusUnarchive.target(button);
  };
  // The project became invisible, e.g. a Project manager removed themselves from it.
  const isGone = useNotFoundOnServer(error);
  // The settings belong to the team's shape of a project; end users receive their own (Q7).
  if (isGone || project === undefined || !('version' in project)) {
    return null;
  }
  const can = (action: (typeof project.allowedActions)[number]) =>
    project.allowedActions.includes(action);
  const tabs = projectSettingsTabSchema.options.filter(
    (value) =>
      value === 'general' ||
      (value === 'members' && can('read_members')) ||
      (value === 'danger' && (can('archive') || can('unarchive') || can('delete'))),
  );
  const current = tabs.includes(tab) ? tab : 'general';

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <BackLink href="/projects">{t('settings.back')}</BackLink>
        <PageHeader
          headingId={HEADING_ID}
          title={project.name}
          badge={<ProjectKeyBadge projectKey={project.key} />}
          description={t('settings.title')}
        />
      </div>
      {project.state === 'archived' && (
        <ArchivedBanner
          title={t('settings.archivedTitle')}
          description={t('settings.archivedDescription')}
          action={
            can('unarchive') && (
              <UnarchiveAction
                ref={setUnarchiveButton}
                label={t('danger.unarchive')}
                pendingMessage={t('danger.unarchiving')}
                unarchivedMessage={t('danger.unarchived')}
                isPending={unarchive.isPending}
                unarchive={() => unarchive.mutateAsync(project)}
                heading={() => document.getElementById(HEADING_ID)}
              />
            )
          }
        />
      )}
      <Tabs
        value={current}
        onValueChange={(value) =>
          router.replace(projectSettingsHref(project.id, projectSettingsTabSchema.parse(value)), {
            scroll: false,
          })
        }
      >
        <TabsList aria-label={t('settings.tabs.label')}>
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`settings.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="general" className="flex flex-col gap-8 pt-4">
          <ProjectGeneralForm key={project.id} project={project} />
          {canSeeOrganizations && <ProjectOrganizations projectId={project.id} />}
        </TabsContent>
        {tabs.includes('members') && (
          <TabsContent value="members" className="pt-4">
            <ProjectMembers project={project} />
          </TabsContent>
        )}
        {tabs.includes('danger') && (
          <TabsContent value="danger" className="pt-4">
            <ProjectDangerZone
              project={project}
              unarchiveButton={() => unarchiveButton.current}
              onArchived={focusUnarchive.request}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

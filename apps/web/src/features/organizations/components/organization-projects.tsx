'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { ORGANIZATION_MAX_PROJECTS, type Organization } from '@trybun/contracts/organizations';
import { Badge } from '@trybun/ui/components/badge';
import { Button } from '@trybun/ui/components/button';
import { EmptyText } from '@trybun/ui/components/empty-text';
import { Field, FieldLabel } from '@trybun/ui/components/field';
import { Identifier } from '@trybun/ui/components/identifier';
import { Section } from '@trybun/ui/components/section';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import { toast } from '@trybun/ui/components/toast';
import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LoadingStatus } from '../../app-shell/components/loading-status.js';
import { QueryLoadMore } from '../../app-shell/components/query-load-more.js';
import { ProjectKeyBadge } from '../../projects/components/project-key-badge.js';
import { projectsQueryOptions } from '../../projects/queries.js';
import { useUpdateOrganization } from '../mutations.js';
import { ListRow, RowContent, RowList, RowTitle } from '../../app-shell/components/list-row.js';

/**
 * The projects an organization may access (§7.3): each with Remove, and a picker of the active
 * projects not yet added, both with `manage_projects`. The whole set is sent. While the browser
 * reads the active projects, a status says so in place of the picker; a failed first read shows only
 * its error, never the picker without projects (§18.5, #428).
 */
export function OrganizationProjects({ organization }: { organization: Organization }) {
  const t = useTranslations('organizations.projects');
  const errorMessage = useErrorMessage();
  // One mutation per action, so that the pending state of Add is that of an addition only.
  const addProject = useUpdateOrganization();
  const removeProject = useUpdateOrganization();
  // Both send the whole set with the version: one change at a time.
  const isChanging = addProject.isPending || removeProject.isPending;
  // The project whose Remove was pressed: the set that is sent does not name it.
  const [removing, setRemoving] = useState<string | null>(null);
  const canManage = organization.allowedActions.includes('manage_projects');
  const activeProjects = useInfiniteQuery({
    ...projectsQueryOptions(browserApiClient, 'active'),
    enabled: canManage,
  });
  const [projectId, setProjectId] = useState<string | null>(null);
  const showError = (error: unknown) => toast.add({ title: errorMessage(error), type: 'error' });

  const projectIds = organization.projects.map((project) => project.id);
  const activeItems = activeProjects.data?.pages.flatMap((page) => page.items) ?? [];
  const candidates = activeItems.filter((project) => !projectIds.includes(project.id));
  // The picker, or the text that stands in for it: what the last page leaves the focus on.
  const picker = useRef<HTMLElement>(null);
  const setPicker = (element: HTMLElement | null) => {
    picker.current = element;
  };
  const chosen = candidates.find((project) => project.id === projectId);

  const change = (
    mutation: typeof addProject,
    ids: string[],
    message: string,
    onSuccess?: () => void,
  ) =>
    mutation.mutate(
      { organization, input: { projectIds: ids } },
      {
        onSuccess: () => {
          toast.add({ title: message, type: 'success' });
          onSuccess?.();
        },
        onError: showError,
        onSettled: () => setRemoving(null),
      },
    );

  return (
    <Section
      headingLevel={3}
      headingId="organization-projects-title"
      title={t('title')}
      description={t('description')}
      data-tour="organization-detail-projects"
    >
      {organization.projects.length === 0 ? (
        <EmptyText>{t('empty')}</EmptyText>
      ) : (
        <RowList>
          {organization.projects.map((project) => (
            <ListRow key={project.id} compact>
              <RowContent className="flex-row items-center gap-2">
                <RowTitle>{project.name}</RowTitle>
                <ProjectKeyBadge projectKey={project.key} />
                {project.state === 'archived' && <Badge variant="outline">{t('archived')}</Badge>}
              </RowContent>
              {/* The access to an archived project can be neither granted nor removed (§7.3). */}
              {canManage && project.state === 'active' && (
                <Button
                  variant="outline"
                  aria-label={t('removeOf', { name: project.name })}
                  disabled={isChanging}
                  // Pending only in the row of the project that is removed.
                  pending={removeProject.isPending && removing === project.id}
                  pendingMessage={t('removing')}
                  onClick={() => {
                    setRemoving(project.id);
                    change(
                      removeProject,
                      projectIds.filter((id) => id !== project.id),
                      t('removed', { name: project.name }),
                    );
                  }}
                >
                  {t('remove')}
                </Button>
              )}
            </ListRow>
          ))}
        </RowList>
      )}
      {canManage && projectIds.length < ORGANIZATION_MAX_PROJECTS && (
        <div className="flex flex-col gap-3">
          {activeProjects.isPending ? (
            // Never the picker without projects, which looks like "no projects to add" (#428).
            <LoadingStatus fetchStatus={activeProjects.fetchStatus}>{t('loading')}</LoadingStatus>
          ) : activeProjects.isLoadingError ? null : activeProjects.isSuccess &&
            candidates.length === 0 &&
            !activeProjects.hasNextPage ? (
            <EmptyText ref={setPicker}>{t('noCandidates')}</EmptyText>
          ) : (
            <div className="flex flex-col gap-3 md:flex-row md:items-end">
              <Field className="md:flex-1">
                <FieldLabel>{t('project')}</FieldLabel>
                <Select
                  items={candidates.map((project) => ({
                    value: project.id,
                    label: `${project.name} (${project.key})`,
                  }))}
                  value={chosen === undefined ? null : chosen.id}
                  onValueChange={(value) => setProjectId(value)}
                >
                  <SelectTrigger ref={setPicker} className="w-full">
                    <SelectValue placeholder={t('choose')} />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name} (<Identifier>{project.key}</Identifier>)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Button
                className="w-full md:w-fit"
                disabled={chosen === undefined || removeProject.isPending}
                pending={addProject.isPending}
                pendingMessage={t('adding')}
                onClick={() => {
                  if (chosen !== undefined) {
                    change(
                      addProject,
                      [...projectIds, chosen.id],
                      t('added', { name: chosen.name }),
                      () => setProjectId(null),
                    );
                  }
                }}
              >
                <PlusIcon aria-hidden />
                {t('add')}
              </Button>
            </div>
          )}
          {/* No `list`: the pages fill the options of the picker above, which is closed. The focus
              stays on the button and the status says how many projects the picker gained; the
              last page leaves the focus on the picker. */}
          <QueryLoadMore
            error={activeProjects.isError ? activeProjects.error : null}
            errorMessage={errorMessage(activeProjects.error)}
            headingLevel={4}
            offersReload={activeProjects.isLoadingError}
            isFetching={activeProjects.isFetching}
            isFetchingNextPage={activeProjects.isFetchingNextPage}
            isPaused={activeProjects.isPaused}
            hasNextPage={activeProjects.hasNextPage}
            onLoadMore={() => activeProjects.fetchNextPage()}
            itemCount={candidates.length}
            fallbackFocus={picker}
            label={t('loadMore')}
          />
        </div>
      )}
    </Section>
  );
}

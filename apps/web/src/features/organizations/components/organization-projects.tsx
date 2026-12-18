'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { ORGANIZATION_MAX_PROJECTS, type Organization } from '@trybun/contracts/organizations';
import { Badge } from '@trybun/ui/components/badge';
import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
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
import { announceChange } from '@trybun/ui/components/toast';
import { useFocusWhenShown } from '@trybun/ui/hooks/use-focus-when-shown';
import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { ProjectKeyBadge } from '../../projects/components/project-key-badge.js';
import { projectsQueryOptions } from '../../projects/queries.js';
import { useUpdateOrganization } from '../mutations.js';
import { ListRow, RowContent, RowList, RowTitle } from '../../app-shell/components/list-row.js';

/**
 * The projects an organization may access (§7.3): each with Remove, and a picker of the active
 * projects not yet added, both with `manage_projects`. The whole set is sent. The states of the
 * read of the active projects are those of `InfiniteListState` (§18.2): a status in place of the
 * picker while it loads, a failed first read with **Try again**, never the picker without projects
 * (#428). A failed addition shows under Add (ADR 0030); after an addition the focus goes back to the
 * picker for the next one, or to the text that stands in for it – also at the limit.
 */
export function OrganizationProjects({ organization }: { organization: Organization }) {
  const t = useTranslations('organizations.projects');
  const errorMessage = useErrorMessage();
  // One mutation per action, so that the pending state of Add is that of an addition only.
  const addProject = useUpdateOrganization();
  const removeProject = useUpdateOrganization();
  // The project whose access is being removed, asked first (B2): the organization's members lose
  // access to its tickets, which adding it again does not give back to what they watched.
  const [removing, setRemoving] = useState<Organization['projects'][number] | null>(null);
  const canManage = organization.allowedActions.includes('manage_projects');
  const activeProjectsOptions = projectsQueryOptions(browserApiClient, 'active');
  const activeProjects = useInfiniteQuery({ ...activeProjectsOptions, enabled: canManage });
  const [projectId, setProjectId] = useState<string | null>(null);
  const addError = useControlError();
  // After an addition the focus goes where the person continues: the picker, or the text that
  // stands in for it once every project is added or the limit is reached (open question 3 and the
  // focus edge cases of an inline add of the situation map).
  const focusAfterAdd = useFocusWhenShown();

  const projectIds = organization.projects.map((project) => project.id);
  const activeItems = activeProjects.data?.pages.flatMap((page) => page.items) ?? [];
  const candidates = activeItems.filter((project) => !projectIds.includes(project.id));
  // The picker, or the text that stands in for it: what the last page leaves the focus on.
  const picker = useRef<HTMLElement>(null);
  const setPicker = (element: HTMLElement | null) => {
    picker.current = element;
    focusAfterAdd.target(element);
  };
  const isAtLimit = projectIds.length >= ORGANIZATION_MAX_PROJECTS;
  const chosen = candidates.find((project) => project.id === projectId);

  const change = (
    mutation: typeof addProject,
    ids: string[],
    message: string,
    { onSuccess, onError }: { onSuccess?: () => void; onError: (error: unknown) => void },
  ) =>
    mutation.mutate(
      { organization, input: { projectIds: ids } },
      {
        onSuccess: () => {
          announceChange(message);
          onSuccess?.();
        },
        onError,
      },
    );
  // The row leaves, so the removal is said and `RowList` keeps the focus (§18 situation map).
  const remove = async (project: Organization['projects'][number]) => {
    await removeProject.mutateAsync({
      organization,
      input: { projectIds: projectIds.filter((id) => id !== project.id) },
    });
    announceChange(t('removed', { name: project.name }));
  };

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
                  // Takes no press while an addition runs, but keeps the focus (§18 situation
                  // map, A; question 7).
                  disabled={addProject.isPending}
                  focusableWhenDisabled
                  onClick={() => setRemoving(project)}
                >
                  {t('remove')}
                </Button>
              )}
            </ListRow>
          ))}
        </RowList>
      )}
      {canManage && isAtLimit && (
        <EmptyText ref={setPicker}>
          {t('limitReached', { max: ORGANIZATION_MAX_PROJECTS })}
        </EmptyText>
      )}
      {canManage && !isAtLimit && (
        <div className="flex flex-col gap-3">
          {/* No `list`: the pages fill the options of the picker, which is closed. The focus stays
              on **Show more** and the status says how many projects the picker gained; the last
              page – or a first read that succeeds after **Try again** – leaves the focus on the
              picker, or the text that stands in for it. */}
          <InfiniteListState
            query={activeProjects}
            queryKey={activeProjectsOptions.queryKey}
            loadingText={t('loading')}
            errorMessage={errorMessage}
            headingLevel={4}
            loadMoreLabel={t('loadMore')}
            itemCount={candidates.length}
            fallbackFocus={picker}
          >
            {() =>
              candidates.length === 0 && !activeProjects.hasNextPage ? (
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
                  <div className="flex flex-col gap-1">
                    <Button
                      className="w-full md:w-fit"
                      aria-describedby={addError.describedBy}
                      // Without a chosen project Add is `disabled` (round 2 of the situation map,
                      // E); while a removal runs it takes no press but keeps the focus (A).
                      disabled={chosen === undefined || removeProject.isPending}
                      focusableWhenDisabled={chosen !== undefined}
                      pending={addProject.isPending}
                      pendingMessage={t('adding')}
                      onClick={() => {
                        if (chosen !== undefined) {
                          addError.clear();
                          change(
                            addProject,
                            [...projectIds, chosen.id],
                            t('added', { name: chosen.name }),
                            {
                              onSuccess: () => {
                                setProjectId(null);
                                focusAfterAdd.request();
                              },
                              onError: (error) => addError.show(errorMessage(error)),
                            },
                          );
                        }
                      }}
                    >
                      <PlusIcon aria-hidden />
                      {t('add')}
                    </Button>
                    <ControlError {...addError.props} />
                  </div>
                </div>
              )
            }
          </InfiniteListState>
        </div>
      )}
      {removing !== null && (
        <LazyConfirmDialog
          title={t('removeTitle', { name: removing.name })}
          description={t('removeDescription')}
          confirmLabel={t('removeConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          pendingMessage={t('removing')}
          onConfirm={() => remove(removing)}
          onClose={() => setRemoving(null)}
        />
      )}
    </Section>
  );
}

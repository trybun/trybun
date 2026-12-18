'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  type Project,
  type ProjectMember,
  type ProjectRole,
  projectRoleSchema,
} from '@trybun/contracts/projects';
import { Button } from '@trybun/ui/components/button';
import { Empty } from '@trybun/ui/components/empty';
import { Section } from '@trybun/ui/components/section';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import { announceChange, toast } from '@trybun/ui/components/toast';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import { UsersIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useRef } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { useChangeProjectMemberRole, useRemoveProjectMember } from '../mutations.js';
import { projectMembersQueryOptions, projectRoleCountQueryOptions } from '../queries.js';
import { LazyAddMemberDialog } from './lazy-add-member-dialog.js';
import { ProjectInvitations } from './project-invitations.js';
import {
  ListRow,
  RowActions,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';
import { usePersonName } from '../../users/components/person-name.js';

/** A change of a member that needs a confirmation first. */
type PendingChange = { kind: 'remove' | 'demote'; member: ProjectMember };

/**
 * The Members tab (§7.4): every member with display name, GitHub login and role; with
 * `manage_members` also Add member, the pending invitations, a role selector and Remove per row.
 * End users with personal access (`end_user`) keep their role: a team role is never offered to
 * them. Removing or demoting the last Project manager is confirmed with the warning of §7.4. While
 * the browser reads the members, a status says so in their place (§18.5, #428).
 */
export function ProjectMembers({ project }: { project: Project }) {
  const t = useTranslations('projects');
  const personName = usePersonName();
  const list = useRef<HTMLUListElement>(null);
  const errorMessage = useErrorMessage();
  const canManage = project.allowedActions.includes('manage_members');
  const membersOptions = projectMembersQueryOptions(browserApiClient, project.id);
  const members = useInfiniteQuery(membersOptions);
  const managerCount = useQuery({
    ...projectRoleCountQueryOptions(browserApiClient, project.id, 'project_manager'),
    enabled: canManage,
  });
  const changeRole = useChangeProjectMemberRole(project.id);
  const removeMember = useRemoveProjectMember(project.id);
  const [pending, setPending] = useState<PendingChange | null>(null);

  const nameOf = (member: ProjectMember) => personName(member.user);
  const isLastManager = (member: ProjectMember) =>
    member.role === 'project_manager' && (managerCount.data ?? 0) <= 1;
  const showError = (error: unknown) => toast.add({ title: errorMessage(error), type: 'error' });

  const applyRole = (member: ProjectMember, role: ProjectRole) =>
    changeRole.mutate({ userId: member.user.id, role }, { onError: showError });

  const requestRole = (member: ProjectMember, role: ProjectRole) => {
    // One change at a time: the select shows the requested role until the refetch.
    if (role === member.role || changeRole.isPending) {
      return;
    }
    if (role === 'developer' && isLastManager(member)) {
      setPending({ kind: 'demote', member });
      return;
    }
    applyRole(member, role);
  };

  // A refusal stays in the confirmation (§18 situation map, C10).
  const confirm = async (change: PendingChange) => {
    if (change.kind === 'demote') {
      await changeRole.mutateAsync({ userId: change.member.user.id, role: 'developer' });
      return;
    }
    await removeMember.mutateAsync(change.member.user.id);
    announceChange(t('members.removed', { name: nameOf(change.member) }));
  };

  return (
    <Section
      headingId="project-members-title"
      title={t('members.title')}
      actions={canManage && <LazyAddMemberDialog projectId={project.id} />}
    >
      {/* Only a failure of the first read stands in for the rows, with **Try again**; the heading
          and **Add member** stay. A failed **Show more** keeps the rows (#434). */}
      <InfiniteListState
        query={members}
        queryKey={membersOptions.queryKey}
        loadingText={t('members.loading')}
        errorMessage={errorMessage}
        headingLevel={3}
        empty={
          <Empty
            icon={UsersIcon}
            title={t('members.empty.title')}
            headingLevel={3}
            action={canManage && <LazyAddMemberDialog projectId={project.id} />}
          >
            {t('members.empty.description')}
          </Empty>
        }
        list={list}
      >
        {(items) => (
          <RowList ref={list}>
            {items.map((member) => (
              <ListRow key={member.user.id}>
                <RowContent>
                  <RowTitle {...loadMoreItem(member.user.id)}>{nameOf(member)}</RowTitle>
                  {/* The login is the title of an account without a name (#727). */}
                  {member.user.displayName !== null && member.user.githubLogin !== null && (
                    <RowDescription className="truncate">@{member.user.githubLogin}</RowDescription>
                  )}
                </RowContent>
                {canManage ? (
                  <RowActions>
                    {member.role === 'end_user' ? (
                      <span className="flex flex-1 items-center type-body text-muted-foreground md:w-48">
                        {t('roles.end_user')}
                      </span>
                    ) : (
                      <Select
                        items={projectRoleSchema.options.map((value) => ({
                          value,
                          label: t(`roles.${value}`),
                        }))}
                        value={
                          changeRole.isPending && changeRole.variables.userId === member.user.id
                            ? changeRole.variables.role
                            : member.role
                        }
                        onValueChange={(value) =>
                          requestRole(member, projectRoleSchema.parse(value))
                        }
                      >
                        <SelectTrigger
                          className="flex-1 md:w-48"
                          aria-label={t('members.roleOf', { name: nameOf(member) })}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {projectRoleSchema.options.map((value) => (
                            <SelectItem key={value} value={value}>
                              {t(`roles.${value}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Button
                      variant="outline"
                      aria-label={t('members.removeOf', { name: nameOf(member) })}
                      onClick={() => setPending({ kind: 'remove', member })}
                    >
                      {t('members.remove')}
                    </Button>
                  </RowActions>
                ) : (
                  <RowDescription>{t(`roles.${member.role}`)}</RowDescription>
                )}
              </ListRow>
            ))}
          </RowList>
        )}
      </InfiniteListState>
      {/* After the error and **Show more** of the members: before them, the member list's **Show
          more** and its refusal stood under the pending invitations, as if they were theirs (#433). */}
      {canManage && <ProjectInvitations projectId={project.id} />}
      {pending !== null && (
        <LazyConfirmDialog
          title={
            pending.kind === 'remove'
              ? t('members.removeTitle', { name: nameOf(pending.member) })
              : t('members.demoteTitle', { name: nameOf(pending.member) })
          }
          description={
            pending.kind === 'demote'
              ? t('members.lastManagerWarning')
              : // What the removal loses: their open tickets are unassigned (B2, §7.4).
                isLastManager(pending.member)
                ? `${t('members.removeDescription')} ${t('members.lastManagerWarning')}`
                : t('members.removeDescription')
          }
          confirmLabel={
            pending.kind === 'remove' ? t('members.removeConfirm') : t('members.demoteConfirm')
          }
          cancelLabel={t('members.cancel')}
          isDestructive={pending.kind === 'remove'}
          pendingMessage={
            pending.kind === 'remove' ? t('members.removing') : t('members.changingRole')
          }
          onConfirm={() => confirm(pending)}
          onClose={() => setPending(null)}
        />
      )}
    </Section>
  );
}

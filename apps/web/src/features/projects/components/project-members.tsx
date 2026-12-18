'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  type Project,
  type ProjectMember,
  type ProjectRole,
  projectRoleSchema,
} from '@trybun/contracts/projects';
import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { Empty } from '@trybun/ui/components/empty';
import { Section } from '@trybun/ui/components/section';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import { announceChange } from '@trybun/ui/components/toast';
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

/**
 * The Members tab (§7.4): every member with display name, GitHub login and role; with
 * `manage_members` also Add member, the pending invitations, a role selector and Remove per row.
 * End users with personal access (`end_user`) keep their role: a team role is never offered to
 * them. Removing or demoting the last Project manager is confirmed with the warning of §7.4. A role
 * saves on selection (`MemberRole`). While the browser reads the members, a status says so in
 * their place (§18.5, #428).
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
  const removeMember = useRemoveProjectMember(project.id);
  const [removal, setRemoval] = useState<ProjectMember | null>(null);

  const nameOf = (member: ProjectMember) => personName(member.user);
  const isLastManager = (member: ProjectMember) =>
    member.role === 'project_manager' && (managerCount.data ?? 0) <= 1;

  // A refusal stays in the confirmation (§18 situation map, C10).
  const confirmRemoval = async (member: ProjectMember) => {
    await removeMember.mutateAsync(member.user.id);
    announceChange(t('members.removed', { name: nameOf(member) }));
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
                      <MemberRole
                        projectId={project.id}
                        member={member}
                        name={nameOf(member)}
                        isLastManager={isLastManager(member)}
                      />
                    )}
                    <Button
                      variant="outline"
                      aria-label={t('members.removeOf', { name: nameOf(member) })}
                      onClick={() => setRemoval(member)}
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
      {removal !== null && (
        <LazyConfirmDialog
          title={t('members.removeTitle', { name: nameOf(removal) })}
          description={
            // What the removal loses: their open tickets are unassigned (B2, §7.4).
            isLastManager(removal)
              ? `${t('members.removeDescription')} ${t('members.lastManagerWarning')}`
              : t('members.removeDescription')
          }
          confirmLabel={t('members.removeConfirm')}
          cancelLabel={t('members.cancel')}
          isDestructive
          pendingMessage={t('members.removing')}
          onConfirm={() => confirmRemoval(removal)}
          onClose={() => setRemoval(null)}
        />
      )}
    </Section>
  );
}

/**
 * The role of a team member, saved on selection (§18 situation map, A1 and D): the select shows the
 * chosen role at once and keeps the focus, with no message or Undo – the select is its own way
 * back; a spinner shows after about 1 s, and a second choice waits for the first (the queue of
 * `useChangeProjectMemberRole`). A refusal shows the saved role again with its error under the
 * select. Demoting the last Project manager is the recorded exception of D: a confirmation in the
 * default style with the warning of §7.4, pending on its own, with its error inside, which gives
 * the focus back to the select.
 */
function MemberRole({
  projectId,
  member,
  name,
  isLastManager,
}: {
  projectId: string;
  member: ProjectMember;
  name: string;
  isLastManager: boolean;
}) {
  const t = useTranslations('projects');
  const errorMessage = useErrorMessage();
  const changeRole = useChangeProjectMemberRole(projectId, member.user.id);
  const error = useControlError();
  const trigger = useRef<HTMLButtonElement>(null);
  const [isDemoting, setIsDemoting] = useState(false);
  const shown = changeRole.isPending ? changeRole.variables.role : member.role;

  const apply = (role: ProjectRole) => {
    error.clear();
    changeRole.mutate({ role }, { onError: (refusal) => error.show(errorMessage(refusal)) });
  };
  const choose = (role: ProjectRole) => {
    if (role === shown) {
      return;
    }
    if (role === 'developer' && isLastManager) {
      error.clear();
      setIsDemoting(true);
      return;
    }
    apply(role);
  };

  return (
    <div className="flex flex-1 flex-col gap-1 md:w-48 md:flex-none">
      <Select
        items={projectRoleSchema.options.map((value) => ({
          value,
          label: t(`roles.${value}`),
        }))}
        value={shown}
        onValueChange={(value) => choose(projectRoleSchema.parse(value))}
      >
        <SelectTrigger
          ref={trigger}
          className="w-full"
          aria-label={t('members.roleOf', { name })}
          aria-describedby={error.describedBy}
          pending={changeRole.isPending}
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
      <ControlError {...error.props} />
      {isDemoting && (
        <LazyConfirmDialog
          title={t('members.demoteTitle', { name })}
          description={t('members.lastManagerWarning')}
          confirmLabel={t('members.demoteConfirm')}
          cancelLabel={t('members.cancel')}
          pendingMessage={t('members.changingRole')}
          finalFocus={trigger}
          // A refusal stays in the confirmation (§18 situation map, C10).
          onConfirm={() => changeRole.mutateAsync({ role: 'developer' })}
          onClose={() => setIsDemoting(false)}
        />
      )}
    </div>
  );
}

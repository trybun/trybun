'use client';

import type { Project } from '@trybun/contracts/projects';
import { Button } from '@trybun/ui/components/button';
import { DangerAction } from '@trybun/ui/components/danger-action';
import { Field, FieldLabel } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { Section } from '@trybun/ui/components/section';
import { toast, undoToast } from '@trybun/ui/components/toast';
import { useRouter } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { isFocusLost } from '@trybun/ui/lib/keep-focus-in-list';
import { useEffect, useRef, useState } from 'react';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { useArchiveProject, useDeleteProject, useUnarchiveProject } from '../mutations.js';

/**
 * The Danger zone of the project settings (§7.3), for the Administrator: archive – with Undo
 * instead of a confirmation (Rule 2) – unarchive, and delete, which cannot be undone and is
 * confirmed by typing the key, following GitHub's repository deletion. A project that has had a
 * ticket cannot be deleted (§3.1): the button is disabled with the reason, archiving is the way.
 */
export function ProjectDangerZone({ project }: { project: Project }) {
  const t = useTranslations('projects.danger');
  const tTabs = useTranslations('projects.settings.tabs');
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const archive = useArchiveProject();
  const unarchive = useUnarchiveProject();
  const deleteProject = useDeleteProject();
  const [isDeleting, setIsDeleting] = useState(false);
  const [typedKey, setTypedKey] = useState('');
  // Unarchive leaves once it is done and Archive takes its place: when the project shows as active
  // and the focus has fallen with Unarchive, Archive takes it (#775). A person who has moved on
  // keeps their place.
  const archiveButton = useRef<HTMLButtonElement>(null);
  const isUnarchiving = useRef(false);
  useEffect(() => {
    if (project.state === 'archived' || !isUnarchiving.current) {
      return;
    }
    isUnarchiving.current = false;
    if (isFocusLost()) {
      archiveButton.current?.focus();
    }
  }, [project.state]);
  const showError = (error: unknown) => toast.add({ title: errorMessage(error), type: 'error' });
  const can = (action: Project['allowedActions'][number]) =>
    project.allowedActions.includes(action);
  const isDeletable = can('delete') && !project.hasTickets;
  const deleteHint = project.hasTickets
    ? t('deleteHasTickets')
    : can('delete')
      ? t('deleteDescription')
      : t('deleteArchived');

  const archiveProject = () =>
    archive.mutate(project, {
      onSuccess: (archived) =>
        undoToast({
          title: t('archived'),
          onUndo: () => unarchive.mutate(archived, { onError: showError }),
        }),
      onError: showError,
    });

  return (
    <Section headingId="project-danger-title" title={tTabs('danger')}>
      {can('archive') && (
        <DangerAction headingLevel={3} title={t('archive')} description={t('archiveDescription')}>
          <Button
            ref={archiveButton}
            variant="outline"
            pending={archive.isPending}
            pendingMessage={t('archiving')}
            onClick={archiveProject}
          >
            {t('archive')}
          </Button>
        </DangerAction>
      )}
      {can('unarchive') && project.state === 'archived' && (
        <DangerAction
          headingLevel={3}
          title={t('unarchive')}
          description={t('unarchiveDescription')}
        >
          <Button
            variant="outline"
            pending={unarchive.isPending}
            pendingMessage={t('unarchiving')}
            onClick={() => {
              isUnarchiving.current = true;
              unarchive.mutate(project, {
                onSuccess: () => toast.add({ title: t('unarchived'), type: 'success' }),
                onError: (error) => {
                  isUnarchiving.current = false;
                  showError(error);
                },
              });
            }}
          >
            {t('unarchive')}
          </Button>
        </DangerAction>
      )}
      {(can('delete') || (project.state === 'archived' && can('unarchive'))) && (
        <DangerAction headingLevel={3} title={t('delete')} description={deleteHint}>
          <Button variant="destructive" disabled={!isDeletable} onClick={() => setIsDeleting(true)}>
            {t('delete')}
          </Button>
        </DangerAction>
      )}
      {isDeleting && (
        <LazyConfirmDialog
          title={t('deleteTitle', { name: project.name })}
          description={t('deleteDescription')}
          confirmLabel={t('deleteConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          // The page changes after the deletion: pending until it has (§18.5).
          isPending={deleteProject.isPending || deleteProject.isSuccess}
          pendingMessage={t('deleting')}
          isConfirmDisabled={typedKey !== project.key}
          onConfirm={() =>
            deleteProject.mutate(project, {
              onSuccess: () => {
                toast.add({ title: t('deleted'), type: 'success' });
                router.push('/projects');
              },
              onError: showError,
            })
          }
          onClose={() => {
            setIsDeleting(false);
            setTypedKey('');
            deleteProject.reset();
          }}
        >
          <Field>
            <FieldLabel>{t('deleteConfirmLabel', { key: project.key })}</FieldLabel>
            <Input
              value={typedKey}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="tabular-nums"
              onChange={(event) => setTypedKey(event.target.value)}
            />
          </Field>
        </LazyConfirmDialog>
      )}
    </Section>
  );
}

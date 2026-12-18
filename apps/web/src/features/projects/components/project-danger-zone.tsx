'use client';

import type { Project } from '@trybun/contracts/projects';
import { Button } from '@trybun/ui/components/button';
import { DangerAction } from '@trybun/ui/components/danger-action';
import { Field, FieldLabel } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { Section } from '@trybun/ui/components/section';
import { useRouter } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { type RefObject, useState } from 'react';
import { setArrival } from '../../app-shell/arrival.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { useArchiveProject, useDeleteProject } from '../mutations.js';

/**
 * The Danger zone of the project settings (§7.3), for the Administrator: the actions with
 * consequences for everyone using the project (§18.2, `DangerAction`). Archiving is confirmed,
 * naming what it loses – its pending invitations are revoked for good (B2) – and gives the focus
 * to Unarchive in the banner, where unarchiving is offered. Deleting cannot be
 * undone and is confirmed by typing the key, following GitHub's repository deletion (B4). A
 * project that has had a ticket cannot be deleted (§3.1): the button is disabled with the reason,
 * archiving is the way.
 */
export function ProjectDangerZone({
  project,
  unarchiveButton,
}: {
  project: Project;
  /**
   * Unarchive in the banner, which takes the focus after Archive is confirmed – its counterpart
   * (§18 situation map, C). The confirmation closes only after the archived record is read again
   * (the `onSuccess` of the mutation), so the banner is there by then.
   */
  unarchiveButton: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations('projects.danger');
  const tTabs = useTranslations('projects.settings.tabs');
  const router = useRouter();
  const archive = useArchiveProject();
  const deleteProject = useDeleteProject();
  const [dialog, setDialog] = useState<'archive' | 'delete' | null>(null);
  const [typedKey, setTypedKey] = useState('');
  const can = (action: Project['allowedActions'][number]) =>
    project.allowedActions.includes(action);
  const isDeletable = can('delete') && !project.hasTickets;
  const deleteHint = project.hasTickets
    ? t('deleteHasTickets')
    : can('delete')
      ? t('deleteDescription')
      : t('deleteArchived');

  return (
    <Section headingId="project-danger-title" title={tTabs('danger')}>
      {can('archive') && (
        <DangerAction headingLevel={3} title={t('archive')} description={t('archiveDescription')}>
          <Button variant="danger" onClick={() => setDialog('archive')}>
            {t('archive')}
          </Button>
        </DangerAction>
      )}
      {(can('delete') || (project.state === 'archived' && can('unarchive'))) && (
        <DangerAction headingLevel={3} title={t('delete')} description={deleteHint}>
          <Button variant="danger" disabled={!isDeletable} onClick={() => setDialog('delete')}>
            {t('delete')}
          </Button>
        </DangerAction>
      )}
      {dialog === 'archive' && (
        <LazyConfirmDialog
          title={t('archiveTitle', { name: project.name })}
          description={t('archiveConfirmDescription')}
          confirmLabel={t('archiveConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          pendingMessage={t('archiving')}
          successFocus={unarchiveButton}
          // A refusal stays in the confirmation (§18 situation map, C10).
          onConfirm={() => archive.mutateAsync(project)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <LazyConfirmDialog
          title={t('deleteTitle', { name: project.name })}
          description={t('deleteDescription')}
          confirmLabel={t('deleteConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          pendingMessage={t('deleting')}
          // The page changes after the deletion: pending until it has (§18.5).
          leavesPage
          isConfirmDisabled={typedKey !== project.key}
          // A refusal stays in the confirmation (§18 situation map, C10).
          onConfirm={async () => {
            await deleteProject.mutateAsync(project);
            // The list says the deletion in a banner that takes the focus (A6).
            setArrival('/projects', {
              kind: 'banner',
              message: t('deleted', { name: project.name }),
            });
            router.push('/projects');
          }}
          onClose={() => {
            setDialog(null);
            setTypedKey('');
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

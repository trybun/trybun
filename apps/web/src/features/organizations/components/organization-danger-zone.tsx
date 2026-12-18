'use client';

import type { Organization } from '@trybun/contracts/organizations';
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
import { useArchiveOrganization, useDeleteOrganization } from '../mutations.js';
import { ORGANIZATIONS_HREF } from '../search-params.js';

/**
 * The Danger zone of an organization (§7.3), as the one of projects: the actions with consequences
 * for everyone using it (§18.2, `DangerAction`). Archiving is confirmed, naming what it loses – its
 * pending invitations are revoked for good (B2) – and gives the focus to Unarchive in the banner,
 * where unarchiving is offered. Deleting removes what is inside it and is confirmed
 * by typing its name (B4). An organization with tickets cannot be deleted: the button is disabled
 * with the reason, and the API refuses it anyway.
 */
export function OrganizationDangerZone({
  organization,
  unarchiveButton,
}: {
  organization: Organization;
  /**
   * Unarchive in the banner, which takes the focus after Archive is confirmed – its counterpart
   * (§18 situation map, C). The confirmation closes only after the archived record is read again
   * (the `onSuccess` of the mutation), so the banner is there by then.
   */
  unarchiveButton: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations('organizations.danger');
  const router = useRouter();
  const archive = useArchiveOrganization();
  const deleteOrganization = useDeleteOrganization();
  const [dialog, setDialog] = useState<'archive' | 'delete' | null>(null);
  const [typedName, setTypedName] = useState('');
  const can = (action: Organization['allowedActions'][number]) =>
    organization.allowedActions.includes(action);

  // An open confirmation stays until it closes, also when its change took the last action away
  // (an archived organization the person may not delete): its focus goes to Unarchive then.
  if (!can('archive') && !can('delete') && dialog === null) {
    return null;
  }

  return (
    <Section headingLevel={3} headingId="organization-danger-title" title={t('title')}>
      {can('archive') && (
        <DangerAction headingLevel={4} title={t('archive')} description={t('archiveDescription')}>
          <Button variant="danger" onClick={() => setDialog('archive')}>
            {t('archive')}
          </Button>
        </DangerAction>
      )}
      {can('delete') && (
        <DangerAction
          headingLevel={4}
          title={t('delete')}
          description={organization.hasTickets ? t('deleteHasTickets') : t('deleteDescription')}
        >
          <Button
            variant="danger"
            disabled={organization.hasTickets}
            onClick={() => setDialog('delete')}
          >
            {t('delete')}
          </Button>
        </DangerAction>
      )}
      {dialog === 'archive' && (
        <LazyConfirmDialog
          title={t('archiveTitle', { name: organization.name })}
          description={t('archiveConfirmDescription')}
          confirmLabel={t('archiveConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          pendingMessage={t('archiving')}
          successFocus={unarchiveButton}
          // A refusal stays in the confirmation (§18 situation map, C10).
          onConfirm={() => archive.mutateAsync(organization)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <LazyConfirmDialog
          title={t('deleteTitle', { name: organization.name })}
          description={t('deleteDescription')}
          confirmLabel={t('deleteConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          pendingMessage={t('deleting')}
          // It removes what is inside, so its name is typed first (B4), as a project's key.
          isConfirmDisabled={typedName !== organization.name}
          // The page changes after the deletion: pending until it has (§18.5).
          leavesPage
          // A refusal stays in the confirmation (§18 situation map, C10).
          onConfirm={async () => {
            await deleteOrganization.mutateAsync(organization);
            // The list says the deletion in a banner that takes the focus (A6).
            setArrival(ORGANIZATIONS_HREF, {
              kind: 'banner',
              message: t('deleted', { name: organization.name }),
            });
            router.push(ORGANIZATIONS_HREF);
          }}
          onClose={() => {
            setDialog(null);
            setTypedName('');
          }}
        >
          <Field>
            <FieldLabel>{t('deleteConfirmLabel', { name: organization.name })}</FieldLabel>
            <Input
              value={typedName}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTypedName(event.target.value)}
            />
          </Field>
        </LazyConfirmDialog>
      )}
    </Section>
  );
}

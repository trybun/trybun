'use client';

import type { InvitationToAccept } from '@trybun/contracts/invitations';
import { Field, FieldDescription, FieldLabel } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { DescriptionItem, DescriptionList } from '@trybun/ui/components/description-list';
import { Timestamp } from '@trybun/ui/components/timestamp';
import { useTranslations } from 'next-intl';
import { usePersonName } from '../../users/components/person-name.js';

/**
 * What the acceptance page shows of a valid link (ADR 0009): the invited address read-only – the
 * account keeps it, whatever the sign-in returns – the target, the inviting person and the expiry.
 */
export function InvitationSummary({ invitation }: { invitation: InvitationToAccept }) {
  const t = useTranslations('invitations.acceptance');
  const personName = usePersonName();
  const roles = useTranslations('invitations.roles');
  const { target } = invitation;
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel>{t('email')}</FieldLabel>
        <Input readOnly value={invitation.email} autoComplete="email" />
        <FieldDescription>{t('emailDescription')}</FieldDescription>
      </Field>
      <DescriptionList>
        <DescriptionItem term={t('target')}>
          {target.type === 'project'
            ? t('targetProject', { name: target.project.name, role: roles(target.role) })
            : target.type === 'organization'
              ? t('targetOrganization', { name: target.organization.name })
              : t('targetAdministrator')}
        </DescriptionItem>
        <DescriptionItem term={t('invitedBy')}>
          {/* No inviting person: the system issued the invitation (§7.4). */}
          {invitation.invitedBy === null ? t('invitedBySystem') : personName(invitation.invitedBy)}
        </DescriptionItem>
        <DescriptionItem term={t('expires')}>
          <Timestamp value={invitation.expiresAt} />
        </DescriptionItem>
      </DescriptionList>
    </div>
  );
}

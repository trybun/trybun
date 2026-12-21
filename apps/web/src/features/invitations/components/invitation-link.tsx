'use client';

import { Button } from '@trybun/ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { DATE_TIME } from '@trybun/ui/components/timestamp';
import { CopyFeedback, useCopy } from '@trybun/ui/components/copy-feedback';
import { CopyIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

/**
 * The link of a new or resent invitation with **Copy link** (§7.4). Only the hash of its token is
 * stored, so the link is shown only now; the note says that this link alone works and when it
 * expires. Copy link says its outcome at the button (§18 situation map, A3; `useCopy`): "Link
 * copied" beside it, a failure under it with the way to copy by hand – the field selects the link
 * when it takes the focus.
 */
export function InvitationLink({ link, expiresAt }: { link: string; expiresAt: string }) {
  const t = useTranslations('invitations.link');
  const format = useFormatter();

  const copying = useCopy({ copiedMessage: t('copied'), failedMessage: t('copyFailed') });

  return (
    <Field>
      <FieldLabel>{t('label')}</FieldLabel>
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <Input
          readOnly
          value={link}
          className="md:flex-1"
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button
          type="button"
          className="md:w-fit"
          aria-describedby={copying.describedBy}
          onClick={() => void copying.copy(link)}
        >
          <CopyIcon aria-hidden />
          {t('copy')}
        </Button>
        <CopyFeedback {...copying.feedback} errorClassName="md:basis-full" />
      </div>
      <FieldDescription>
        {t('note', {
          date: format.dateTime(new Date(expiresAt), DATE_TIME),
        })}
      </FieldDescription>
    </Field>
  );
}

'use client';

import type { UserState } from '@trybun/contracts/users';
import { BanIcon, type LucideIcon, MailIcon, UserXIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { IconBadge } from '../../app-shell/components/icon-badge.js';

/**
 * The states of an account that a list marks (§7.4); an active account needs no badge. Each has
 * an icon, so the state never depends on colour alone (§13.4); a deactivated account, which can
 * no longer sign in, takes the danger tone (#719).
 */
export const USER_STATE_LOOKS: Record<
  Exclude<UserState, 'active'>,
  { tone: 'neutral-subtle' | 'destructive-subtle'; icon: LucideIcon }
> = {
  invited: { tone: 'neutral-subtle', icon: MailIcon },
  deactivated: { tone: 'destructive-subtle', icon: BanIcon },
  anonymized: { tone: 'neutral-subtle', icon: UserXIcon },
};

/** The one rendering of an account's state in the lists of accounts and members (Rule 2). */
export function UserStateBadge({ state }: { state: Exclude<UserState, 'active'> }) {
  const t = useTranslations('userStates');
  const { tone, icon } = USER_STATE_LOOKS[state];
  return (
    <IconBadge tone={tone} icon={icon}>
      {t(state)}
    </IconBadge>
  );
}

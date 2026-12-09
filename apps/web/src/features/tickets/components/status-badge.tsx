'use client';

import {
  publicStatusOf,
  type TicketPublicStatus,
  type TicketStatus,
} from '@trybun/contracts/tickets';
import {
  CircleCheckIcon,
  CircleDashedIcon,
  CircleDotDashedIcon,
  CircleDotIcon,
  CircleIcon,
  CirclePauseIcon,
  CircleSlashIcon,
  CopyIcon,
  InboxIcon,
  type LucideIcon,
  MessageCircleWarningIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { IconBadge, type IconBadgeTone } from '../../app-shell/components/icon-badge.js';
import { CircleHalfIcon, CircleThreeQuartersIcon } from './status-icons.js';

/** The tone of a status: one of the subtle status quartets of the design system (#719). */
type StatusTone = Extract<
  IconBadgeTone,
  'neutral-subtle' | 'info-subtle' | 'warning-subtle' | 'success-subtle'
>;

/**
 * The public statuses (§4.2) and their looks. The danger tone stays free among statuses, for SLA
 * breaches and errors.
 */
export const PUBLIC_STATUS_LOOKS: Record<
  TicketPublicStatus,
  { tone: StatusTone; icon: LucideIcon }
> = {
  received: { tone: 'neutral-subtle', icon: InboxIcon },
  awaiting_reply: { tone: 'warning-subtle', icon: MessageCircleWarningIcon },
  in_progress: { tone: 'info-subtle', icon: CircleDotIcon },
  resolved: { tone: 'success-subtle', icon: CircleCheckIcon },
  closed: { tone: 'neutral-subtle', icon: CircleSlashIcon },
};

/**
 * The icons of the internal statuses (§4.1), told apart in greyscale (§13.4). An internal status
 * takes the tone of its public status (`publicStatusOf`, §4.2), so a ticket has the same tone in
 * the team application and the portal.
 */
export const INTERNAL_STATUS_ICONS: Record<TicketStatus, LucideIcon> = {
  new: CircleDashedIcon,
  triage: CircleDotDashedIcon,
  todo: CircleIcon,
  in_progress: CircleHalfIcon,
  in_verification: CircleThreeQuartersIcon,
  waiting_for_requester: CirclePauseIcon,
  done: CircleCheckIcon,
  rejected: CircleSlashIcon,
  duplicate: CopyIcon,
};

type StatusBadgeProps = { status: TicketStatus } | { publicStatus: TicketPublicStatus };

/**
 * The one rendering of a ticket's status in the team application and the portal (Rule 2, #719):
 * its label, an icon and a tone. The team passes the internal `status`, the portal the
 * `publicStatus` a requester sees.
 */
export function StatusBadge(props: StatusBadgeProps) {
  const t = useTranslations('tickets');
  if ('status' in props) {
    return (
      <IconBadge
        tone={PUBLIC_STATUS_LOOKS[publicStatusOf(props.status)].tone}
        icon={INTERNAL_STATUS_ICONS[props.status]}
      >
        {t(`statuses.${props.status}`)}
      </IconBadge>
    );
  }
  const { tone, icon } = PUBLIC_STATUS_LOOKS[props.publicStatus];
  return (
    <IconBadge tone={tone} icon={icon}>
      {t(`publicStatuses.${props.publicStatus}`)}
    </IconBadge>
  );
}

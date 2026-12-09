'use client';

import type { TicketPublicStatus, TicketStatus } from '@trybun/contracts/tickets';
import { Badge } from '@trybun/ui/components/badge';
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
import { CircleHalfIcon, CircleThreeQuartersIcon } from './status-icons.js';

/** The tone of a status: one of the subtle status quartets of the design system (#719). */
type StatusTone = 'neutral-subtle' | 'info-subtle' | 'warning-subtle' | 'success-subtle';

interface StatusLook {
  tone: StatusTone;
  icon: LucideIcon;
}

/**
 * The internal statuses (§4.1). Each takes the tone of its public status (§4.2), so a ticket has
 * the same tone in the team application and the portal; its own icon tells it apart in
 * greyscale (§13.4). The danger tone stays free among statuses, for SLA breaches and errors.
 */
export const INTERNAL_STATUS_LOOKS: Record<TicketStatus, StatusLook> = {
  new: { tone: 'neutral-subtle', icon: CircleDashedIcon },
  triage: { tone: 'neutral-subtle', icon: CircleDotDashedIcon },
  todo: { tone: 'info-subtle', icon: CircleIcon },
  in_progress: { tone: 'info-subtle', icon: CircleHalfIcon },
  in_verification: { tone: 'info-subtle', icon: CircleThreeQuartersIcon },
  waiting_for_requester: { tone: 'warning-subtle', icon: CirclePauseIcon },
  done: { tone: 'success-subtle', icon: CircleCheckIcon },
  rejected: { tone: 'neutral-subtle', icon: CircleSlashIcon },
  duplicate: { tone: 'neutral-subtle', icon: CopyIcon },
};

/** The public statuses (§4.2), with the icons they had in the portal before #719. */
export const PUBLIC_STATUS_LOOKS: Record<TicketPublicStatus, StatusLook> = {
  received: { tone: 'neutral-subtle', icon: InboxIcon },
  awaiting_reply: { tone: 'warning-subtle', icon: MessageCircleWarningIcon },
  in_progress: { tone: 'info-subtle', icon: CircleDotIcon },
  resolved: { tone: 'success-subtle', icon: CircleCheckIcon },
  closed: { tone: 'neutral-subtle', icon: CircleSlashIcon },
};

type StatusBadgeProps = { status: TicketStatus } | { publicStatus: TicketPublicStatus };

/**
 * The one rendering of a ticket's status in the team application and the portal (Rule 2, #719):
 * its label, an icon and a tone. The team passes the internal `status`, the portal the
 * `publicStatus` a requester sees.
 */
export function StatusBadge(props: StatusBadgeProps) {
  const t = useTranslations('tickets');
  const { tone, icon: Icon } =
    'status' in props
      ? INTERNAL_STATUS_LOOKS[props.status]
      : PUBLIC_STATUS_LOOKS[props.publicStatus];
  const label =
    'status' in props ? t(`statuses.${props.status}`) : t(`publicStatuses.${props.publicStatus}`);
  return (
    <Badge variant={tone} className="h-auto whitespace-normal">
      <Icon aria-hidden data-icon="inline-start" />
      {label}
    </Badge>
  );
}

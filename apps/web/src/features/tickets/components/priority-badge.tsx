'use client';

import type { TicketPriority } from '@trybun/contracts/tickets';
import {
  type LucideIcon,
  SignalHighIcon,
  SignalLowIcon,
  SignalMediumIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { IconBadge } from '../../app-shell/components/icon-badge.js';

/**
 * The priorities (§3.2): the signal bars rise with the priority, and `critical` alone takes the
 * danger tone with a warning sign, so it never depends on colour alone (§13.4, #719).
 */
export const PRIORITY_LOOKS: Record<
  TicketPriority,
  { tone: 'neutral-subtle' | 'destructive-subtle'; icon: LucideIcon }
> = {
  low: { tone: 'neutral-subtle', icon: SignalLowIcon },
  normal: { tone: 'neutral-subtle', icon: SignalMediumIcon },
  high: { tone: 'neutral-subtle', icon: SignalHighIcon },
  critical: { tone: 'destructive-subtle', icon: TriangleAlertIcon },
};

/** The one rendering of a ticket's priority (Rule 2): its label, an icon and a tone. */
export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const t = useTranslations('tickets.priorities');
  const { tone, icon } = PRIORITY_LOOKS[priority];
  return (
    <IconBadge tone={tone} icon={icon}>
      {t(priority)}
    </IconBadge>
  );
}

import { Badge } from '@trybun/ui/components/badge';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** The subtle tones of the status quartets that a state badge takes (#719). */
export type IconBadgeTone =
  'neutral-subtle' | 'info-subtle' | 'warning-subtle' | 'success-subtle' | 'destructive-subtle';

/**
 * A state as a badge: an icon before its label, so the state never depends on colour alone
 * (§13.4). Its width follows the label and a long label wraps instead of being cut off (#581);
 * the one shape of `StatusBadge`, `PriorityBadge` and `UserStateBadge` (Rule 6, #719).
 */
export function IconBadge({
  tone,
  icon,
  children,
}: {
  tone: IconBadgeTone;
  icon: LucideIcon;
  children: ReactNode;
}) {
  const Icon = icon;
  return (
    <Badge variant={tone} className="h-auto whitespace-normal">
      <Icon aria-hidden data-icon="inline-start" />
      {children}
    </Badge>
  );
}

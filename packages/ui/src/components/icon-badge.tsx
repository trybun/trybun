import { Badge } from '@trybun/ui/components/badge';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** The subtle tones of the status quartets that a state badge takes (#719). */
type IconBadgeTone =
  'neutral-subtle' | 'info-subtle' | 'warning-subtle' | 'success-subtle' | 'destructive-subtle';

/**
 * A state as a badge – the status of a ticket, a priority, the state of an account: an icon
 * before its label, so the state never depends on colour alone (§13.4), hidden from assistive
 * technology as the label names the state. It is as wide as its label, which wraps instead of
 * being cut off (#581). `Badge` keeps the API of shadcn/ui; this is the one shape of the states
 * on it (Rule 6, #719).
 */
function IconBadge({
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

export { IconBadge, type IconBadgeTone };

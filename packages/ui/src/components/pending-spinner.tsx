import { LoaderCircleIcon } from 'lucide-react';

/**
 * The props of a part that can be pending (§18.5): `pendingMessage` is what the announcer of the
 * page says when it becomes pending, or `null` where the place announces its action itself (**Show
 * more**, ADR 0023). Never left out, so no pending part is silent by mistake.
 */
type PendingProps =
  | { pending?: undefined; pendingMessage?: never }
  | { pending: boolean; pendingMessage: string | null };

/**
 * The spinner of a pending part – a `Button`, a `DropdownMenuItem` – in the place of its icon,
 * hidden from assistive technologies, turning only without reduced motion; `slot` names it, so the
 * part hides its own icon beside it.
 */
function PendingSpinner({ slot }: { slot: string }) {
  return (
    <LoaderCircleIcon data-slot={slot} aria-hidden="true" className="motion-safe:animate-spin" />
  );
}

export { PendingSpinner, type PendingProps };

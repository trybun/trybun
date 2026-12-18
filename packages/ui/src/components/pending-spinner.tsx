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
 * part hides its own icon beside it. `delayed` shows it only after about 1 s, for a choice that
 * saves on selection, which shows its new value at once (§18 situation map, A1): a CSS delay, so no
 * timer runs, and the spin is on the icon inside, as one element takes one animation.
 */
function PendingSpinner({ slot, delayed = false }: { slot: string; delayed?: boolean }) {
  const spinner = (
    <LoaderCircleIcon
      data-slot={delayed ? undefined : slot}
      aria-hidden="true"
      className="motion-safe:animate-spin"
    />
  );
  return delayed ? (
    <span
      data-slot={slot}
      aria-hidden="true"
      className="inline-flex size-icon shrink-0 animate-pending-reveal [&_svg]:size-icon"
    >
      {spinner}
    </span>
  ) : (
    spinner
  );
}

export { PendingSpinner, type PendingProps };

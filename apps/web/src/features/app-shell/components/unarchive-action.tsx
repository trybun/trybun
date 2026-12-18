'use client';

import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import { announceChange } from '@trybun/ui/components/toast';
import { isFocusLost } from '@trybun/ui/lib/keep-focus-in-list';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import type { Ref } from 'react';
import { useErrorMessage } from '../../../lib/errors/error-message.js';

/**
 * Unarchive in the banner of an archived project or organization (§18 situation map, question 6):
 * pending while it is sent, its outcome said in place (A2), its refusal under it (`ControlError`,
 * A1). The banner leaves with it, so the focus goes to the page's heading – when it was on the
 * button or has fallen with it; a person who moved on keeps their place.
 */
export function UnarchiveAction({
  label,
  pendingMessage,
  unarchivedMessage,
  isPending,
  unarchive,
  heading,
  ref,
}: {
  label: string;
  pendingMessage: string;
  unarchivedMessage: string;
  isPending: boolean;
  unarchive: () => Promise<unknown>;
  /** The heading of the page, which takes the focus when the banner leaves. */
  heading: () => HTMLElement | null;
  /** The button, e.g. for the focus after Archive is confirmed. */
  ref?: Ref<HTMLButtonElement>;
}) {
  const errorMessage = useErrorMessage();
  const error = useControlError();
  const press = async (button: HTMLButtonElement) => {
    error.clear();
    try {
      await unarchive();
    } catch (refusal) {
      error.show(errorMessage(refusal));
      return;
    }
    announceChange(unarchivedMessage);
    const target = heading();
    if (target !== null && (document.activeElement === button || isFocusLost())) {
      moveFocusTo(target);
    }
  };
  return (
    <div className="flex flex-col gap-1">
      {/* The neutral action of the system, bordered, as Primer and Polaris put one in a banner: a
          secondary fill would vanish on the tint of the banner (1.00:1). */}
      <Button
        ref={ref}
        variant="outline"
        className="w-full md:w-fit"
        aria-describedby={error.describedBy}
        pending={isPending}
        pendingMessage={pendingMessage}
        onClick={(event) => void press(event.currentTarget)}
      >
        {label}
      </Button>
      <ControlError {...error.props} />
    </div>
  );
}

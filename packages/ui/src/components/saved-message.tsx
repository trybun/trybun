'use client';

import { announce } from '@trybun/ui/lib/announce';
import { cn } from '@trybun/ui/lib/utils';
import { CircleCheckIcon } from 'lucide-react';
import { useEffect, useState, type ComponentProps } from 'react';

/**
 * The confirmation of a saved form, at its Save button: a check and `message` ("Saved"), both in
 * the success text colour (Primer's InlineMessage, success variant; `--success-text` keeps 4.5:1
 * on every surface, `--success` does not). It is plain text, not a live region: a region rendered
 * together with its text is not announced reliably (ARIA22), so it says `message` once, when it
 * appears, through the announcer of the page (§18.5), and a later `message` – the same text in a
 * new language – only shows. The focus stays on Save. The form shows it until a field changes, a
 * new save starts or a save fails (ADR 0027).
 */
function SavedMessage({
  message,
  className,
  ...props
}: { message: string } & Omit<ComponentProps<'p'>, 'children'>) {
  // The message of the moment it appeared: it is said once, as the save it confirms happened once.
  const [announcedMessage] = useState(message);
  useEffect(() => {
    announce(announcedMessage);
  }, [announcedMessage]);

  return (
    <p
      data-slot="saved-message"
      className={cn(
        'flex min-h-control items-center gap-1.5 type-body text-success-text',
        className,
      )}
      {...props}
    >
      <CircleCheckIcon className="size-icon shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

export { SavedMessage };

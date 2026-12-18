import { Alert, AlertDescription, AlertTitle } from '@trybun/ui/components/alert';
import { ArchiveIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The banner of an archived record – a project or an organization – wherever it shows (§7.3, §18
 * situation map): what is archived, what that means, and where the person may unarchive it, the
 * action and its error (`ControlError`) under the text (question 6). No live region (`Alert`): it
 * is read with the page, and Archive confirmed gives the focus to its Unarchive.
 */
function ArchivedBanner({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  /** Unarchive, where the person may, with its error. */
  action?: ReactNode;
}) {
  return (
    <Alert variant="warning" data-slot="archived-banner">
      <ArchiveIcon aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      {(description !== undefined || action !== undefined) && (
        <AlertDescription className="flex flex-col gap-3">
          {description}
          {action}
        </AlertDescription>
      )}
    </Alert>
  );
}

export { ArchivedBanner };

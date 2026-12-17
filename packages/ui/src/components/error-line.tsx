import { cn } from '@trybun/ui/lib/utils';
import { OctagonXIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The line of an error at the thing a person acted on – a field (`FieldError`) or a control
 * (`ControlError`): the error icon of the application and the text, in the error colour. The icon
 * and the colour together, so the error is never told by colour alone (WCAG 1.4.1; Primer
 * `InlineMessage`, Polaris `InlineError`). The icon is hidden from assistive technologies; only the
 * text, which carries the `id` a control's `aria-describedby` names, is read.
 */
const ERROR_LINE_CLASS = 'flex items-start gap-1.5 text-sm font-normal text-destructive';

function ErrorLineContent({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <>
      <OctagonXIcon className="mt-0.5 size-icon shrink-0" aria-hidden="true" />
      <div id={id} className="min-w-0">
        {children}
      </div>
    </>
  );
}

function errorLineClass(className?: string): string {
  return cn(ERROR_LINE_CLASS, className);
}

export { ErrorLineContent, errorLineClass };

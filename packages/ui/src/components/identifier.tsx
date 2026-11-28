import type * as React from 'react';
import { cn } from '@trybun/ui/lib/utils';

/**
 * A ticket identifier or project key (`SUP-142`): the UI font with tabular figures, so digits line
 * up in lists and tables, kept on one line and left untranslated by the browser's translator.
 * Monospace stays for code only.
 */
function Identifier({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="identifier"
      translate="no"
      className={cn('whitespace-nowrap tabular-nums', className)}
      {...props}
    />
  );
}

export { Identifier };

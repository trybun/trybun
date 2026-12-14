'use client';

import type { ReactNode } from 'react';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';

/**
 * The first link of a page, shown only when it has the focus, that skips the repeated blocks to
 * the main content (WCAG 2.2 2.4.1). It is a fragment link, so it works before hydration and the
 * browser moves the start of the keyboard navigation to the target; its click also moves the focus
 * there for a moment (`moveFocusTo`), so VoiceOver reads on from the target (GOV.UK Frontend). The
 * target carries no `tabindex` of its own: a permanent one would take the focus on every click
 * inside it, and Chromium would start the next Tab from there (ADR 0024, #762).
 */
function SkipLink({ targetId, children }: { targetId: string; children: ReactNode }) {
  return (
    <a
      data-slot="skip-link"
      href={`#${targetId}`}
      className="sr-only z-50 rounded-control bg-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring focus:outline-hidden"
      onClick={() => {
        const target = document.getElementById(targetId);
        if (target !== null) {
          moveFocusTo(target);
        }
      }}
    >
      {children}
    </a>
  );
}

export { SkipLink };

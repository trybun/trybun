'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { closeUndoToast } from '@trybun/ui/components/toast';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

/**
 * Whether, and under which `key`, a settings form shows `SavedMessage` at its Save button
 * (ADR 0027): from `markSaved()` after a save – also of a form whose values were already saved,
 * as the state is saved and silence reads as a failure – until the first change of a value, or
 * until `clearSaved()` as a new save starts (the pending Save says "Saving…", and a refusal shows
 * its error). A form's values pass its validation once saved, so a submit that a validation
 * refuses follows a change, which has cleared the message already. The
 * message is about that one save, so a value changed and changed back does not bring it back. No
 * timer hides it (WCAG 2.2.1), as WordPress shows "Saved" until the next edit.
 */
export function useSavedMessage<Values extends FieldValues>(
  form: UseFormReturn<Values>,
): { savedId: number | null; markSaved: () => void; clearSaved: () => void } {
  // Each save gets its own id, the `key` of its message: a save again while the message shows –
  // within one batch of React updates – shows and announces a new message.
  const [savedId, setSavedId] = useState<number | null>(null);
  // The values the message confirms; `null` while no message is shown.
  const savedValues = useRef<string | null>(null);
  const saveCount = useRef(0);

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values }) => {
          if (savedValues.current !== null && JSON.stringify(values) !== savedValues.current) {
            savedValues.current = null;
            setSavedId(null);
          }
        },
      }),
    [form],
  );

  const markSaved = useCallback(() => {
    // The save replaces a toast, which ended the Undo of an earlier change (ADR 0025).
    closeUndoToast();
    savedValues.current = JSON.stringify(form.getValues());
    saveCount.current += 1;
    setSavedId(saveCount.current);
  }, [form]);

  const clearSaved = useCallback(() => {
    savedValues.current = null;
    setSavedId(null);
  }, []);

  return { savedId, markSaved, clearSaved };
}

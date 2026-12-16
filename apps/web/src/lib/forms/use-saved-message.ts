'use client';

import { closeUndoToast } from '@trybun/ui/components/toast';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

/**
 * Whether, and under which `key`, a settings form shows `SavedMessage` at its Save button
 * (ADR 0027): from `markSaved(values)` after a save of `values` – also of values that were saved
 * already, as the state is saved and silence reads as a failure – until the person first changes
 * a value, or until `clearSaved()` as a new save starts (the pending Save says "Saving…", and a
 * refusal shows its error). A form's values pass its validation once saved, so a submit that a
 * validation refuses follows a change, which has cleared the message already. The message is
 * about that one save, so a value changed and changed back does not bring it back; new values from
 * the server (`values` of `useForm`) are no change of the person's. No timer hides it
 * (WCAG 2.2.1), as WordPress shows "Saved" until the next edit.
 *
 * The form must stay mounted across its save: a form keyed on the version of its record would be
 * replaced by the refetch the save starts, with the message and the focus (review of #781).
 */
export function useSavedMessage<Values extends FieldValues>(
  form: UseFormReturn<Values>,
): {
  savedId: number | null;
  markSaved: (values: Values) => void;
  clearSaved: () => void;
} {
  // Each save gets its own id, the `key` of its message: a save again while the message shows –
  // within one batch of React updates – shows and announces a new message.
  const [savedId, setSavedId] = useState<number | null>(null);
  const isShown = useRef(false);
  const saveCount = useRef(0);

  const clearSaved = useCallback(() => {
    isShown.current = false;
    setSavedId(null);
  }, []);

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        // A change of the person's has the event's `type`; a reset by new values has none.
        callback: ({ type }) => {
          if (isShown.current && type !== undefined) {
            clearSaved();
          }
        },
      }),
    [form, clearSaved],
  );

  const markSaved = useCallback(
    (values: Values) => {
      // The save replaces a toast, which ended the Undo of an earlier change (ADR 0025).
      closeUndoToast();
      // A value changed while the save was sent is not saved: no "Saved" beside it.
      if (JSON.stringify(form.getValues()) !== JSON.stringify(values)) {
        return;
      }
      isShown.current = true;
      saveCount.current += 1;
      setSavedId(saveCount.current);
    },
    [form],
  );

  return { savedId, markSaved, clearSaved };
}

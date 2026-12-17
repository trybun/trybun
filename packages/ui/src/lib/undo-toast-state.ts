/**
 * The undo toast on the screen, kept apart from the code of the toasts (`toast.tsx`), so the query
 * client of the application can end a stale Undo without loading that code on every page (§18.5).
 * A later change a person makes ends the Undo of an earlier one, as the next toast does (ADR 0025,
 * ADR 0030); the query client asks which Undo showed when a change started and, when the change
 * succeeds, ends that one only – never an Undo that a later change has shown since.
 */
interface ShownUndoToast {
  id: string;
  close: () => void;
}

let shown: ShownUndoToast | undefined;

/** Called by the toast manager when it shows an undo toast; `close` closes it. */
export function setShownUndoToast(id: string, close: () => void): void {
  shown = { id, close };
}

/** Called by the toast manager when the undo toast `id` closes, or another toast replaces it. */
export function clearShownUndoToast(id: string): void {
  if (shown?.id === id) {
    shown = undefined;
  }
}

/** The id of the undo toast on the screen, if any. */
export function shownUndoToastId(): string | undefined {
  return shown?.id;
}

/** Ends the undo toast `id` if it is still on the screen. */
export function closeUndoToastIfShown(id: string): void {
  if (shown?.id === id) {
    shown.close();
  }
}

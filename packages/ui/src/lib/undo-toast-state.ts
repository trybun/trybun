/**
 * The undo toast on the screen, kept apart from the code of the toasts (`toast.tsx`), so the query
 * client of the application can end a stale Undo without loading that code on every page (§18.5).
 *
 * A later change a person makes ends the Undo of an earlier one, as the next toast does (ADR 0025,
 * ADR 0030). "Earlier" is the order in which the changes started: every change of the person gets
 * the next number when it starts (`startChange`); its Undo carries the number of the change that
 * succeeded last (`succeedChange`), as a change shows its Undo in its own success, before any other
 * response can arrive. When a change succeeds it ends the Undo shown, unless that Undo belongs to
 * a change that started after it – so neither the Undo of a change still running when another
 * started survives that other change, nor does an older change end a newer Undo.
 */
interface ShownUndoToast {
  id: string;
  close: () => void;
  /** The number of the change whose Undo it is. */
  change: number;
}

let shown: ShownUndoToast | undefined;
let lastStarted = 0;
let lastSucceeded = 0;

/** Called by the query client when a change of the person starts; returns its number. */
export function startChange(): number {
  lastStarted += 1;
  return lastStarted;
}

/**
 * Called by the query client when the change `change` has succeeded, before its own callbacks:
 * ends the Undo of an earlier change.
 */
export function succeedChange(change: number): void {
  lastSucceeded = change;
  if (shown !== undefined && shown.change < change) {
    shown.close();
  }
}

/** Called by the toast manager when it shows an undo toast; `close` closes it. */
export function setShownUndoToast(id: string, close: () => void): void {
  shown = { id, close, change: lastSucceeded };
}

/** Called by the toast manager when the undo toast `id` closes, in any way. */
export function clearShownUndoToast(id: string): void {
  if (shown?.id === id) {
    shown = undefined;
  }
}

/** The id of the undo toast on the screen, if any. */
export function shownUndoToastId(): string | undefined {
  return shown?.id;
}

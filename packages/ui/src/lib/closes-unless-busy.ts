/**
 * While `isBusy` – the change a dialog sent is on its way – a dialog or a sheet cannot be closed:
 * Escape, an outside press, a swipe and its close buttons are refused, so a failure always has the
 * dialog to show it in, and no Cancel pretends to stop a request that is already sent (§18
 * situation map, question 22). The close buttons themselves take no press but keep the focus
 * (`aria-disabled`, as the controls next to a pending action, §18.5).
 */
export function closesUnlessBusy<Details extends { cancel: () => void }>(
  isBusy: boolean,
  onOpenChange: ((open: boolean, details: Details) => void) | undefined,
) {
  return (open: boolean, details: Details) => {
    if (!open && isBusy) {
      details.cancel();
      return;
    }
    onOpenChange?.(open, details);
  };
}

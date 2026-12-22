/**
 * While `isBusy` – the form around a select or a combobox is being sent (`Form`) – its list does not
 * open: Base UI's `readOnly` alone lets a person open it and choose in vain.
 */
export function opensUnlessBusy<Details extends { cancel: () => void }>(
  isBusy: boolean,
  onOpenChange: ((open: boolean, details: Details) => void) | undefined,
) {
  return (open: boolean, details: Details) => {
    if (open && isBusy) {
      details.cancel();
      return;
    }
    onOpenChange?.(open, details);
  };
}

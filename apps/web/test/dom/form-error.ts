import { waitFor } from '@testing-library/react';

/**
 * The error of a whole form (`FormError`) once it has taken focus (#591): it is no live region, so
 * the focus is what makes a screen reader read it.
 */
export async function findFocusedFormError(
  container: ParentNode = document.body,
): Promise<HTMLElement> {
  return waitFor(() => {
    const error = container.querySelector<HTMLElement>('[data-slot="form-error"]');
    if (error === null || document.activeElement !== error) {
      throw new Error('No focused form error');
    }
    return error;
  });
}

/** The error of a field: linked to its control, which has focus (#591). */
export async function expectFocusedFieldError(
  control: HTMLElement,
  message: string,
): Promise<void> {
  await waitFor(() => {
    const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/);
    const texts = ids.map((id) => document.getElementById(id)?.textContent);
    if (!texts.includes(message) || document.activeElement !== control) {
      throw new Error(`The control does not have focus with the error "${message}"`);
    }
  });
}

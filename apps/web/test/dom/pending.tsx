import { render, waitFor } from '@testing-library/react';
import { Announcer } from '@trybun/ui/components/announcer';
import { expect } from 'vitest';

/** The live region of the page, as the root layout renders it (§18.5). */
export function renderAnnouncer() {
  render(<Announcer />);
}

/** The text of the live region of the page. */
export function announced() {
  return document.querySelector('[data-slot="announcer"]')?.textContent;
}

/**
 * Expects `button` to be the pending button of its press (§18.5): `aria-disabled` with the spinner,
 * the focus on it, its label `label`, and `message` in the live region of `renderAnnouncer()`.
 */
export async function expectPending(button: HTMLElement, label: string, message: string) {
  await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('true'));
  expect(button.hasAttribute('data-pending')).toBe(true);
  expect(button.hasAttribute('disabled')).toBe(false);
  expect(document.activeElement).toBe(button);
  expect(button.textContent).toBe(label);
  expect(announced()).toBe(message);
}

/** Expects `button` not to be pending, and nothing to be announced (a refused form). */
export function expectNotPending(button: HTMLElement) {
  expect(button.hasAttribute('data-pending')).toBe(false);
  expect(button.hasAttribute('aria-disabled')).toBe(false);
  expect(announced()).toBe('');
}

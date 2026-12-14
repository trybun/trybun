import { render, screen, waitFor } from '@testing-library/react';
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

/**
 * Waits for **Show more** (its name `name`) to be pending, as while it reads a page: it keeps its
 * label and shows the spinner (ADR 0023).
 */
export async function findPendingShowMore(name = 'Show more') {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(true));
  return button;
}

/** Waits for **Show more** (its name `name`) to take a press again: no page of it is read. */
export async function findShowMoreAtRest(name = 'Show more') {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect(button.hasAttribute('data-pending')).toBe(false));
  return button;
}

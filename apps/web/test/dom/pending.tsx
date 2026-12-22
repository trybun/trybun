import { act, render, screen, waitFor } from '@testing-library/react';
import { Announcer } from '@trybun/ui/components/announcer';
import { expect } from 'vitest';

/** The live region of the page, as the root layout renders it (§18.5). */
export function renderAnnouncer() {
  render(<Announcer />);
}

/**
 * The text of the live region of the page now. A message is written a moment after `announce()`
 * (#809): wait for it with `waitFor`, and expect silence with `announcedInTheEnd()`.
 */
export function announced() {
  return document.querySelector('[data-slot="announcer"]')?.textContent;
}

/** The text of the live region once every message announced so far has been written. */
export async function announcedInTheEnd() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  return announced();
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
  await waitFor(() => expect(announced()).toBe(message));
}

/**
 * Expects the form around `control` to take no change while it is sent (`Form`, §18.5): its texts are
 * read-only, and its choices, its files and its buttons `aria-disabled`, never `disabled`. It looks
 * at every control of the form, so a new one that does not follow fails here. The tabs of an editor
 * stay: they only show the text. A link stays too: it leaves the page.
 */
export function expectBusyForm(control: HTMLElement) {
  expect(changeableControls(control)).toEqual([]);
  expect(formOf(control).querySelectorAll('[disabled]:not([type="file"])')).toHaveLength(0);
}

/** Expects the form around `control` to take changes again. */
export function expectEditableForm(control: HTMLElement) {
  expect(changeableControls(control)).toContain(control);
}

function formOf(control: HTMLElement) {
  return control.closest('form')!;
}

function changeableControls(control: HTMLElement) {
  const texts = formOf(control).querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'textarea, input:not([aria-hidden="true"], [type="file"])',
  );
  const others = formOf(control).querySelectorAll<HTMLElement>(
    'button:not([role="tab"]), [role="radio"], [role="checkbox"], [role="combobox"]:not(input)',
  );
  return [
    ...[...texts].filter((text) => !text.readOnly),
    ...[...others].filter((other) => other.getAttribute('aria-disabled') !== 'true'),
  ];
}

/** Expects `button` not to be pending, and nothing to be announced (a refused form). */
export async function expectNotPending(button: HTMLElement) {
  expect(button.hasAttribute('data-pending')).toBe(false);
  expect(button.hasAttribute('aria-disabled')).toBe(false);
  expect(await announcedInTheEnd()).toBe('');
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

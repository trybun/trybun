import { screen } from '@testing-library/react';

/** The confirmation of a saved form (`SavedMessage`, ADR 0027). */
const SAVED_MESSAGE = '[data-slot="saved-message"]';

/** Waits for the confirmation of a saved form that says `text`. */
export function findSavedMessage(text = 'Saved') {
  return screen.findByText(text, { selector: SAVED_MESSAGE });
}

/** The confirmation of a saved form, or `null` while none is shown. */
export function querySavedMessage() {
  return document.querySelector<HTMLElement>(SAVED_MESSAGE);
}

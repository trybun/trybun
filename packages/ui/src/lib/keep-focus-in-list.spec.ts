// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { keepFocusInList } from './keep-focus-in-list.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** A section with its heading and a list of rows, each with an Edit and a Remove button. */
function page(names: string[]) {
  const section = document.createElement('section');
  section.setAttribute('aria-labelledby', 'members-title');
  const heading = document.createElement('h2');
  heading.id = 'members-title';
  heading.textContent = 'Members';
  const list = document.createElement('ul');
  for (const name of names) {
    const row = document.createElement('li');
    for (const action of ['Edit', 'Remove']) {
      const button = document.createElement('button');
      button.textContent = `${action} ${name}`;
      row.append(button);
    }
    list.append(row);
  }
  const outside = document.createElement('button');
  outside.textContent = 'Elsewhere';
  section.append(heading, list);
  document.body.append(section, outside);
  return { section, heading, list, outside, release: keepFocusInList(list) };
}

function button(name: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find((b) => b.textContent === name);
  if (found === undefined) throw new Error(`No button ${name}`);
  return found;
}

/** Lets the `MutationObserver` and the microtasks run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('keepFocusInList (#775)', () => {
  it('gives the focus to the same control of the row that takes the removed row’s place', async () => {
    page(['Ada', 'Jan', 'Ola']);
    button('Remove Jan').focus();

    button('Remove Jan').closest('li')?.remove();
    await settle();

    expect(document.activeElement).toBe(button('Remove Ola'));
  });

  it('gives the focus to the row before when the last row is removed', async () => {
    page(['Ada', 'Jan']);
    button('Edit Jan').focus();

    button('Edit Jan').closest('li')?.remove();
    await settle();

    expect(document.activeElement).toBe(button('Edit Ada'));
  });

  it('gives the focus to the heading of the section when the list has no row left', async () => {
    const { heading } = page(['Ada']);
    button('Remove Ada').focus();

    button('Remove Ada').closest('li')?.remove();
    await settle();

    expect(document.activeElement).toBe(heading);
  });

  it('gives the focus to the heading when the list itself leaves with its last row', async () => {
    const { heading, list, release } = page(['Ada']);
    button('Remove Ada').focus();

    list.remove();
    release();
    await settle();

    expect(document.activeElement).toBe(heading);
  });

  it('moves nothing when the removed row did not hold the focus', async () => {
    const { outside } = page(['Ada', 'Jan']);
    button('Remove Jan').focus();
    outside.focus();

    button('Remove Ada').closest('li')?.remove();
    await settle();

    expect(document.activeElement).toBe(outside);
  });

  it('waits for a dialog that holds the focus, and uses the place when the focus falls', async () => {
    page(['Ada', 'Jan', 'Ola']);
    button('Remove Jan').focus();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const confirm = document.createElement('button');
    confirm.textContent = 'Remove';
    dialog.append(confirm);
    document.body.append(dialog);
    confirm.focus();

    button('Remove Jan').closest('li')?.remove();
    await settle();
    expect(document.activeElement).toBe(confirm);

    // The dialog closes and leaves the page; the button it would give the focus back to has gone,
    // and no browser fires `focusout` for a removed element.
    dialog.remove();
    await settle();

    expect(document.activeElement).toBe(button('Remove Ola'));
  });

  it('does nothing when the page itself has gone', async () => {
    const { section, release } = page(['Ada']);
    button('Remove Ada').focus();

    section.remove();
    release();
    await settle();

    expect(document.activeElement).toBe(document.body);
  });
});

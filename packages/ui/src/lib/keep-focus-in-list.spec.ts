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

  it('forgets the place when a click on the page moves the focus to <body> (review of #779)', async () => {
    page(['Ada', 'Jan', 'Ola']);
    button('Remove Jan').focus();
    // A click on the page: the focus leaves for <body>, the button stays. The removal comes later,
    // e.g. after a slow request.
    button('Remove Jan').blur();
    await settle();

    button('Remove Jan').closest('li')?.remove();
    await settle();

    expect(document.activeElement).toBe(document.body);
  });

  it('takes a row moved within the list (a new order) for no removal', async () => {
    const { list } = page(['Ada', 'Jan']);
    button('Remove Jan').focus();
    const row = button('Remove Jan').closest('li')!;

    list.insertBefore(row, list.firstElementChild);
    button('Remove Jan').focus();
    await settle();
    button('Remove Jan').blur();
    document.body.append(document.createElement('div'));
    await settle();

    expect(document.activeElement).toBe(document.body);
  });

  it('gives the focus to the heading when the list leaves while a dialog holds the focus', async () => {
    const { heading, list, release } = page(['Ada']);
    button('Remove Ada').focus();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'alertdialog');
    const confirm = document.createElement('button');
    dialog.append(confirm);
    document.body.append(dialog);
    confirm.focus();

    list.remove();
    release();
    await settle();
    expect(document.activeElement).toBe(confirm);

    dialog.remove();
    await settle();

    expect(document.activeElement).toBe(heading);
  });

  it('waits for a control disabled while the removal runs, then focuses it', async () => {
    page(['Ada', 'Jan', 'Ola']);
    // The list disables the other rows' actions while one runs (§18.5).
    button('Remove Ada').disabled = true;
    button('Remove Ola').disabled = true;
    button('Remove Jan').focus();

    button('Remove Jan').closest('li')?.remove();
    await settle();
    expect(document.activeElement).toBe(document.body);

    // The removal has ended: the list enables its actions again.
    button('Remove Ada').disabled = false;
    button('Remove Ola').disabled = false;
    await settle();

    expect(document.activeElement).toBe(button('Remove Ola'));
  });

  it("uses the row's first enabled control when its own control stays disabled", async () => {
    page(['Ada', 'Jan', 'Ola']);
    button('Remove Ola').disabled = true;
    button('Remove Ada').disabled = true;
    button('Remove Jan').focus();

    button('Remove Jan').closest('li')?.remove();
    await settle();
    // Another action ends; Remove Ola stays disabled for a reason of its own.
    button('Remove Ada').disabled = false;
    await settle();

    expect(document.activeElement).toBe(button('Edit Ola'));
  });

  it('gives the focus to the page heading when the list has no section heading', async () => {
    const main = document.createElement('main');
    const title = document.createElement('h1');
    title.textContent = 'Tickets';
    const list = document.createElement('tbody');
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    const link = document.createElement('a');
    link.href = '/tickets/ERP-1';
    link.textContent = 'ERP-1';
    cell.append(link);
    row.append(cell);
    list.append(row);
    const table = document.createElement('table');
    table.append(list);
    main.append(title, table);
    document.body.append(main);
    keepFocusInList(list);
    link.focus();

    row.remove();
    await settle();

    expect(document.activeElement).toBe(title);
  });
});

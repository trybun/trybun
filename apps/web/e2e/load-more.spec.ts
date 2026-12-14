import { type Locator, type Page, expect, request } from '@playwright/test';
import { test } from './test.js';
import { expectFocusOutlineInForcedColours, forcesColours } from './forced-colours.js';
import { AccountsPage } from './pages/accounts.page.js';
import { TicketPage } from './pages/ticket.page.js';
import {
  ADMIN_STORAGE_STATE,
  CUSTOMER_STORAGE_STATE,
  TEAM_STORAGE_STATE,
} from './storage-state.js';

/**
 * Makes the browser read `path` in pages of `limit` records, so a list of the demo dataset – which
 * has fewer records of each kind than a page – has later pages and **Show more**. The first page a
 * Server Component prefetched is not changed: a test makes the browser read the list again.
 */
async function readInPagesOf(page: Page, limit: number, path: RegExp): Promise<void> {
  await page.route(
    (url) => path.test(url.pathname),
    async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback();
        return;
      }
      const url = new URL(route.request().url());
      url.searchParams.set('limit', String(limit));
      await route.continue({ url: url.toString() });
    },
  );
}

/** The records of a paged list as `LoadMore` finds them: what takes the focus, where shown. */
function records(scope: Page | Locator): Locator {
  return scope.locator('[data-load-more-item]').filter({ visible: true });
}

/**
 * The focus indicator of a text that took the focus is there and whole: neither an ancestor that
 * scrolls or clips nor the edge of the window cuts a side of it off. A link or a control draws its
 * own indicator, as everywhere, and is not checked here.
 */
async function expectWholeFocusIndicator(record: Locator): Promise<void> {
  const cutOffBy = await record.evaluate((element) => {
    const style = getComputedStyle(element);
    if (style.outlineStyle === 'none') {
      // A text is what the script made focusable.
      return element.getAttribute('tabindex') === '-1' ? 'nothing: it is not drawn' : null;
    }
    const reach = Math.max(
      Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset),
      0,
    );
    const box = element.getBoundingClientRect();
    const indicator = {
      left: box.left - reach,
      top: box.top - reach,
      right: box.right + reach,
      bottom: box.bottom + reach,
    };
    const isInside = (left: number, top: number, right: number, bottom: number) =>
      indicator.left >= left - 0.5 &&
      indicator.top >= top - 0.5 &&
      indicator.right <= right + 0.5 &&
      indicator.bottom <= bottom + 0.5;
    for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(parent);
      if (overflowX === 'visible' && overflowY === 'visible') {
        continue;
      }
      // The padding box: what the element shows of its content.
      const outer = parent.getBoundingClientRect();
      const left = outer.left + parent.clientLeft;
      const top = outer.top + parent.clientTop;
      if (!isInside(left, top, left + parent.clientWidth, top + parent.clientHeight)) {
        return `${parent.tagName.toLowerCase()}.${parent.className}`;
      }
    }
    return isInside(0, 0, window.innerWidth, window.innerHeight) ? null : 'the window';
  });
  expect(cutOffBy, 'what cuts the focus indicator off').toBeNull();
}

/**
 * Presses **Show more** with the keyboard until the list has no later page – or `pages` times, for
 * a list that other tests add to –, and checks after each page that the focus is on its first
 * record, with a whole focus indicator, and that nothing is announced. Returns the record that
 * took the focus first.
 */
async function showMoreWithTheKeyboard(
  page: Page,
  scope: Page | Locator,
  pages = Number.POSITIVE_INFINITY,
): Promise<Locator> {
  // By its slot, whatever noun its label has ("Show more files").
  const showMore = scope.locator('[data-slot="load-more"]');
  const status = scope.locator('[data-slot="load-more-status"]');
  await expect(showMore).toBeVisible();
  let first: Locator | undefined;
  for (let read = 0; read < Math.min(pages, 20) && (await showMore.count()) > 0; read += 1) {
    const before = await records(scope).count();
    await showMore.focus();
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await records(scope).count()) > before || (await showMore.count()) === 0)
      .toBe(true);
    if ((await records(scope).count()) === before) {
      // A last page of nothing: the focus is on the last record, and the status says so.
      await expect(records(scope).nth(before - 1)).toBeFocused();
      await expect(status).toHaveText('All items are shown');
      break;
    }
    const firstNew = records(scope).nth(before);
    await expect(firstNew).toBeFocused();
    await expectWholeFocusIndicator(firstNew);
    await expect(status).toHaveText('');
    first ??= firstNew;
  }
  if (pages === Number.POSITIVE_INFINITY) {
    await expect(showMore).toHaveCount(0);
  }
  // Also when the last page removed the button, the focus is still on a record.
  await expect(records(scope).and(page.locator(':focus'))).toHaveCount(1);
  if (first === undefined) {
    throw new Error('The list had no later page');
  }
  return first;
}

/** A ticket of the customer in the Customer portal project, created through the BFF (§14.4). */
async function customerTicket(
  baseURL: string,
  title: string,
): Promise<{ id: string; identifier: string }> {
  const api = await request.newContext({
    baseURL,
    storageState: CUSTOMER_STORAGE_STATE,
    extraHTTPHeaders: { Origin: new URL(baseURL).origin },
  });
  try {
    const projects = (await (await api.get('/api/v1/projects')).json()) as {
      items: { id: string; key: string }[];
    };
    const project = projects.items.find(({ key }) => key === 'CP');
    expect(project).toBeDefined();
    const created = await api.post('/api/v1/tickets', {
      data: { projectId: project?.id, title },
    });
    expect(created.status()).toBe(201);
    return (await created.json()) as { id: string; identifier: string };
  } finally {
    await api.dispose();
  }
}

/** Adds the comments of the team member to a ticket, in order, and edits the first `edits` times. */
async function teamComments(
  baseURL: string,
  ticketId: string,
  bodies: readonly string[],
  edits = 0,
): Promise<void> {
  const api = await request.newContext({
    baseURL,
    storageState: TEAM_STORAGE_STATE,
    extraHTTPHeaders: { Origin: new URL(baseURL).origin },
  });
  try {
    let first: { id: string; version: number } | undefined;
    for (const body of bodies) {
      const created = await api.post(`/api/v1/tickets/${ticketId}/comments`, {
        data: { kind: 'internal', body },
      });
      expect(created.status()).toBe(201);
      first ??= (await created.json()) as { id: string; version: number };
    }
    for (let edit = 1; edit <= edits; edit += 1) {
      const updated = await api.patch(`/api/v1/comments/${first?.id}`, {
        // The version the edit is based on (§17.2).
        headers: { 'If-Match': `W/"${first?.version}"` },
        data: { body: `${bodies[0]} (edit ${edit})` },
      });
      expect(updated.status()).toBe(200);
      first = (await updated.json()) as { id: string; version: number };
    }
  } finally {
    await api.dispose();
  }
}

// The end of a paged list (§18.5, #607) on the real screens, with a real keyboard, on phone,
// tablet (WebKit) and desktop: the story tests of `LoadMore` press the button by script in one
// browser, and jsdom lays nothing out.
test.describe('Show more', () => {
  test.describe('accounts', () => {
    test.use({ storageState: ADMIN_STORAGE_STATE });

    test('moves the focus to the name of the first new account: the row header of the table, the title of the card', async ({
      page,
    }) => {
      await readInPagesOf(page, 2, /^\/api\/v1\/users$/);
      const accounts = new AccountsPage(page);
      await accounts.goto();
      // A search typed before the page hydrated is lost, so type until the browser read a page.
      await expect(async () => {
        await accounts.search.fill('');
        await accounts.search.fill('customer.example.com');
        await expect(accounts.entries).toHaveCount(2, { timeout: 2_000 });
      }).toPass();

      const first = await showMoreWithTheKeyboard(page, page);
      // The name of the account, in the entry of the layout that is shown.
      await expect(accounts.entries.nth(2).locator('[data-load-more-item]')).toHaveCount(1);
      const isTable = (page.viewportSize()?.width ?? 0) >= 768;
      if (isTable) {
        await expect(first).toHaveRole('rowheader');
      } else {
        await expect(first).toHaveAttribute('data-slot', 'row-title');
      }
      // A text takes the focus for the script only (`tabindex="-1"`), and only until the focus
      // leaves it: the name that has it now, not the one that had it first.
      await expect(page.locator(':focus')).toHaveAttribute('tabindex', '-1');
      await expect(first).not.toBeFocused();
      await expect(first).not.toHaveAttribute('tabindex');
    });

    test('shows the focus indicator after the keyboard and none after a click', async ({
      page,
    }) => {
      await readInPagesOf(page, 1, /^\/api\/v1\/users$/);
      const accounts = new AccountsPage(page);
      await accounts.goto();
      await expect(async () => {
        await accounts.search.fill('');
        await accounts.search.fill('customer.example.com');
        await expect(accounts.entries).toHaveCount(1, { timeout: 2_000 });
      }).toPass();
      const showMore = page.getByRole('button', { name: 'Show more' });

      await showMore.focus();
      await page.keyboard.press('Enter');
      await expect(records(page).nth(1)).toBeFocused();
      await expect(records(page).nth(1)).toHaveCSS('outline-style', 'solid');
      await expect(records(page).nth(1)).toHaveCSS('outline-width', '2px');

      await showMore.click();
      await expect(records(page).nth(2)).toBeFocused();
      await expect(records(page).nth(2)).toHaveCSS('outline-style', 'none');
    });
  });

  test('moves the focus to the link of the first new ticket of the list', async ({ page }) => {
    await readInPagesOf(page, 3, /^\/api\/v1\/tickets$/);
    // The server reads every view of the list, so the browser reads it only when it reads it
    // again. Here the clock of the browser is past the minute a list stays fresh (`staleTime` of
    // the query client) before the page loads: the list the server rendered is stale when it
    // mounts, and the browser reads it again, now in pages of three (#650). Ten minutes, not just
    // over one, are a margin: the server stamps the list with its own clock, which is the clock
    // of the runner, and Playwright starts the clock of the page a little behind the time given.
    const read = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/tickets',
    );
    await page.clock.install({ time: Date.now() + 10 * 60_000 });
    await page.goto('/tickets?view=custom');
    expect((await read).ok()).toBe(true);
    await expect(records(page)).toHaveCount(3);

    // Two pages, not all of them: every test that creates a ticket makes this list longer.
    const first = await showMoreWithTheKeyboard(page, page, 2);
    await expect(first).toHaveRole('link');
    await expect(first).toHaveAttribute('href', /^\/tickets\//);
  });

  test('moves the focus to the author of the first new comment, not to a link in its text', async ({
    page,
    baseURL,
  }, testInfo) => {
    const stamp = `${testInfo.project.name} ${Date.now()}`;
    const { id, identifier } = await customerTicket(baseURL ?? '', `Show more on ${stamp}`);
    await teamComments(baseURL ?? '', id, [
      `First ${stamp}`,
      `Second ${stamp}`,
      `Third with [a link](https://example.com/) ${stamp}`,
    ]);
    await readInPagesOf(page, 2, /^\/api\/v1\/tickets\/[^/]+\/timeline$/);
    const ticket = new TicketPage(page);
    await ticket.goto(identifier);
    const activity = ticket.activity;
    await expect(activity.getByText(`Third with`)).toBeVisible();

    // A new comment makes the browser read the timeline again, now in pages of two.
    const field = activity.getByRole('textbox');
    await expect(async () => {
      await field.fill(`Fourth ${stamp}`);
      await expect(field).toHaveValue(`Fourth ${stamp}`, { timeout: 2_000 });
    }).toPass();
    await activity.getByRole('button', { name: 'Add internal note' }).click();
    await expect(activity.getByRole('button', { name: 'Show more' })).toBeVisible();
    await expect(records(activity)).toHaveCount(2);

    const first = await showMoreWithTheKeyboard(page, activity);
    // The third comment is the first of the second page: its author, not the link of its text.
    const third = activity.getByRole('listitem').filter({ hasText: 'Third with' });
    await expect(third.locator('[data-load-more-item]')).toHaveCount(1);
    await expect(first).not.toHaveRole('link');
    await expect(first).toHaveText('Dorota Developer');
    await expect(third.getByRole('link', { name: 'a link' })).toBeVisible();
    await expect(activity.getByText(`Fourth ${stamp}`)).toBeVisible();
  });

  test('keeps the focus in the dialog of the edit history when the last page removes the button', async ({
    page,
    baseURL,
  }, testInfo) => {
    const stamp = `${testInfo.project.name} ${Date.now()}`;
    const { id, identifier } = await customerTicket(baseURL ?? '', `History of ${stamp}`);
    await teamComments(baseURL ?? '', id, [`Edited ${stamp}`], 3);
    await readInPagesOf(page, 2, /^\/api\/v1\/comments\/[^/]+\/revisions$/);
    const ticket = new TicketPage(page);
    await ticket.goto(identifier);

    const mark = ticket.activity.getByRole('button', { name: 'edited – show the edit history' });
    // The mark has no story: its focus indicator in forced colours is checked here (§13.4).
    if (forcesColours(testInfo.project.name)) {
      await expectFocusOutlineInForcedColours(page, mark);
    }

    // The server-rendered mark does nothing before the hydration.
    const dialog = page.getByRole('dialog', { name: 'Edit history' });
    await expect(async () => {
      await mark.click();
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass();
    await expect(records(dialog)).toHaveCount(2);

    const first = await showMoreWithTheKeyboard(page, dialog);
    await expect(first).toContainText('Dorota Developer');
    // Also after the frames in which the dialog restores a lost focus to itself.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await expect(dialog.locator(':focus')).toHaveAttribute('data-load-more-item');
  });
});

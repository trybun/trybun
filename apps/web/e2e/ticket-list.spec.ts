import { type APIRequestContext, expect, type Locator, type Page, request } from '@playwright/test';
import { waitForHydration } from './hydration.js';
import { test } from './test.js';
import { predefinedViewSchema, type TicketListView } from '../src/features/tickets/ticket-list.js';
import { seriousViolations } from './accessibility.js';
import {
  horizontalOverflow,
  messagesOf,
  LARGE_TABLET,
  NARROWEST_TABLET,
  pageOverflow,
  TEST_LOCALES,
} from './locales.js';
import { TEAM_STORAGE_STATE } from './storage-state.js';
import { expectTouchTarget, minimumTargetSize } from './touch-targets.js';

/**
 * `TABLET_MEDIA_QUERY` of `@trybun/ui` (48rem): below it the bulk pickers are bottom sheets, and
 * the list is cards below `md` – the same width.
 */
const TABLET_BREAKPOINT_PX = 768;

/** A pending sharing request of the demo dataset, in the Customer portal (S1-11). */
const PENDING_TITLE = 'Show the delivery date on the order page';

/** The `xl` breakpoint of Tailwind (80rem): the table shows the type column from it on. */
const DESKTOP_BREAKPOINT_PX = 1280;

/**
 * The languages whose type labels fit on one line below the title at the 112 px of the title
 * column (§8.1, Q2 and Q4 of the ticket-type-on-cards change specification); in another language a
 * longer label may wrap in the cell, and only the overflow is checked.
 */
const ONE_LINE_TYPE_LOCALES: ReadonlySet<string> = new Set(['en', 'pl']);

/**
 * The `2xl` breakpoint of Tailwind (96rem): the table shows the project and organization columns
 * from it on (#581, step 5d). The narrowest width with every column.
 */
const WIDE_DESKTOP = { width: 1536, height: 864 } as const;

/**
 * A full-HD desktop: the labels take their share of a wider table, so a value that wraps at the
 * narrowest `2xl` width stays on one line (#581, step 5d-1).
 */
const FULL_HD_DESKTOP = { width: 1920, height: 1080 } as const;

/**
 * The languages whose labels of the demo ticket's row fit on one line on a desktop, where every
 * label takes the width of its text up to its limit (#581, step 5d); in another language a longer
 * label may wrap in the cell, and only the overflow is checked.
 */
const ONE_LINE_LABEL_LOCALES: ReadonlySet<string> = new Set(['en', 'pl']);

/** A critical bug of the demo dataset. */
const SAFARI_TITLE = 'Sign-in page crashes on Safari';

/** The demo dataset is months old: a row updated within a day was changed by a test. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** A question of the demo dataset. */
const QUESTION_TITLE = 'How do I change the e-mail address of my account?';

/**
 * The container of the ticket table that is shown. Until React reveals a page streamed after its
 * skeleton – up to about 300 ms after a page load – its HTML is also in a hidden element, so a
 * second container may exist for that moment (ADR 0022, "Consequences").
 */
function tableContainer(page: Page): Locator {
  return page.locator('[data-slot=table-container]').filter({ visible: true });
}

/** Text matched literally inside a regular expression. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The height of an element, to be measured with `expect.poll()` (#322): `boundingBox()` neither
 * waits nor retries like a web-first assertion, so a single read right after one returned `null`
 * on the tablet in CI – the element was replaced or not laid out at that moment (.ai/memory/e2e.md,
 * "Measuring an element"). Until the element is laid out the height reads as infinite, so an upper
 * bound fails rather than passes.
 */
function heightOf(target: Locator): () => Promise<number> {
  return async () => (await target.boundingBox())?.height ?? Number.POSITIVE_INFINITY;
}

/** The API through the BFF as the signed-in team member, with the `Origin` of changes (§14.4). */
function teamApi(baseURL: string): Promise<APIRequestContext> {
  return request.newContext({
    baseURL,
    storageState: TEAM_STORAGE_STATE,
    extraHTTPHeaders: { Origin: new URL(baseURL).origin },
  });
}

interface TicketReply {
  id: string;
  identifier: string;
  version: number;
}

interface ProjectReply {
  id: string;
  key: string;
  name: string;
}

async function projectOf(api: APIRequestContext, name: string): Promise<ProjectReply> {
  const response = await api.get('/api/v1/projects?state=active');
  expect(response.status()).toBe(200);
  const { items } = (await response.json()) as { items: ProjectReply[] };
  const project = items.find((candidate) => candidate.name === name);
  expect(project, name).toBeDefined();
  return project!;
}

async function projectIdOf(api: APIRequestContext, name: string): Promise<string> {
  return (await projectOf(api, name)).id;
}

/** A team member of a project with a display name, from the people of the assignee filter. */
async function memberOf(api: APIRequestContext, projectId: string): Promise<string> {
  const response = await api.get(`/api/v1/project-members?projectId=${projectId}`);
  expect(response.status()).toBe(200);
  const { items } = (await response.json()) as { items: { displayName: string | null }[] };
  const name = items.find((person) => person.displayName !== null)?.displayName;
  expect(name, 'a member with a display name').toBeDefined();
  return name!;
}

async function createTicket(api: APIRequestContext, projectId: string, title: string) {
  const response = await api.post('/api/v1/tickets', { data: { projectId, title } });
  expect(response.status()).toBe(201);
  return (await response.json()) as TicketReply;
}

/**
 * Checks that a view of the list fits its width (S1-13, §2.9): the page never scrolls sideways,
 * the table – from the tablet width on – fits the content area without hiding a column or a row
 * action behind horizontal scrolling, and the cards of phones keep their 44 px touch target.
 */
async function expectListFits(
  page: Page,
  view: TicketListView,
  heading: string,
  empty: string,
): Promise<void> {
  await page.goto(`/tickets?view=${view}`);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  const tickets = page.getByRole('main').locator('a[href^="/tickets/"]').filter({ visible: true });
  // The person's own empty filter lists every ticket of the demo dataset, so the check never
  // passes on an empty list there; the other views may be emptied by tests running in parallel.
  await expect(
    view === 'custom'
      ? tickets.first()
      : // The heading of the empty state; the status near the filters says the same.
        tickets.first().or(page.getByRole('heading', { name: empty, exact: true })),
  ).toBeVisible();
  expect(await pageOverflow(page), 'the page scrolls sideways').toBe(0);
  if ((page.viewportSize()?.width ?? 0) >= TABLET_BREAKPOINT_PX) {
    const container = tableContainer(page);
    if ((await container.count()) > 0) {
      expect(await horizontalOverflow(container), 'the table scrolls sideways').toBe(0);
    }
  } else {
    for (const card of await tickets.all()) {
      await expectTouchTarget(card, minimumTargetSize(test.info()));
    }
  }
}

// The team's ticket list of S1-13 on phone, tablet and desktop, with axe (§13.4).
test.describe('the ticket list', () => {
  test('renders as cards on a phone and as a table from the tablet width on', async ({
    page,
  }, testInfo) => {
    await page.goto('/tickets?view=pending_sharing_approvals');

    const isCards = (page.viewportSize()?.width ?? 0) < TABLET_BREAKPOINT_PX;
    // A pending sharing request is listed in "Pending sharing approvals" (plan, S1-13).
    await expect(page.getByRole('link', { name: PENDING_TITLE })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(isCards ? 0 : 1);
    await expect(page.getByRole('button', { name: 'Approve sharing' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Refuse sharing' }).first()).toBeVisible();
    if (!isCards) {
      // The table fits the content area: no column – above all no action – hides behind
      // horizontal scrolling (S1-13 QA).
      const overflow = await tableContainer(page).evaluate(
        (container) => container.scrollWidth - container.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
    expect(await seriousViolations(page), testInfo.project.name).toEqual([]);
  });

  // Width-sensitive checks in every language of the catalogues (#295) and in the pseudo-locale
  // (#301): translations are often longer than English, so each runs per locale – on the device of
  // the project and, in the tablet project, at the narrowest tablet width as well (§2.9).
  for (const locale of TEST_LOCALES) {
    const messages = messagesOf(locale);
    const list = messages.tickets.list;

    test.describe(`in ${locale}`, () => {
      test.use({ locale });

      for (const view of [...predefinedViewSchema.options, 'custom'] as const) {
        test(`fits the view "${view}" without horizontal scrolling`, async ({ page }) => {
          await expectListFits(
            page,
            view,
            list.title,
            list.empty[view === 'custom' ? 'firstUse' : view].title,
          );
        });
      }

      // The type on phone cards and tablets (§8.1,
      // .ai/specs/implemented/2026-11-10-ticket-type-on-cards.md).
      for (const { url, title, type } of [
        {
          url: '/tickets?type=bug&priority=critical',
          title: SAFARI_TITLE,
          type: messages.tickets.types.bug,
        },
        {
          url: '/tickets?type=question',
          title: QUESTION_TITLE,
          type: messages.tickets.types.question,
        },
        {
          url: '/tickets?view=pending_sharing_approvals',
          title: PENDING_TITLE,
          type: messages.tickets.view.notSet,
        },
      ]) {
        test(`shows the type "${type}" on every device`, async ({ page }, testInfo) => {
          await page.goto(url);
          const width = page.viewportSize()?.width ?? 0;
          if (width < TABLET_BREAKPOINT_PX) {
            // The card: `<identifier> · <type>` on one line; the separator is not in the link's
            // name.
            const link = page.getByRole('link', {
              name: new RegExp(`^[A-Z]+-\\d+ ${escapeRegExp(type)} ${escapeRegExp(title)}$`),
            });
            await expect(link).toBeVisible();
            const line = link.locator('> span').first();
            await expect(line).toHaveText(new RegExp(`^[A-Z]+-\\d+ · ${escapeRegExp(type)}$`));
            await expect.poll(heightOf(line), { message: 'one line' }).toBeLessThan(20);
            // With a one-line title the link keeps the 44 px of S1-13; both are measured again
            // together until they agree.
            const titleLine = link.locator('> span').last();
            await expect(async () => {
              const titleHeight = await heightOf(titleLine)();
              expect(titleHeight, 'the title is laid out').toBeLessThan(Number.POSITIVE_INFINITY);
              if (titleHeight < 30) {
                expect(await heightOf(link)(), 'the card keeps its height').toBe(44);
              }
            }).toPass();
          } else {
            const table = page.getByRole('table');
            const row = table
              .getByRole('row')
              .filter({ has: page.getByRole('link', { name: title }) });
            // The identifier is the header of its row; the cells are counted without it.
            const idCell = row.getByRole('rowheader');
            const titleCell = row.getByRole('cell').nth(1);
            const isDesktop = width >= DESKTOP_BREAKPOINT_PX;
            await expect(
              table.getByRole('columnheader', { name: list.columns.type, exact: true }),
            ).toBeVisible({ visible: isDesktop });
            await expect(idCell).toHaveText(/^[A-Z]+-\d+$/);
            if (isDesktop) {
              // The type column, and only the identifier and the title in their cells.
              await expect(titleCell.getByText(type, { exact: true })).toBeHidden();
              await expect(row.getByRole('cell', { name: type, exact: true })).toBeVisible();
            } else {
              // The type below the title; the table still fits without scrolling.
              const typeLine = titleCell.getByText(type, { exact: true });
              await expect(typeLine).toBeVisible();
              if (ONE_LINE_TYPE_LOCALES.has(locale)) {
                await expect.poll(heightOf(typeLine), { message: 'one line' }).toBeLessThan(20);
              }
              expect(await horizontalOverflow(tableContainer(page))).toBe(0);
            }
          }
          expect(await seriousViolations(page), testInfo.project.name).toEqual([]);
        });
      }

      // A large tablet, e.g. an iPad in landscape: between `lg` and `xl` the labels keep their
      // words, so the table must fit there without the limits of the narrower widths.
      test.describe('on a large tablet', () => {
        test.use({ viewport: LARGE_TABLET });

        for (const view of [...predefinedViewSchema.options, 'custom'] as const) {
          test(`fits the view "${view}" without horizontal scrolling`, async ({ page }) => {
            test.skip(test.info().project.name !== 'tablet', 'one tablet width');
            await expectListFits(
              page,
              view,
              list.title,
              list.empty[view === 'custom' ? 'firstUse' : view].title,
            );
          });
        }

        // No label limit between `lg` and `xl`: the labels wrap at their spaces and leave the
        // title more room than a share of the width would (#581, step 5d-1).
        test('leaves the labels without a limit', async ({ page }) => {
          test.skip(test.info().project.name !== 'tablet', 'one tablet width');
          test.skip(locale !== TEST_LOCALES[0], 'the limit does not depend on the language');
          await page.goto('/tickets?type=bug&priority=critical');
          const label = page
            .getByRole('table')
            .locator('tbody [data-slot=table-cell-label]')
            .filter({ visible: true })
            .first();
          await expect(label).toHaveCSS('max-width', 'none');
        });
      });

      // A desktop shows the type from `xl` on and the project and organization from `2xl` on; in
      // between the remaining labels keep their text on one line instead of wrapping at every
      // space (#581, step 5d).
      for (const viewport of [null, WIDE_DESKTOP, FULL_HD_DESKTOP]) {
        const width = viewport?.width ?? DESKTOP_BREAKPOINT_PX;
        test.describe(`on a desktop ${width} px wide`, () => {
          if (viewport !== null) test.use({ viewport });

          if (viewport !== null) {
            for (const view of [...predefinedViewSchema.options, 'custom'] as const) {
              test(`fits the view "${view}" without horizontal scrolling`, async ({ page }) => {
                test.skip(test.info().project.name !== 'desktop', 'one desktop width');
                await expectListFits(
                  page,
                  view,
                  list.title,
                  list.empty[view === 'custom' ? 'firstUse' : view].title,
                );
              });
            }
          }

          test('shows the columns of its width and the labels of a row on one line', async ({
            page,
          }) => {
            test.skip(test.info().project.name !== 'desktop', 'one desktop width');
            // On a full-HD desktop every label of the demo dataset fits its share – the rows that
            // no test changed: tests running in parallel create and change tickets with values of
            // their own; at the narrower widths the labels of one row are checked.
            const isFullHd = viewport === FULL_HD_DESKTOP;
            await page.goto(
              isFullHd ? '/tickets?view=custom' : '/tickets?type=bug&priority=critical',
            );
            const table = page.getByRole('table');
            const isWide = viewport !== null;
            for (const name of [list.columns.status, list.columns.type, list.columns.assignee]) {
              await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible();
            }
            for (const name of [list.columns.project, list.columns.organization]) {
              await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible({
                visible: isWide,
              });
            }
            const rows = isFullHd
              ? table.locator('tbody tr')
              : table
                  .getByRole('row')
                  .filter({ has: page.getByRole('link', { name: SAFARI_TITLE }) });
            await expect(rows.first()).toBeVisible();
            const changedSince = Date.now() - DAY_MS;
            let checked = 0;
            for (const row of await rows.all()) {
              const updated = await row.locator('time').first().getAttribute('datetime');
              if (isFullHd && Date.parse(updated ?? '') > changedSince) continue;
              checked += 1;
              if (!ONE_LINE_LABEL_LOCALES.has(locale)) continue;
              // A one-line row is the row token high: 40 px on a desktop with a mouse (#581, 5d-2).
              if (isFullHd) {
                await expect.poll(heightOf(row), { message: 'the row token' }).toBe(40);
              }
              const labels = row.locator('[data-slot=table-cell-label]').filter({ visible: true });
              for (const label of await labels.all()) {
                await expect
                  .poll(heightOf(label), { message: `one line: ${await label.textContent()}` })
                  .toBeLessThan(26);
              }
            }
            expect(checked, 'demo rows checked').toBeGreaterThan(0);
            expect(await horizontalOverflow(tableContainer(page))).toBe(0);
          });
        });
      }

      test.describe('on the narrowest tablet', () => {
        test.use({ viewport: NARROWEST_TABLET });

        for (const view of [...predefinedViewSchema.options, 'custom'] as const) {
          test(`fits the view "${view}" without horizontal scrolling`, async ({ page }) => {
            test.skip(test.info().project.name !== 'tablet', 'one tablet width');
            await expectListFits(
              page,
              view,
              list.title,
              list.empty[view === 'custom' ? 'firstUse' : view].title,
            );
          });
        }

        // The table measures the columns outside the label shares (§18.6): a project key of ten
        // characters and the text spacing of WCAG 1.4.12 widen the identifier, and the shares of
        // the narrow columns shrink instead of the table scrolling sideways. The key is written
        // into the page, as the demo projects have short keys.
        test.describe('with a long project key and wide text spacing', () => {
          test.use({ bypassCSP: true });

          test('measures the identifier and fits without horizontal scrolling', async ({
            page,
          }) => {
            test.skip(test.info().project.name !== 'tablet', 'one tablet width');
            await page.goto('/tickets?view=custom');
            const container = tableContainer(page);
            const identifier = container.locator('tbody [data-slot=identifier]').first();
            await expect(identifier).toBeVisible();
            // Rewritten before React hydrated it, the text would not match the server's HTML.
            await waitForHydration(identifier);
            await identifier.evaluate((element) => {
              element.textContent = 'WAREHOUSE1-12345';
            });
            await expect.poll(() => horizontalOverflow(container), 'a long key').toBe(0);
            await page.addStyleTag({
              content:
                '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }',
            });
            await expect.poll(() => horizontalOverflow(container), 'wide text spacing').toBe(0);
            // The key stays whole on one line.
            expect(await identifier.evaluate((element) => element.getClientRects().length)).toBe(1);
          });
        });

        // The type labels below the title do not widen the table (§8.1).
        for (const { url, title, type } of [
          {
            url: '/tickets?type=feature',
            title: 'Export the invoice list to CSV',
            type: messages.tickets.types.feature,
          },
          {
            url: '/tickets?view=pending_sharing_approvals',
            title: PENDING_TITLE,
            type: messages.tickets.view.notSet,
          },
        ]) {
          test(`shows the type "${type}" without scrolling the table`, async ({ page }) => {
            test.skip(test.info().project.name !== 'tablet', 'one tablet width');
            await page.goto(url);
            const row = page
              .getByRole('table')
              .getByRole('row')
              .filter({ has: page.getByRole('link', { name: title }) });
            const typeLine = row.getByRole('cell').nth(1).getByText(type, { exact: true });
            await expect(typeLine).toBeVisible();
            if (ONE_LINE_TYPE_LOCALES.has(locale)) {
              await expect.poll(heightOf(typeLine), { message: 'one line' }).toBeLessThan(20);
            }
            expect(await horizontalOverflow(tableContainer(page))).toBe(0);
          });
        }

        // The sharing actions wrap their labels inside the title cell, which is at least 112 px
        // wide on the narrowest tablet: a longer translation never draws over the Status column
        // (#296).
        test('keeps the sharing actions inside the title cell', async ({ page }) => {
          test.skip(test.info().project.name !== 'tablet', 'one tablet width');
          await page.goto('/tickets?view=pending_sharing_approvals');
          const row = page
            .getByRole('table')
            .getByRole('row')
            .filter({ has: page.getByRole('link', { name: PENDING_TITLE }) });
          const titleCell = row.getByRole('cell').nth(1);
          const actions = [list.sharing.approve, list.sharing.refuse].map(
            (name) => [name, titleCell.getByRole('button', { name })] as const,
          );
          for (const [, action] of actions) {
            await expectTouchTarget(action, minimumTargetSize(test.info()));
          }
          // The cells and the actions are compared with each other, so they are measured together
          // and a stale set is measured again as a whole (#329): `boundingBox()` neither waits nor
          // retries and reads `null` for an element not laid out yet (.ai/memory/e2e.md, "Measuring
          // an element"). Every fallback makes a `null` read fail, so the block is repeated.
          await expect(async () => {
            const titleBox = await titleCell.boundingBox();
            const statusBox = await row.getByRole('cell').nth(2).boundingBox();
            for (const [name, action] of actions) {
              const box = await action.boundingBox();
              expect(box?.x, name).toBeGreaterThanOrEqual(titleBox?.x ?? Infinity);
              expect((box?.x ?? Infinity) + (box?.width ?? 0), name).toBeLessThanOrEqual(
                Math.min((titleBox?.x ?? 0) + (titleBox?.width ?? 0), statusBox?.x ?? 0),
              );
            }
          }).toPass();
          expect(await horizontalOverflow(tableContainer(page))).toBe(0);

          // A wrapped action still opens its confirmation dialog. A click on the server-rendered
          // button before the hydration does nothing, so it is repeated.
          await expect(async () => {
            await titleCell
              .getByRole('button', { name: list.sharing.approve })
              .click({ timeout: 2_000 });
            await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 2_000 });
          }).toPass();
        });
      });
    });
  }

  test('keeps the filters in the URL and leaves the view when a filter changes', async ({
    page,
  }) => {
    await page.goto('/tickets?view=triage');
    await expect(page.getByRole('heading', { level: 1, name: 'Tickets' })).toBeVisible();

    // The chip of the view's status filter: removing it makes the person's own empty filter. A
    // click on the server-rendered chip before the hydration does nothing, so it is repeated.
    await expect(async () => {
      if (!page.url().endsWith('?view=custom')) {
        await page.getByRole('button', { name: /^Remove filter Status/ }).click({ timeout: 2_000 });
      }
      await expect(page).toHaveURL(/\/tickets\?view=custom$/, { timeout: 2_000 });
    }).toPass();
    await page.reload();
    await expect(page).toHaveURL(/\/tickets\?view=custom$/);
    await expect(page.getByRole('button', { name: /^Remove filter/ })).toHaveCount(0);
  });

  test('reaches every field of the bottom sheet on a phone in landscape', async ({ page }) => {
    test.skip(test.info().project.name !== 'phone', 'The test turns the phone itself.');
    // Lower than the field list with its header and Done: the fields scroll, none slides under Done.
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto('/tickets?view=custom');
    const fields = page.getByRole('list', { name: 'Filters' });
    // A click on the server-rendered button before the hydration does nothing, so it is repeated.
    await expect(async () => {
      await page.getByRole('button', { name: 'Add filter' }).click({ timeout: 2_000 });
      await expect(fields).toBeVisible({ timeout: 2_000 });
    }).toPass();

    for (const field of await fields.getByRole('button').allInnerTexts()) {
      await fields.getByRole('button', { name: field.trim() }).click();
      await page.getByRole('button', { name: 'Back to filters' }).click();
    }
  });

  test('scrolls the field list inside the popover on a wide phone in landscape', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'phone', 'The test turns the phone itself.');
    // Wide enough for the popover (≥ 48rem) but lower than its field list (UI QA of #290, D2).
    await page.setViewportSize({ width: 780, height: 360 });
    await page.goto('/tickets?view=custom');
    const fields = page.getByRole('list', { name: 'Filters' });
    await expect(async () => {
      await page.getByRole('button', { name: 'Add filter' }).click({ timeout: 2_000 });
      await expect(fields).toBeVisible({ timeout: 2_000 });
    }).toPass();

    const popup = page.locator('[data-slot="popover-content"]');
    // Measure the settled popover: it zooms in on open, and a scaled box ends short of its list.
    await popup.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    );
    const popupBox = (await popup.boundingBox())!;
    const listBox = (await fields.boundingBox())!;
    // The list ends inside the popover, which ends inside the screen; its last row is reached by
    // scrolling the list.
    expect(listBox.y + listBox.height).toBeLessThanOrEqual(popupBox.y + popupBox.height);
    expect(popupBox.y + popupBox.height).toBeLessThanOrEqual(360);
    const last = fields.getByRole('button').last();
    await last.scrollIntoViewIfNeeded();
    const lastBox = (await last.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(listBox.y + listBox.height + 1);
  });

  test('chooses a project by part of its key, then an assignee of it, and keeps both on reload', async ({
    page,
    baseURL,
  }, testInfo) => {
    const api = await teamApi(baseURL ?? '');
    let project: ProjectReply;
    let person: string;
    try {
      project = await projectOf(api, 'Customer portal');
      person = await memberOf(api, project.id);
    } finally {
      await api.dispose();
    }
    const isSheet = (page.viewportSize()?.width ?? 0) < TABLET_BREAKPOINT_PX;
    const fields = page.getByRole('list', { name: 'Filters' });
    const addFilter = async (field: string) => {
      // A click on the server-rendered button before the hydration does nothing, so it is repeated.
      await expect(async () => {
        await page.getByRole('button', { name: 'Add filter' }).click({ timeout: 2_000 });
        await expect(fields).toBeVisible({ timeout: 2_000 });
      }).toPass();
      await fields.getByRole('button', { name: field }).click();
    };
    const close = async () => {
      if (isSheet) {
        await page.getByRole('button', { name: 'Done' }).click();
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(fields).toBeHidden();
    };
    await page.goto('/tickets?view=custom');

    await addFilter('Project');
    // Part of the key, in lower case: the search runs on the server, case-insensitively.
    await page
      .getByRole('combobox', { name: 'Search projects…' })
      .fill(project.key.slice(0, -1).toLowerCase());
    await page.getByRole('option', { name: `${project.key} · ${project.name}` }).click();
    await expect(page).toHaveURL(new RegExp(`projectId=${project.id}`));
    // The picker stays open with the choice ticked; axe checks the open picker on every device.
    await expect(
      page.getByRole('option', { name: `${project.key} · ${project.name}` }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(await seriousViolations(page), testInfo.project.name).toEqual([]);
    await close();

    await addFilter('Assignee');
    await page.getByRole('combobox', { name: 'Search people…' }).fill(person.slice(0, 3));
    await page.getByRole('option', { name: person, exact: true }).click();
    await expect(page).toHaveURL(/assigneeId=/);
    await close();

    await page.reload();
    await expect(
      page.getByRole('button', { name: `Change filter Project: ${project.key}` }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: `Change filter Assignee: ${person}` }),
    ).toBeVisible();
  });

  // A word longer than the title column – an order number, a pasted address – breaks inside the
  // cell instead of widening the table (S1-13, §2.9), at the narrowest width of each layout.
  for (const { project, viewport } of [
    { project: 'tablet', viewport: NARROWEST_TABLET },
    { project: 'tablet', viewport: LARGE_TABLET },
    { project: 'desktop', viewport: null },
  ] as const) {
    test.describe(`on a ${viewport ? `${viewport.width} px ` : ''}${project}`, () => {
      if (viewport) test.use({ viewport });

      test('breaks a long word of a title instead of scrolling sideways', async ({
        page,
        baseURL,
      }, testInfo) => {
        test.skip(testInfo.project.name !== project, 'one device per width');
        const api = await teamApi(baseURL ?? '');
        try {
          const projectId = await projectIdOf(api, 'Customer portal');
          const word = `${crypto.randomUUID().replaceAll('-', '')}${'0123456789'.repeat(2)}`;
          await createTicket(api, projectId, `Order ${word} missing`);
          await page.goto(`/tickets?projectId=${projectId}&sort=createdAt&order=desc`);
          await expect(page.getByRole('link', { name: new RegExp(word) })).toBeVisible();
          expect(await horizontalOverflow(tableContainer(page)), 'the table scrolls sideways').toBe(
            0,
          );
        } finally {
          await api.dispose();
        }
      });
    });
  }

  // An unlabelled checkbox is a 24 px target with a mouse and a 44 px one with touch, so it meets
  // WCAG 2.5.8 by its size (#658): a press beside the box selects, on a card and in a row. In the
  // table the hit area of the select-all checkbox ends 4 px before the sort button of the next
  // header with every pointer, so a press on the first pixel of the button sorts.
  for (const { project, viewport } of [
    { project: 'phone', viewport: null },
    { project: 'tablet', viewport: NARROWEST_TABLET },
    { project: 'desktop', viewport: null },
  ] as const) {
    test.describe(`on a ${viewport ? `${viewport.width} px ` : ''}${project}`, () => {
      if (viewport) test.use({ viewport });

      test('selects a ticket beside its box and sorts from the edge of the sort button', async ({
        page,
      }, testInfo) => {
        test.skip(testInfo.project.name !== project, 'one device per width');
        const isTouch = project !== 'desktop';
        // Half of the hit area less the 16 px box: the last pixel of the hit area beside the box.
        const margin = isTouch ? 14 : 4;
        const press = (x: number, y: number) =>
          isTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
        await page.goto('/tickets?type=bug&priority=critical');
        const checkbox = page
          .getByRole('checkbox', { name: /^Select [A-Z][A-Z0-9]*-\d+$/ })
          .first();
        await expect(checkbox).not.toBeChecked();
        // A server-rendered checkbox ignores a press before the hydration, so it is repeated.
        await expect(async () => {
          const box = await checkbox.boundingBox();
          if (box === null) throw new Error('the checkbox is not laid out');
          if (!(await checkbox.isChecked())) {
            await press(box.x - margin + 0.5, box.y + box.height / 2);
          }
          await expect(checkbox).toBeChecked({ timeout: 2_000 });
        }).toPass();
        if (project === 'phone') return;

        // A press on the select-all checkbox would change the selection and leave the order. The
        // first pixel of the button: Playwright counts a `position` from inside the border, whose
        // width it reads with `parseInt` (1 px with a mouse, 0 for the 0.8 px WebKit draws on the
        // tablet), so the same width is taken off. An action of the locator resolves the box when
        // it presses, after the bulk-action bar has moved the header down.
        const button = page.locator('thead [data-slot=table-sort-button]').first();
        const border = await button.evaluate((node) => getComputedStyle(node).borderLeftWidth);
        const edge = { position: { x: -parseInt(border, 10), y: 8 } };
        await (isTouch ? button.tap(edge) : button.click(edge));
        await expect(page).toHaveURL(/[?&]sort=/);
      });
    });
  }

  test('lists a ticket changed by someone else as a conflict and keeps it selected', async ({
    page,
    baseURL,
  }, testInfo) => {
    const api = await teamApi(baseURL ?? '');
    try {
      const projectId = await projectIdOf(api, 'Customer portal');
      const suffix = `${testInfo.project.name} ${Date.now().toString(36)}`;
      const first = await createTicket(api, projectId, `Bulk E2E first ${suffix}`);
      const second = await createTicket(api, projectId, `Bulk E2E second ${suffix}`);
      await page.goto(`/tickets?projectId=${projectId}&sort=createdAt&order=desc`);
      const bar = page.getByRole('region', { name: 'Bulk actions' });
      // A server-rendered checkbox ignores a click before the hydration, so it is repeated.
      await expect(async () => {
        await page.getByRole('checkbox', { name: `Select ${first.identifier}` }).check();
        await page.getByRole('checkbox', { name: `Select ${second.identifier}` }).check();
        await expect(bar.getByText('2 selected')).toBeVisible({ timeout: 2_000 });
      }).toPass();

      // Someone else changes the second ticket after the list was read.
      const changed = await api.patch(`/api/v1/tickets/${second.id}`, {
        headers: { 'If-Match': `W/"${second.version}"` },
        data: { priority: 'high' },
      });
      expect(changed.status()).toBe(200);

      if ((page.viewportSize()?.width ?? 0) < TABLET_BREAKPOINT_PX) {
        await bar.getByRole('button', { name: 'Priority: Priority' }).click();
        await page.getByRole('radio', { name: 'Low' }).click();
      } else {
        await bar.getByRole('combobox', { name: 'Priority' }).click();
        await page.getByRole('option', { name: 'Low' }).click();
      }

      const result = page.getByRole('dialog', { name: '1 of 2 tickets updated' });
      await expect(result).toBeVisible();
      await expect(result.getByText(second.identifier)).toBeVisible();
      await expect(
        result.getByText('Changed by someone else – reload to see the latest version'),
      ).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
      // The footer's Close, before the dialog's own close button (also named Close) in the DOM.
      await result.getByRole('button', { name: 'Close' }).first().click();
      await expect(
        page.getByRole('checkbox', { name: `Select ${second.identifier}` }),
      ).toBeChecked();
      await expect(
        page.getByRole('checkbox', { name: `Select ${first.identifier}` }),
      ).not.toBeChecked();
    } finally {
      await api.dispose();
    }
  });
});

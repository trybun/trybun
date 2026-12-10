import { expect, request, type APIRequestContext } from '@playwright/test';
import { test } from './test.js';
import { seriousViolations } from './accessibility.js';
import { AppShellPage } from './pages/app-shell.page.js';
import { TicketPage } from './pages/ticket.page.js';
import { CUSTOMER_STORAGE_STATE, TEAM_STORAGE_STATE } from './storage-state.js';
import { expectOwnHitAreas, hitAreaSize } from './touch-targets.js';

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

// Comments and internal notes of S1-12 (§6.1) on phone, tablet and desktop, with axe (§13.4): the
// team's note is labelled and preselected, and it never reaches the portal.
test.describe('comments and internal notes', () => {
  test('a Developer adds an internal note and a public comment; the customer sees only the comment', async ({
    page,
    browser,
    baseURL,
  }, testInfo) => {
    const stamp = `${testInfo.project.name} ${Date.now()}`;
    const { identifier } = await customerTicket(baseURL ?? '', `Comments on ${stamp}`);
    const ticket = new TicketPage(page);
    const shell = new AppShellPage(page);
    await ticket.goto(identifier);
    const activity = ticket.activity;

    // The internal note is preselected (§6.1); the server-rendered form waits for the hydration.
    const note = activity.getByRole('radio', { name: 'Internal note' });
    await expect(note).toBeChecked();
    const field = activity.getByRole('textbox');
    await expect(async () => {
      await field.fill(`Root cause found ${stamp}`);
      await expect(field).toHaveValue(`Root cause found ${stamp}`, { timeout: 2_000 });
    }).toPass();
    await activity.getByRole('button', { name: 'Add internal note' }).click();
    const noteItem = activity
      .getByRole('listitem')
      .filter({ hasText: `Root cause found ${stamp}` });
    await expect(noteItem).toBeVisible();
    await expect(noteItem.getByText('Internal note')).toBeVisible();
    // The note shows before the ticket is read again (two requests since S1-13); until then the
    // submit button is disabled. The accessibility check waits for its fade back (#502).
    const submit = activity.getByRole('button', { name: 'Add internal note' });
    await expect(submit).toBeEnabled();
    expect(await seriousViolations(page)).toEqual([]);
    expect(await shell.horizontalOverflow()).toBe(0);

    await activity.getByRole('radio', { name: 'Public comment' }).click();
    await expect(activity.getByText('Visible to the requester')).toBeVisible();
    await field.fill(`We are on it ${stamp}`);
    await activity.getByRole('button', { name: 'Comment publicly' }).click();
    // The timeline item, as for the note: the comment shows a render before the form resets, and
    // until then the field in the same region holds the same text (#517).
    await expect(
      activity.getByRole('listitem').filter({ hasText: `We are on it ${stamp}` }),
    ).toBeVisible();
    // A new form starts empty, with the internal note again.
    await expect(field).toHaveValue('');
    await expect(note).toBeChecked();

    const customer = await browser.newContext({
      ...testInfo.project.use,
      storageState: CUSTOMER_STORAGE_STATE,
    });
    try {
      const portal = await customer.newPage();
      await portal.goto(`/portal/tickets/${identifier}`);
      const history = portal.getByRole('region', { name: 'History' });
      await expect(history.getByText(`We are on it ${stamp}`)).toBeVisible();
      await expect(portal.getByText(`Root cause found ${stamp}`)).toHaveCount(0);
      await expect(portal.getByText('Internal note')).toHaveCount(0);
      expect(await seriousViolations(portal)).toEqual([]);
    } finally {
      await customer.close();
    }
  });
});

/** A public comment of the Developer, edited `edits` times through the BFF, so it has revisions. */
async function editedComment(
  api: APIRequestContext,
  ticketId: string,
  text: string,
  edits: number,
): Promise<void> {
  const created = await api.post(`/api/v1/tickets/${ticketId}/comments`, {
    data: { kind: 'public', body: `${text} 0` },
  });
  expect(created.status()).toBe(201);
  let version = ((await created.json()) as { version: number }).version;
  const id = ((await created.json()) as { id: string }).id;
  for (let edit = 1; edit <= edits; edit++) {
    const edited = await api.patch(`/api/v1/comments/${id}`, {
      data: { body: `${text} ${edit}` },
      headers: { 'If-Match': `W/"${version}"` },
    });
    expect(edited.status()).toBe(200);
    version = ((await edited.json()) as { version: number }).version;
  }
}

// The revisions of a redaction are a list of labelled checkboxes. Each row is as high as a touch
// target on touch, so every box keeps its own 44 px hit area and a tap on a row toggles that row
// only – a redaction cannot be undone (#670).
test.describe('redaction', () => {
  test('keeps the hit areas of the revisions apart', async ({ page, baseURL }, testInfo) => {
    const stamp = `${testInfo.project.name} ${Date.now()}`;
    const ticket = await customerTicket(baseURL ?? '', `Redaction of ${stamp}`);
    const api = await request.newContext({
      baseURL,
      storageState: TEAM_STORAGE_STATE,
      extraHTTPHeaders: { Origin: new URL(baseURL ?? '').origin },
    });
    try {
      await editedComment(api, ticket.id, `Draft ${stamp}`, 3);
    } finally {
      await api.dispose();
    }

    const view = new TicketPage(page);
    await view.goto(ticket.identifier);
    const item = view.activity.getByRole('listitem').filter({ hasText: `Draft ${stamp} 3` });
    const dialog = page.getByRole('dialog');
    // The menu is server-rendered and opens only after the hydration.
    await expect(async () => {
      await item.getByRole('button', { name: 'Actions' }).click();
      await page.getByRole('menuitem', { name: 'Redact' }).click({ timeout: 1_000 });
    }).toPass();
    const revisions = dialog.getByRole('checkbox');
    await expect(revisions).toHaveCount(3);

    await expectOwnHitAreas(revisions, hitAreaSize(testInfo));

    // A tap on the label of a row toggles that row only.
    const states = async () => Promise.all((await revisions.all()).map((box) => box.isChecked()));
    const before = await states();
    await dialog
      .locator('[data-slot=field]')
      .filter({ has: page.getByRole('checkbox') })
      .nth(1)
      .locator('[data-slot=field-label]')
      .click();
    const after = await states();
    expect(after).toEqual(before.map((checked, index) => (index === 1 ? !checked : checked)));
  });
});

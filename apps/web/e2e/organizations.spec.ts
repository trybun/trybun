import { expect } from '@playwright/test';
import { failedResponse, test } from './test.js';
import { seriousViolations } from './accessibility.js';
import { expectFullContentWidth } from './content-width.js';
import { AppShellPage } from './pages/app-shell.page.js';
import { OrganizationsPage } from './pages/organizations.page.js';
import { ProjectsPage } from './pages/projects.page.js';
import { ADMIN_STORAGE_STATE } from './storage-state.js';
import { expectTouchTarget, minimumTargetSize } from './touch-targets.js';

/**
 * End users of the demo dataset outside the demo organization, one per device, so the tests of
 * the devices running in parallel never move one person between their organizations.
 */
const END_USERS: Readonly<Record<string, { email: string; name: string }>> = {
  phone: { email: 'cyra.twardowski7@customer.example.com', name: 'Cyra Twardowski' },
  tablet: { email: 'joanna.ga8yka@customer.example.com', name: 'Joanna Gałka' },
  desktop: { email: 'izaak_bia8ykowski79@customer.example.com', name: 'Izaak Białkowski' },
};

/** A member of the demo organization "Customer company". */
const MEMBER_OF_DEMO_ORGANIZATION = 'teodor_m8yynarczyk@customer.example.com';

test.describe('organizations of the Administrator', () => {
  test.use({ storageState: ADMIN_STORAGE_STATE });

  test('creates an organization, manages its domains and members, archives and deletes it', async ({
    page,
    expectBrowserErrors,
  }, testInfo) => {
    // A public mail domain is refused at its field (422), a member of another organization is
    // moved only after the confirmation (409).
    expectBrowserErrors(
      failedResponse(422, /^\/api\/v1\/organizations\/[\w-]+$/),
      failedResponse(409, /^\/api\/v1\/organizations\/[\w-]+\/members$/),
    );
    // The whole life of an organization in one flow: longer than the default 30 seconds on a busy
    // runner.
    test.slow();
    const organizations = new OrganizationsPage(page);
    const stamp = `${testInfo.project.name}-${Date.now().toString(36)}`;
    const name = `E2E ${stamp}`;
    const endUser = END_USERS[testInfo.project.name] ?? END_USERS.desktop!;
    await organizations.goto();

    await organizations.create(name, `e2e-${stamp}.example.org`);

    await expect(page).toHaveURL(/\/admin\/organizations\/[\da-f-]+$/);
    await expect(organizations.heading).toHaveText(name);
    // The new organization opens with the focus on its name, under the h1 of the panel (A5).
    await expect(organizations.heading).toBeFocused();
    await expect(
      organizations.domains.getByText(`e2e-${stamp}.example.org`, { exact: true }),
    ).toBeVisible();

    // A public mail domain is rejected at the field.
    await organizations.addDomain('gmail.com');
    await expect(
      // At the field of its section; an error toast may repeat the message.
      organizations.domains.getByText('Public mail domains such as gmail.com cannot be added.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(organizations.domainField).toHaveAttribute('aria-invalid', 'true');
    await organizations.addDomain(`shop.e2e-${stamp}.example.org`);
    // The domain is listed in its section, and the focus stays in the field for the next one
    // (open question 3 of the situation map).
    await expect(
      organizations.domains.getByText(`shop.e2e-${stamp}.example.org`, { exact: true }),
    ).toBeVisible();
    await expect(organizations.domainField).toBeFocused();
    // A removed row gives the focus to the same control of another row, never to <body> (#775).
    await page.getByRole('button', { name: `Remove shop.e2e-${stamp}.example.org` }).focus();
    await page.keyboard.press('Enter');
    await expect(
      organizations.domains.getByText(`shop.e2e-${stamp}.example.org`, { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: `Remove e2e-${stamp}.example.org` }),
    ).toBeFocused();
    // Removing a domain restores everything when undone, so it offers Undo (B1, ADR 0028), which
    // adds it back and says so.
    await organizations.undo(`shop.e2e-${stamp}.example.org removed`).click();
    await expect(
      organizations.domains.getByText(`shop.e2e-${stamp}.example.org`, { exact: true }),
    ).toBeVisible();
    await expect(page.locator('[data-slot="announcer"]')).toHaveText(
      `shop.e2e-${stamp}.example.org restored`,
    );

    await page.getByLabel('Project', { exact: true }).click();
    await page.getByRole('option', { name: /Customer portal/ }).click();
    await page.getByRole('button', { name: 'Add project' }).click();
    await expect(page.getByRole('button', { name: 'Remove Customer portal' })).toBeVisible();

    await organizations.addMember(endUser.email);
    await expect(organizations.members.filter({ hasText: endUser.name })).toBeVisible();

    // Removing is confirmed, naming the loss (B2, ADR 0028); the person can be added again.
    await page.getByRole('button', { name: `Remove ${endUser.name}` }).click();
    const removal = page.getByRole('alertdialog', { name: /from the organization\?$/ });
    await expect(removal).toContainText('loses access to the organization');
    await removal.getByRole('button', { name: 'Remove member' }).click();
    await expect(organizations.members).toHaveCount(0);
    await organizations.addMember(endUser.email);
    await expect(organizations.members.filter({ hasText: endUser.name })).toBeVisible();

    // A member of another organization is moved only after the confirmation.
    await organizations.addMember(MEMBER_OF_DEMO_ORGANIZATION);
    const move = page.getByRole('alertdialog', { name: /^Move / });
    await expect(move).toContainText('Moving them changes which tickets they can see.');
    await move.getByRole('button', { name: 'Cancel' }).click();
    await expect(organizations.members).toHaveCount(1);

    // Archiving is confirmed, naming the revoked invitations (B2), and gives the focus to its
    // counterpart, Unarchive in the banner (§18 situation map, C).
    await page.getByRole('button', { name: 'Archive organization' }).click();
    const archiving = page.getByRole('alertdialog', { name: `Archive ${name}?` });
    await expect(archiving).toContainText('pending invitations');
    await archiving.getByRole('button', { name: 'Archive organization' }).click();
    await expect(organizations.archivedBanner).toBeVisible();
    await expect(organizations.emailField).toHaveCount(0);
    const unarchive = organizations.archivedBanner.getByRole('button', {
      name: 'Unarchive organization',
    });
    await expect(unarchive).toBeFocused();
    await unarchive.click();
    await expect(organizations.archivedBanner).toBeHidden();
    // The banner and its button have left: the focus is on the page's heading (#775).
    await expect(organizations.heading).toBeFocused();

    // Deleting keeps the account of the member, who can join another organization again; the
    // name is typed first (B4).
    await page.getByRole('button', { name: 'Delete organization' }).click();
    const deletion = page.getByRole('alertdialog', { name: `Delete ${name}?` });
    await deletion.getByRole('textbox', { name: `Type ${name} to confirm` }).fill(name);
    await deletion.getByRole('button', { name: 'Delete organization' }).click();
    await expect(page).toHaveURL('/admin/organizations');
    await expect(organizations.organization(name)).toHaveCount(0);
    // The list says the deletion in a banner that has the focus, not a toast (A6).
    const banner = page.locator('[data-arrival-banner]');
    await expect(banner).toHaveText(`Organization ${name} deleted`);
    await expect(banner).toBeFocused();
    // Gone with the next navigation, and not shown again on reload.
    await page.reload();
    await expect(banner).toHaveCount(0);
  });

  test('shows the organizations with access in the project settings', async ({ page }) => {
    const organizations = new OrganizationsPage(page);
    const projects = new ProjectsPage(page);
    await projects.goto();
    await projects.openSettings('Customer portal');

    const section = page.getByRole('region', { name: 'Organizations with access' });
    await section.getByRole('link', { name: /Customer company/ }).click();

    await expect(organizations.heading).toHaveText('Customer company');
  });

  test('passes axe, fits the viewport and has touch targets', async ({ page }, testInfo) => {
    const organizations = new OrganizationsPage(page);
    const shell = new AppShellPage(page);
    await organizations.goto();
    await expect(organizations.organization('Customer company')).toBeVisible();

    expect(await seriousViolations(page)).toEqual([]);
    expect(await shell.horizontalOverflow()).toBe(0);
    await expectFullContentWidth(organizations.organization('Customer company'), testInfo);
    await expectTouchTarget(organizations.organization('Customer company'), 44);
    await expectTouchTarget(
      organizations.stateTabs.getByRole('tab', { name: 'Archived' }),
      minimumTargetSize(testInfo),
    );
    await expectTouchTarget(organizations.newOrganization, minimumTargetSize(testInfo));

    await organizations.openOrganization('Customer company');
    await expect(organizations.heading).toHaveText('Customer company');
    await expect(organizations.members).toHaveCount(8);
    expect(await seriousViolations(page)).toEqual([]);
    expect(await shell.horizontalOverflow()).toBe(0);
    await expectTouchTarget(
      page.getByRole('button', { name: 'Add member' }),
      minimumTargetSize(testInfo),
    );
    await expectTouchTarget(
      page.getByRole('button', { name: 'Remove customer.example.com' }),
      minimumTargetSize(testInfo),
    );
  });

  test('keeps an organization with tickets', async ({ page }) => {
    const organizations = new OrganizationsPage(page);
    await organizations.goto();
    await organizations.openOrganization('Customer company');
    await expect(organizations.heading).toHaveText('Customer company');

    await expect(page.getByRole('button', { name: 'Delete organization' })).toBeDisabled();
    await expect(
      page.getByText(
        'Organizations with tickets cannot be deleted. Archive the organization instead.',
      ),
    ).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('is reached from the sections of the Administrator panel', async ({ page }) => {
    await page.goto('/admin');

    await page
      .getByRole('navigation', { name: 'Sections of the Administrator panel' })
      .getByRole('link', { name: 'Organizations' })
      .click();

    await expect(page).toHaveURL('/admin/organizations');
  });
});

test.describe('organizations of a Developer', () => {
  test('are not found', async ({ page, expectBrowserErrors }) => {
    expectBrowserErrors(failedResponse(404, '/admin/organizations'));
    const response = await page.goto('/admin/organizations');

    expect(response?.status()).toBe(404);
  });
});

import { expect } from '@playwright/test';
import { test } from './test.js';
import { seriousViolations } from './accessibility.js';
import { expectFullContentWidth } from './content-width.js';
import { AppShellPage } from './pages/app-shell.page.js';
import { ProjectsPage } from './pages/projects.page.js';
import { ADMIN_STORAGE_STATE } from './storage-state.js';
import { expectTouchTarget, minimumTargetSize } from './touch-targets.js';

/** A key of the pattern of §3.1, unique for each test run and device. */
function uniqueKey(project: string): string {
  return `E${project[0]?.toUpperCase() ?? 'X'}${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

test.describe('projects of the Administrator', () => {
  test.use({ storageState: ADMIN_STORAGE_STATE });

  test('creates a project, adds a member, archives, unarchives and deletes it', async ({
    page,
  }, testInfo) => {
    const projects = new ProjectsPage(page);
    const key = uniqueKey(testInfo.project.name);
    const name = `E2E ${testInfo.project.name} ${key}`;
    await projects.goto();

    await projects.create(name, key);

    await expect(page).toHaveURL(/\/projects\/[\da-f-]+\/settings\?tab=members$/);
    await expect(projects.heading).toHaveText(name);
    // The new project opens with the focus on its heading (A5).
    await expect(projects.heading).toBeFocused();
    await expect(projects.settingsTab('Members')).toHaveAttribute('aria-selected', 'true');
    await projects.addMember('Nina', 'Nina Newcomer');
    await expect(page.getByRole('main').getByText('Nina Newcomer')).toBeVisible();

    // Removing the only member through its confirmation (a Base UI dialog) leaves no list: the focus
    // goes to the heading of Members, not to <body> or an older control (#775).
    await page.getByRole('button', { name: 'Remove Nina Newcomer' }).click();
    await page
      .getByRole('alertdialog', { name: 'Remove Nina Newcomer from the project?' })
      .getByRole('button', { name: 'Remove member' })
      .click();
    await expect(page.getByRole('main').getByText('Nina Newcomer')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Members', exact: true })).toBeFocused();
    await projects.addMember('Nina', 'Nina Newcomer');
    await expect(page.getByRole('main').getByText('Nina Newcomer')).toBeVisible();

    // Archiving is confirmed, naming the revoked invitations (B2), and gives the focus to its
    // counterpart, Unarchive in the banner (§18 situation map, C).
    await projects.settingsTab('Danger zone').click();
    await page.getByRole('button', { name: 'Archive project' }).click();
    const archiving = page.getByRole('alertdialog', { name: /^Archive .*\?$/ });
    await expect(archiving).toContainText('pending invitations');
    await archiving.getByRole('button', { name: 'Archive project' }).click();
    await expect(projects.archivedBanner).toBeVisible();
    const unarchive = projects.archivedBanner.getByRole('button', { name: 'Unarchive project' });
    await expect(unarchive).toBeFocused();
    await unarchive.click();
    await expect(projects.archivedBanner).toBeHidden();
    // The banner has left: the focus is on the page's heading (§18 situation map, C).
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

    // Deleting leaves the page: the list says it in a banner that has the focus, not a toast (A6).
    await page.getByRole('button', { name: 'Delete project' }).click();
    const deletion = page.getByRole('alertdialog', { name: `Delete ${name}?` });
    await deletion.getByRole('textbox', { name: `Type ${key} to confirm` }).fill(key);
    await deletion.getByRole('button', { name: 'Delete project' }).click();
    await expect(page).toHaveURL('/projects');
    const banner = page.locator('[data-arrival-banner]');
    await expect(banner).toHaveText(`Project ${name} deleted`);
    await expect(banner).toBeFocused();
  });

  test('freezes the key and keeps a project with tickets (§3.1)', async ({ page }) => {
    const projects = new ProjectsPage(page);
    await projects.goto();
    await projects.openSettings('Customer portal');

    await expect(page.getByLabel('Key')).toHaveAttribute('readonly', '');
    await expect(
      page.getByText(
        'The key cannot be changed after the first ticket, because it is part of ticket identifiers.',
      ),
    ).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);

    await projects.settingsTab('Danger zone').click();
    await expect(page.getByRole('button', { name: 'Delete project' })).toBeDisabled();
    await expect(
      page.getByText('Projects with tickets cannot be deleted. Archive the project instead.'),
    ).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('suggests the key from the name', async ({ page }) => {
    const projects = new ProjectsPage(page);
    await projects.goto();
    const dialog = await projects.openNewProject();

    // The initials of the words: `self-service` counts as two.
    await dialog.getByLabel('Name').fill('Customer self-service');

    await expect(dialog.getByLabel('Key')).toHaveValue('CSS');
  });

  test('passes axe, fits the viewport and has touch targets', async ({ page }, testInfo) => {
    const projects = new ProjectsPage(page);
    const shell = new AppShellPage(page);
    await projects.goto();
    await expect(projects.project('Customer portal')).toBeVisible();

    expect(await seriousViolations(page)).toEqual([]);
    expect(await shell.horizontalOverflow()).toBe(0);
    await expectFullContentWidth(projects.project('Customer portal'), testInfo);
    await expectTouchTarget(projects.project('Customer portal'), 44);
    await expectTouchTarget(
      projects.stateTabs.getByRole('tab', { name: 'Archived' }),
      minimumTargetSize(testInfo),
    );

    await projects.openSettings('Customer portal');
    expect(await seriousViolations(page)).toEqual([]);
    expect(await shell.horizontalOverflow()).toBe(0);
    await expectTouchTarget(projects.settingsTab('Members'), minimumTargetSize(testInfo));
  });
});

test.describe('projects of a Developer', () => {
  test('lists the own projects and shows no action the Developer may not perform', async ({
    page,
  }) => {
    const projects = new ProjectsPage(page);
    await projects.goto();

    await expect(projects.heading).toHaveText('Projects');
    await expect(projects.newProject).toHaveCount(0);
    await expect(projects.project('Customer portal')).toContainText('Developer');
    await projects.stateTabs.getByRole('tab', { name: 'Archived' }).click();
    await expect(page).toHaveURL('/projects?state=archived');
    await expect(projects.project('Legacy intranet')).toBeVisible();

    await projects.goto();
    await projects.openSettings('Customer portal');

    await expect(page.getByLabel('Name')).toHaveAttribute('readonly', '');
    await expect(page.getByRole('switch', { name: 'Resolution confirmation' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
    await expect(projects.settingsTab('Danger zone')).toHaveCount(0);
    await projects.settingsTab('Members').click();
    await expect(page.getByRole('main').getByText('Marek Manager')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add member' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
  });

  test('is reached from the navigation of every device', async ({ page }) => {
    const shell = new AppShellPage(page);
    await shell.goto();

    const links = page.getByRole('link', { name: 'Projects' });
    await links.filter({ visible: true }).first().click();

    await expect(page).toHaveURL('/projects');
  });
});

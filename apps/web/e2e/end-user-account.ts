import { expect, request } from '@playwright/test';
import { ADMIN_STORAGE_STATE } from './storage-state.js';

/** A password the policy of the realm accepts: 15+ characters, not a common one (§7.4). */
export const END_USER_PASSWORD = 'violet-harbour-lantern-42';

/** The headers of a BFF request of the E2E: the origin check of the BFF needs `Origin` (§14.4). */
const originOf = (baseURL: string) => ({ Origin: new URL(baseURL).origin });

/**
 * Invites each address to the Customer portal project as an end user through the BFF (§14.4), as
 * the Administrator: an invited account with one pending invitation each (§7.4). Returns the
 * invitation links, in the order of the addresses.
 */
export async function inviteEndUsers(
  baseURL: string,
  emails: readonly string[],
): Promise<string[]> {
  const admin = await request.newContext({
    baseURL,
    storageState: ADMIN_STORAGE_STATE,
    extraHTTPHeaders: originOf(baseURL),
  });
  try {
    const projects = await admin.get('/api/v1/projects', {
      params: { state: 'active', query: 'Customer portal' },
    });
    expect(projects.status()).toBe(200);
    const { items } = (await projects.json()) as { items: { id: string; name: string }[] };
    const project = items.find(({ name }) => name === 'Customer portal');
    expect(project, 'Customer portal').toBeDefined();
    const links: string[] = [];
    for (const email of emails) {
      const created = await admin.post('/api/v1/invitations', {
        data: { email, target: { type: 'project', projectId: project?.id, role: 'end_user' } },
      });
      expect(created.status(), email).toBe(201);
      links.push(((await created.json()) as { link: string }).link);
    }
    return links;
  } finally {
    await admin.dispose();
  }
}

/**
 * A new end user of the Customer portal project with the given language, created the way the
 * product creates one (§7.4): the Administrator invites the address and the invitation is accepted
 * with a password. For tests that must not touch a seeded account, such as a password reset
 * (#685). Returns the address.
 */
export async function createEndUser(
  baseURL: string,
  { language, label }: { language: 'en' | 'pl'; label: string },
): Promise<string> {
  const email = `e2e-${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}@example.org`;
  const [link = ''] = await inviteEndUsers(baseURL, [email]);
  const visitor = await request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
    extraHTTPHeaders: originOf(baseURL),
  });
  try {
    const token = new URLSearchParams(new URL(link).hash.slice(1)).get('token');
    const accepted = await visitor.post('/api/v1/invitations/acceptance', {
      data: {
        method: 'password',
        token,
        firstName: 'Ewa',
        lastName: 'Testowa',
        password: END_USER_PASSWORD,
        language,
      },
    });
    expect(accepted.status(), `acceptance of ${email}`).toBe(200);
    return email;
  } finally {
    await visitor.dispose();
  }
}

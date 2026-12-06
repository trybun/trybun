import { expect, request } from '@playwright/test';
import { ADMIN_STORAGE_STATE } from './storage-state.js';

/** A password the policy of the realm accepts: 15+ characters, not a common one (§7.4). */
export const END_USER_PASSWORD = 'violet-harbour-lantern-42';

/**
 * A new end user of the Customer portal project with the given language, created the way the
 * product creates one (§7.4): the Administrator invites the address through the BFF and the
 * invitation is accepted with a password. For tests that must not touch a seeded account, such as
 * a password reset (#685). Returns the address.
 */
export async function createEndUser(
  baseURL: string,
  { language, label }: { language: 'en' | 'pl'; label: string },
): Promise<string> {
  const email = `e2e-${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}@example.org`;
  const headers = { Origin: new URL(baseURL).origin };
  const admin = await request.newContext({
    baseURL,
    storageState: ADMIN_STORAGE_STATE,
    extraHTTPHeaders: headers,
  });
  const visitor = await request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
    extraHTTPHeaders: headers,
  });
  try {
    const projects = await admin.get('/api/v1/projects', {
      params: { state: 'active', query: 'Customer portal' },
    });
    expect(projects.status()).toBe(200);
    const { items } = (await projects.json()) as { items: { id: string; name: string }[] };
    const project = items.find(({ name }) => name === 'Customer portal');
    expect(project, 'Customer portal').toBeDefined();
    const created = await admin.post('/api/v1/invitations', {
      data: { email, target: { type: 'project', projectId: project?.id, role: 'end_user' } },
    });
    expect(created.status(), email).toBe(201);
    const { link } = (await created.json()) as { link: string };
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
    await Promise.all([admin.dispose(), visitor.dispose()]);
  }
}

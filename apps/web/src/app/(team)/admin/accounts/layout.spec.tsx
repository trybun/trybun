import { CATALOGUES } from '@trybun/i18n/catalogues';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({ getMessages: () => Promise.resolve(CATALOGUES.pl) }));

const { default: AccountsLayout } = await import('./layout.js');

type Layout = ReactElement<{ messages: Record<string, unknown>; children: ReactElement[] }>;

describe('AccountsLayout', () => {
  it('renders the page alone: the toast region is the shell’s (#425)', async () => {
    const element = (await AccountsLayout({ children: <h2>Accounts</h2> })) as Layout;

    expect(element.props.children).toMatchObject({ type: 'h2' });
  });

  it('passes the texts of the accounts, their invitations and the panel to the browser', async () => {
    const element = (await AccountsLayout({ children: <h2>Accounts</h2> })) as Layout;

    expect(element.props.messages).toMatchObject({
      users: CATALOGUES.pl.users,
      invitations: CATALOGUES.pl.invitations,
      administration: CATALOGUES.pl.administration,
      errors: CATALOGUES.pl.errors,
    });
    expect(Object.keys(element.props.messages)).not.toContain('organizations');
  });
});

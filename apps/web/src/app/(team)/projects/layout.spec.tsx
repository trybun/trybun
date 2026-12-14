import { CATALOGUES } from '@trybun/i18n/catalogues';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({ getMessages: () => Promise.resolve(CATALOGUES.pl) }));

const { default: ProjectsLayout } = await import('./layout.js');

type Layout = ReactElement<{ messages: Record<string, unknown>; children: ReactElement[] }>;

describe('ProjectsLayout', () => {
  it('renders the page alone: the toast region is the shell’s (#425)', async () => {
    const element = (await ProjectsLayout({ children: <h1>Projects</h1> })) as Layout;

    expect(element.props.children).toMatchObject({ type: 'h1' });
  });

  it('passes the texts of the project views to the browser', async () => {
    const element = (await ProjectsLayout({ children: <h1>Projects</h1> })) as Layout;

    expect(element.props.messages).toMatchObject({
      projects: CATALOGUES.pl.projects,
      errors: CATALOGUES.pl.errors,
      appShell: CATALOGUES.pl.appShell,
    });
  });
});

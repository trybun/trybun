// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { TEAM_TICKET_VIEW_LAYOUT } from '../../tickets/ticket-view-layout.js';
import {
  DetailSkeleton,
  FormSkeleton,
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
  RecordHeaderSkeleton,
  TabsSkeleton,
} from './page-skeleton.js';

afterEach(cleanup);

function renderIn(children: ReactNode, locale: 'en' | 'pl' = 'en') {
  return render(<TestIntlProvider locale={locale}>{children}</TestIntlProvider>);
}

/** The decorative shapes of the rendered skeleton. */
function shapes(container: HTMLElement): Element[] {
  return [...container.querySelectorAll('[data-slot="skeleton"]')];
}

describe('PageSkeleton', () => {
  it('says the page is loading in one static text, without a live region or busy state', () => {
    const { container } = renderIn(
      <PageSkeleton>
        <ListSkeleton rows={3} />
      </PageSkeleton>,
    );

    expect(screen.getByText('Loading the page…')).toBeTruthy();
    expect(container.querySelector('[role="status"], [role="alert"], [aria-live]')).toBeNull();
    expect(container.querySelector('[aria-busy]')).toBeNull();
    expect(shapes(container)).toHaveLength(3);
    for (const shape of shapes(container)) {
      expect(shape.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('says it in Polish', () => {
    renderIn(
      <PageSkeleton>
        <DetailSkeleton />
      </PageSkeleton>,
      'pl',
    );

    expect(screen.getByText('Wczytywanie strony…')).toBeTruthy();
  });
});

describe('PageSkeletonHeader', () => {
  it('is the real heading of the page when its title is a fixed text', () => {
    renderIn(<PageSkeletonHeader title="Projects" />);

    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeTruthy();
  });

  it('continues the outline under the heading of the Administrator panel', () => {
    renderIn(<PageSkeletonHeader title="Accounts" description="People" headingLevel={2} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Accounts' })).toBeTruthy();
    expect(screen.getByText('People')).toBeTruthy();
  });

  it('holds a line in place of a description the page reads, as a section header does', () => {
    const { container } = renderIn(
      <PageSkeletonHeader title="Getting started" headingLevel={2} pendingDescription />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Getting started' })).toBeTruthy();
    expect(shapes(container)).toHaveLength(1);
  });

  // The action of Accounts and Organizations comes with the page, for every person who opens it.
  it('keeps an invisible space where the action appears, without drawing the action', () => {
    const { container } = renderIn(<PageSkeletonHeader title="Accounts" actionReserved />);

    const space = container.querySelector('[data-slot="action-space"]');
    expect(space?.getAttribute('aria-hidden')).toBe('true');
    expect(space?.className).toContain('h-control');
    expect(shapes(container)).toHaveLength(0);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();

    expect(
      renderIn(<PageSkeletonHeader title="Projects" />).container.querySelector(
        '[data-slot="action-space"]',
      ),
    ).toBeNull();
  });
});

describe('RecordHeaderSkeleton', () => {
  it('is decorative lines when the title is the name of a record', () => {
    const { container } = renderIn(<RecordHeaderSkeleton />);

    expect(screen.queryByRole('heading')).toBeNull();
    expect(shapes(container)).toHaveLength(1);
  });

  it('adds the lines above and under the title', () => {
    expect(shapes(renderIn(<RecordHeaderSkeleton before={2} after={1} />).container)).toHaveLength(
      4,
    );
  });
});

describe('the shapes of a page', () => {
  it('gives a list its rows and, when it has them, the bar of its tabs or filters', () => {
    expect(shapes(renderIn(<ListSkeleton rows={4} />).container)).toHaveLength(4);
    cleanup();

    // Two tab labels.
    expect(shapes(renderIn(<ListSkeleton rows={4} controls="tabs" />).container)).toHaveLength(6);
    cleanup();

    // Three fields of a label and a control.
    expect(shapes(renderIn(<ListSkeleton rows={4} controls="filters" />).container)).toHaveLength(
      10,
    );
    cleanup();

    // The select of a phone, four view tabs and two filters.
    expect(shapes(renderIn(<ListSkeleton rows={4} controls="views" />).container)).toHaveLength(11);
  });

  it('gives Getting started cards taller than rows', () => {
    const { container } = renderIn(<ListSkeleton rows={2} row="card" />);

    expect(shapes(container).map((shape) => shape.className)).toEqual([
      expect.stringContaining('h-28'),
      expect.stringContaining('h-28'),
    ]);
  });

  it('draws a row of tabs on the line under it', () => {
    expect(shapes(renderIn(<TabsSkeleton tabs={3} />).container)).toHaveLength(3);
  });

  it('gives a record the panel of its fields only when it has one', () => {
    const plain = renderIn(<DetailSkeleton />).container;
    const plainCount = shapes(plain).length;
    cleanup();

    const aside = renderIn(<DetailSkeleton aside />).container;
    expect(shapes(aside)).toHaveLength(plainCount + 1);
    // In the layout of the ticket view itself, so the two keep matching (Rule 6).
    expect((aside.firstElementChild as HTMLElement).className).toBe(TEAM_TICKET_VIEW_LAYOUT.grid);
  });

  it('gives a form a label and a control per field, and the box of its editor', () => {
    expect(shapes(renderIn(<FormSkeleton fields={2} />).container)).toHaveLength(6);
    cleanup();

    expect(shapes(renderIn(<FormSkeleton fields={2} editor={false} />).container)).toHaveLength(4);
    cleanup();

    expect(shapes(renderIn(<FormSkeleton fields={1} fieldsAfter={2} />).container)).toHaveLength(8);
  });

  it('draws no action, which depends on permissions the page has not read', () => {
    renderIn(
      <PageSkeleton>
        <PageSkeletonHeader title="Projects" />
        <ListSkeleton controls="filters" />
        <FormSkeleton />
      </PageSkeleton>,
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import {
  DetailSkeleton,
  FormSkeleton,
  ListSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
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

  it('is a decorative line when the title is the name of a record', () => {
    const { container } = renderIn(<PageSkeletonHeader />);

    expect(screen.queryByRole('heading')).toBeNull();
    expect(shapes(container)).toHaveLength(1);
  });
});

describe('the shapes of a page', () => {
  it('gives a list its rows and, when it has them, the bar of its tabs or filters', () => {
    const plain = renderIn(<ListSkeleton rows={4} />);
    expect(shapes(plain.container)).toHaveLength(4);
    cleanup();

    const withControls = renderIn(<ListSkeleton rows={4} controls />);
    expect(shapes(withControls.container)).toHaveLength(7);
  });

  it('gives a record the panel of its fields only when it has one', () => {
    const plain = renderIn(<DetailSkeleton />).container;
    const plainCount = shapes(plain).length;
    cleanup();

    expect(shapes(renderIn(<DetailSkeleton aside />).container)).toHaveLength(plainCount + 1);
  });

  it('gives a form a label and a control per field, and the box of its editor', () => {
    expect(shapes(renderIn(<FormSkeleton fields={2} />).container)).toHaveLength(6);
    cleanup();

    expect(shapes(renderIn(<FormSkeleton fields={2} editor={false} />).container)).toHaveLength(4);
  });

  it('draws no action, which depends on permissions the page has not read', () => {
    renderIn(
      <PageSkeleton>
        <PageSkeletonHeader title="Projects" />
        <ListSkeleton controls />
        <FormSkeleton />
      </PageSkeleton>,
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });
});

import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TestIntlProvider } from '../../../../test/dom/intl.js';

vi.mock('next/navigation.js', () => ({ usePathname: () => '/' }));
// Outside the App Router of Next.js: a plain link.
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));

const { HelpMenu } = await import('./help-menu.js');

function renderMenu(locale: 'en' | 'pl' = 'en') {
  return renderToStaticMarkup(
    <TestIntlProvider locale={locale}>
      <HelpMenu views={{ '/': 'team/tutorials/getting-started' }} />
    </TestIntlProvider>,
  );
}

// The items of the open menu are checked by the E2E tests (e2e/help.spec.ts).
describe('HelpMenu', () => {
  it.each([
    ['en', 'Help'],
    ['pl', 'Pomoc'],
  ] as const)(
    'opens from a labelled button, the target of the product tours (%s)',
    (locale, label) => {
      expect(renderMenu(locale)).toMatch(
        new RegExp(`<button[^>]*aria-label="${label}"[^>]*data-tour="app-header-help"`),
      );
    },
  );

  it('draws its icon in the size of the header icons, balanced with the avatar (#178)', () => {
    expect(renderMenu()).toMatch(/<svg[^>]*class="[^"]*\bsize-icon-bar\b[^"]*"/);
  });
});

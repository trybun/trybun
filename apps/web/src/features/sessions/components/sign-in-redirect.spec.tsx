import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SignInRedirect } from './sign-in-redirect.js';
import { TestIntlProvider } from '../../../../test/dom/intl.js';

vi.mock('next-auth/react', () => ({ signIn: vi.fn() }));

describe('SignInRedirect', () => {
  it.each([
    ['en', 'Redirecting to the sign-in…'],
    ['pl', 'Przekierowanie do logowania…'],
  ] as const)('announces the redirect in %s', (locale, text) => {
    const html = renderToStaticMarkup(
      <TestIntlProvider locale={locale}>
        <SignInRedirect callbackUrl="/" />
      </TestIntlProvider>,
    );

    expect(html).toMatch(
      new RegExp(`^<main class="p-4"><p [^>]*role="status"[^>]*>${text}</p></main>$`),
    );
  });
});

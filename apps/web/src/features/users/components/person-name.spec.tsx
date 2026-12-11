// The name of a person (§7.4, question 12 of the design-system patterns, #727).
import { CATALOGUES } from '@trybun/i18n/catalogues';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TestIntlProvider } from '../../../../test/dom/intl.js';
import { PersonName, type PersonNameSubject, usePersonName } from './person-name.js';

function render(person: PersonNameSubject | null, locale: 'en' | 'pl' = 'en'): string {
  return renderToStaticMarkup(
    <TestIntlProvider locale={locale}>
      <PersonName person={person} />
    </TestIntlProvider>,
  );
}

const personName = CATALOGUES.en.personNames;

describe('PersonName', () => {
  it.each([
    ['a person with a name', { displayName: 'Anna Nowak', isAnonymized: false }, 'Anna Nowak'],
    [
      'an anonymized account, never by a name left behind',
      { displayName: 'Anna Nowak', isAnonymized: true, githubLogin: 'anowak' },
      personName.deleted,
    ],
    [
      'an anonymized account of a record by its state',
      { displayName: null, state: 'anonymized', email: null },
      personName.deleted,
    ],
    [
      'a living account without a name by its GitHub login, not as deleted',
      { displayName: null, isAnonymized: false, githubLogin: 'anowak' },
      '@anowak',
    ],
    [
      'an invited account of a record by its address',
      { displayName: null, state: 'invited', email: 'anna@example.com' },
      'anna@example.com',
    ],
    [
      'a person without a name or an identifier the reader may see',
      { displayName: null, isAnonymized: false, githubLogin: null },
      personName.noName,
    ],
    [
      "a person's snapshot without the state of the account",
      { displayName: null },
      personName.noName,
    ],
    ['a person the identity rule hides (§5.4)', null, personName.customer],
  ] as const)('names %s', (_case, person, expected) => {
    expect(render(person)).toBe(expected);
  });

  it('gives a mention the login without its @, which the mention adds', () => {
    function Mention() {
      const personName = usePersonName({ isMention: true });
      return <>{personName({ displayName: null, githubLogin: 'anowak' })}</>;
    }
    expect(
      renderToStaticMarkup(
        <TestIntlProvider locale="en">
          <Mention />
        </TestIntlProvider>,
      ),
    ).toBe('anowak');
  });

  it('prefers the GitHub login to the address', () => {
    expect(render({ displayName: null, githubLogin: 'anowak', email: 'anna@example.com' })).toBe(
      '@anowak',
    );
  });

  it.each([
    [{ displayName: null, isAnonymized: true }, 'Usunięty użytkownik'],
    [{ displayName: null, isAnonymized: false }, 'Jeszcze bez nazwy'],
    [null, 'Klient'],
  ] as const)('speaks Polish: %j', (person, expected) => {
    expect(render(person, 'pl')).toBe(expected);
  });
});

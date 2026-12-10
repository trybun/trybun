// A person in a response (§5.4, §7.4, #727).
import type { UserKind, UserState } from '@trybun/contracts/users';
import { describe, expect, it } from 'vitest';
import type { UserPrincipal } from '../../platform/authentication/principal.js';
import { personReference } from './visible-person.js';

function principal(userKind: UserKind): UserPrincipal {
  return { kind: 'user', userId: '0199a3f0-0000-7000-8000-000000000001', userKind, isAdmin: false };
}

function person(kind: UserKind, state: UserState, displayName: string | null = null) {
  return {
    id: '0199a3f0-0000-7000-8000-000000000002',
    displayName,
    kind,
    state,
    githubLogin: 'anna',
  };
}

describe('personReference', () => {
  it.each([
    ['an active account', 'active', false],
    ['an invited account', 'invited', false],
    ['a deactivated account', 'deactivated', false],
    ['an anonymized account', 'anonymized', true],
  ] as const)('tells only whether %s is anonymized', (_case, state, isAnonymized) => {
    const reference = personReference(principal('team'), person('team', state));
    expect(reference.isAnonymized).toBe(isAnonymized);
    expect(reference).not.toHaveProperty('state');
  });

  it('keeps a missing name missing: no name is not an anonymized account', () => {
    expect(personReference(principal('team'), person('team', 'active'))).toEqual({
      id: '0199a3f0-0000-7000-8000-000000000002',
      displayName: null,
      isAnonymized: false,
      githubLogin: 'anna',
    });
  });

  it.each([
    ['a team member gets the login of a team account', 'team', 'team', 'anna'],
    ['an end user never gets the login of a team account', 'end_user', 'team', null],
    ['a team member gets no login of an end user', 'team', 'end_user', null],
  ] as const)('%s', (_case, viewerKind, personKind, githubLogin) => {
    expect(
      personReference(principal(viewerKind), person(personKind, 'active', 'Anna')).githubLogin,
    ).toBe(githubLogin);
  });
});

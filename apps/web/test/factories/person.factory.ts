import type { PersonReference } from '@trybun/contracts/users';

/**
 * A person as a response of the API names them (§5.4, #727) for component tests: by default a
 * living team member with a name, whose GitHub login the reader does not get.
 */
export function personReference(overrides: Partial<PersonReference> = {}): PersonReference {
  return {
    id: '0199a3f0-0000-7000-8000-000000000031',
    displayName: 'Anna',
    isAnonymized: false,
    githubLogin: null,
    ...overrides,
  };
}

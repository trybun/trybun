import type { PersonReference } from '@trybun/contracts/users';
import type { Prisma } from '../../generated/prisma/client.js';
import type { UserPrincipal } from '../../platform/authentication/principal.js';
import { identityVisibleTo } from './domain/identities.js';

/** What a person reference reads of an account (§7.4, #727). */
export const PERSON_REFERENCE_SELECT = {
  id: true,
  displayName: true,
  kind: true,
  state: true,
  githubLogin: true,
} satisfies Prisma.UserSelect;

export type PersonReferenceRow = Prisma.UserGetPayload<{ select: typeof PERSON_REFERENCE_SELECT }>;

/**
 * A person and what the identity rule reads of them (§5.4): their reference, their account kind and
 * whether their current organization has the principal as a member. Every response that names a
 * person to an end user selects it – the requester and the actors of a ticket, the uploaders of its
 * files.
 */
export function identitySelect(principal: UserPrincipal) {
  return {
    ...PERSON_REFERENCE_SELECT,
    organizationMember: {
      select: {
        organization: {
          select: { members: { where: { userId: principal.userId }, select: { userId: true } } },
        },
      },
    },
  } satisfies Prisma.UserSelect;
}

export type IdentityRow = Prisma.UserGetPayload<{ select: ReturnType<typeof identitySelect> }>;

/**
 * A person in a response to a principal who may see them (§5.4, §7.4, #727): the account's state
 * only as whether it is anonymized, and the GitHub login only of a team account and only to a team
 * member, whom the member picker already shows it (§7.4). Never the e-mail address.
 */
export function personReference(
  principal: UserPrincipal,
  person: PersonReferenceRow,
): PersonReference {
  return {
    id: person.id,
    displayName: person.displayName,
    isAnonymized: person.state === 'anonymized',
    githubLogin:
      principal.userKind === 'team' && person.kind === 'team' ? person.githubLogin : null,
  };
}

/** A person in a response to the principal: `null` when the identity rule hides them (Q9). */
export function visiblePerson(
  principal: UserPrincipal,
  person: IdentityRow,
): PersonReference | null {
  const isVisible = identityVisibleTo(
    { id: principal.userId, kind: principal.userKind },
    {
      id: person.id,
      kind: person.kind,
      sharesOrganizationWithViewer:
        (person.organizationMember?.organization.members.length ?? 0) > 0,
    },
  );
  return isVisible ? personReference(principal, person) : null;
}

'use client';

import type { UserState } from '@trybun/contracts/users';
import { useTranslations } from 'next-intl';

/**
 * What the name of a person is read from (§7.4, #727): a person reference of a response
 * (`isAnonymized`, the GitHub login for the team) or a record of an account or a membership
 * (`state`, the e-mail address on the pages that show it). A person's snapshot of an event carries
 * the reference's fields only while the account exists; without them it is a person without state.
 */
export interface PersonNameSubject {
  displayName: string | null;
  isAnonymized?: boolean;
  state?: UserState;
  githubLogin?: string | null;
  email?: string | null;
}

/**
 * The name of a person as text (§7.4, question 12 of the design-system patterns, #727), for labels,
 * options and messages: an anonymized account is the one tombstone "Deleted user" (§13.2), never
 * inferred from a missing name; a person without a name shows an identifier the reader may see –
 * the GitHub login of a team account, or the e-mail address where the page already shows it – and
 * "No name yet" only without one; `null` is a person the identity rule hides, "Customer" (§5.4).
 */
export function usePersonName({
  isMention = false,
}: {
  /** In a mention, whose `@` the Markdown renderer adds (S1-12 Q2): the login without its own. */
  isMention?: boolean;
} = {}): (person: PersonNameSubject | null) => string {
  const t = useTranslations('personNames');
  return (person) => {
    if (person === null) {
      return t('customer');
    }
    if (person.isAnonymized === true || person.state === 'anonymized') {
      return t('deleted');
    }
    if (person.displayName !== null) {
      return person.displayName;
    }
    if (person.githubLogin != null) {
      return isMention ? person.githubLogin : `@${person.githubLogin}`;
    }
    return person.email ?? t('noName');
  };
}

/** The name of a person (§7.4, #727): the one rendering of every person the UI names. */
export function PersonName({ person }: { person: PersonNameSubject | null }) {
  const personName = usePersonName();
  return <>{personName(person)}</>;
}

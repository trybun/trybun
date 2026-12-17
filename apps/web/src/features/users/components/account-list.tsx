'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { type User, userKindSchema, userStateSchema } from '@trybun/contracts/users';
import { Badge } from '@trybun/ui/components/badge';
import { Button } from '@trybun/ui/components/button';
import { Empty } from '@trybun/ui/components/empty';
import { moveFocusTo } from '@trybun/ui/lib/move-focus';
import { SearchXIcon, UsersIcon } from 'lucide-react';
import { Field, FieldLabel } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { loadMoreItem } from '@trybun/ui/lib/load-more-item';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
} from '@trybun/ui/components/table';
import { useRouter } from 'next/navigation.js';
import { useTranslations } from 'next-intl';
import { UserStateBadge } from './user-state-badge.js';
import { Fragment, useDeferredValue, useRef, useState } from 'react';
import { browserApiClient } from '../../../lib/api-client/browser-api-client.js';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { InfiniteListState } from '../../app-shell/components/infinite-list-state.js';
import { useEmptyAnnouncement } from '../../app-shell/use-empty-announcement.js';
import { AccountInvitations } from '../../invitations/components/account-invitations.js';
import { usersQueryOptions } from '../queries.js';
import { ACCOUNTS_HEADING_ID, type AccountsSearchParams, accountsHref } from '../search-params.js';
import { AccountActions } from './account-actions.js';
import {
  ListRow,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';
import { usePersonName } from './person-name.js';

/** The value of the "all" choice of a filter; the filters are URL state (§18.5). */
const ALL = 'all';

/** The badges of an account: its state – unless active – and the Administrator role. */
function AccountBadges({ user }: { user: User }) {
  const t = useTranslations('users.accounts');
  return (
    <span className="flex flex-wrap gap-1">
      {user.state !== 'active' && <UserStateBadge state={user.state} />}
      {user.isAdmin && <Badge variant="outline">{t('administrator')}</Badge>}
    </span>
  );
}

/**
 * The accounts of the Accounts page (§7.4): display name, e-mail address, kind, state and the
 * Administrator role, filtered by kind and state and searched by name and address. A table on
 * tablets and desktops, cards on phones (Rule 9); the actions of each account follow its
 * `allowedActions`. Its states – loading (#427), a failed first read with **Try again**, empty, a
 * failed **Show more** that keeps the accounts loaded (#434) – are those of `InfiniteListState`
 * (§18.2); the filters above stay in every state.
 */
export function AccountList({ kind, state }: AccountsSearchParams) {
  const t = useTranslations('users.accounts');
  const personName = usePersonName();
  const tState = useTranslations('userStates');
  const list = useRef<HTMLDivElement>(null);
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim());
  const options = usersQueryOptions(browserApiClient, { kind, state, query });
  const accounts = useInfiniteQuery(options);
  // Each account with the accounts of its page, whose pending invitations are one query (#357).
  const rows =
    accounts.data?.pages.flatMap((page) =>
      page.items.map((user) => ({ user, pageAccounts: page.items })),
    ) ?? [];
  // The name of an account's row; its address has its own line or column (#727).
  const titleOf = ({ displayName, state, githubLogin }: User) =>
    personName({ displayName, state, githubLogin });
  // The name of the actions of a row: the address tells apart accounts without a name.
  const nameOf = (user: User) => personName(user);
  const filter = (next: AccountsSearchParams) => router.replace(accountsHref(next));
  const hasFilters = kind !== undefined || state !== undefined || query !== '';
  // **Clear filters** resets the whole view, the search too, and goes with the empty state: the
  // focus moves first to the heading of the page, which names the list (#719 step 3c).
  const clearFilters = () => {
    const heading = document.getElementById(ACCOUNTS_HEADING_ID);
    if (heading !== null) {
      moveFocusTo(heading);
    }
    setSearch('');
    filter({});
  };
  const isEmpty = accounts.isSuccess && !accounts.isPlaceholderData && rows.length === 0;
  // A search or a filter that finds nothing is said (WCAG 4.1.3).
  useEmptyAnnouncement(
    isEmpty && hasFilters,
    JSON.stringify([kind, state, query]),
    t('empty.noMatch.title'),
  );

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t('filters')} className="flex flex-col gap-3 md:flex-row">
        <Field className="md:flex-1">
          <FieldLabel>{t('search')}</FieldLabel>
          <Input
            type="search"
            value={search}
            placeholder={t('searchPlaceholder')}
            onChange={(event) => setSearch(event.target.value)}
          />
        </Field>
        <Field className="md:w-44">
          <FieldLabel>{t('kind')}</FieldLabel>
          <Select
            value={kind ?? ALL}
            onValueChange={(value) => filter({ kind: userKindSchema.safeParse(value).data, state })}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) =>
                  value === ALL ? t('allKinds') : t(`kinds.${userKindSchema.parse(value)}`)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('allKinds')}</SelectItem>
              {userKindSchema.options.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`kinds.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="md:w-44">
          <FieldLabel>{t('state')}</FieldLabel>
          <Select
            value={state ?? ALL}
            onValueChange={(value) =>
              filter({ kind, state: userStateSchema.safeParse(value).data })
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(value: string) =>
                  value === ALL ? t('allStates') : tState(userStateSchema.parse(value))
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('allStates')}</SelectItem>
              {userStateSchema.options.map((value) => (
                <SelectItem key={value} value={value}>
                  {tState(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      {/* A refusal shows the wait of `Retry-After` (#430), `h3` under the `h2` of the page. The rows
          come from `rows`, each with the accounts of its page. */}
      <InfiniteListState
        query={accounts}
        queryKey={options.queryKey}
        loadingText={t('loading')}
        errorMessage={errorMessage}
        headingLevel={3}
        empty={
          hasFilters ? (
            <Empty
              icon={SearchXIcon}
              title={t('empty.noMatch.title')}
              headingLevel={3}
              action={
                <Button type="button" variant="outline" onClick={clearFilters}>
                  {t('empty.clear')}
                </Button>
              }
            >
              {t('empty.noMatch.description')}
            </Empty>
          ) : (
            <Empty icon={UsersIcon} title={t('empty.none')} headingLevel={3} />
          )
        }
        // A list of another query starts the button anew, or a read of the old list would end in
        // the status of the new one (§18.5).
        loadMoreKey={JSON.stringify([kind, state, query])}
        list={list}
      >
        {() => (
          // One element around the cards and the table, where **Show more** finds the new accounts.
          <div ref={list} className="contents">
            <RowList className="md:hidden" aria-label={t('title')}>
              {rows.map(({ user, pageAccounts }) => (
                <ListRow key={user.id}>
                  <div className="flex flex-wrap items-start gap-3">
                    <RowContent>
                      <RowTitle {...loadMoreItem(user.id)}>{titleOf(user)}</RowTitle>
                      {user.email !== null && (
                        <RowDescription className="truncate">{user.email}</RowDescription>
                      )}
                      <RowDescription>{t(`kinds.${user.kind}`)}</RowDescription>
                      <AccountBadges user={user} />
                    </RowContent>
                    <AccountActions user={user} name={nameOf(user)} errorClassName="basis-full" />
                  </div>
                  <AccountInvitations
                    user={user}
                    pageAccounts={pageAccounts}
                    wrap={(content) => content}
                  />
                </ListRow>
              ))}
            </RowList>
            <div className="hidden md:block">
              <Table>
                <TableCaption visuallyHidden>{t('title')}</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('name')}</TableHead>
                    <TableHead>{t('email')}</TableHead>
                    <TableHead>{t('kind')}</TableHead>
                    <TableHead>{t('state')}</TableHead>
                    <TableHead>
                      <span className="sr-only">{t('actions')}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ user, pageAccounts }) => (
                    <Fragment key={user.id}>
                      <TableRow>
                        {/* A long name or address wraps, so the table never scrolls sideways and
                          the actions of a row stay in view at the tablet width (§2.9). */}
                        <TableRowHeader
                          className="min-w-28 wrap-anywhere whitespace-normal"
                          {...loadMoreItem(user.id)}
                        >
                          {titleOf(user)}
                        </TableRowHeader>
                        <TableCell className="min-w-28 wrap-anywhere whitespace-normal">
                          {user.email ?? t('noEmail')}
                        </TableCell>
                        <TableCell>{t(`kinds.${user.kind}`)}</TableCell>
                        <TableCell className="whitespace-normal">
                          <span className="flex flex-wrap items-center gap-1">
                            {user.state === 'active' && tState('active')}
                            <AccountBadges user={user} />
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <AccountActions
                            user={user}
                            name={nameOf(user)}
                            errorClassName="mt-1 justify-end text-right whitespace-normal"
                          />
                        </TableCell>
                      </TableRow>
                      <AccountInvitations
                        user={user}
                        pageAccounts={pageAccounts}
                        wrap={(content) => (
                          <TableRow>
                            <TableCell colSpan={5} className="whitespace-normal">
                              {content}
                            </TableCell>
                          </TableRow>
                        )}
                      />
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </InfiniteListState>
    </div>
  );
}

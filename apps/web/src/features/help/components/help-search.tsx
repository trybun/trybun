'use client';

import { Field, FieldLabel } from '@trybun/ui/components/field';
import { Input } from '@trybun/ui/components/input';
import { Text } from '@trybun/ui/components/text';
import MiniSearch, { type AsPlainObject } from 'minisearch';
import { useTranslations } from 'next-intl';
import { announceFromElement } from '@trybun/ui/lib/announce-from-element';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { HELP_SEARCH_OPTIONS, type HelpSearchDocument } from '../search-options.js';
import { HelpTopicLink } from './help-topic-link.js';

/** The pause in typing after which the count of the results is said (GOV.UK: 1400 ms). */
export const COUNT_PAUSE_MS = 1400;

/**
 * The search of the help (§2.3) in the MiniSearch index of the reader's pages, built at build time
 * for the language and the account kind (§14.2). The query stays in the component and never goes
 * into the URL (§17.2); without one, the list of all topics is shown. The count of the results is
 * no live region of its own: its visible text is said through the one live region of the page
 * (`announceFromElement`, §18 situation map, item 47) once the person pauses typing for
 * `COUNT_PAUSE_MS`, as GOV.UK's accessible-autocomplete says its status, so the count never talks
 * over the echo of the keys (maintainer, 2026-12-21).
 */
export function HelpSearch({ index, children }: { index: AsPlainObject; children: ReactNode }) {
  const t = useTranslations('help');
  // Loaded again only for another index, e.g. after switching the language (React Compiler).
  const search = MiniSearch.loadJS<HelpSearchDocument>(index, HELP_SEARCH_OPTIONS);
  const [query, setQuery] = useState('');
  const count = useRef<HTMLParagraphElement>(null);
  // Ends the pause before the count is said, or withdraws the count while it waits.
  const cancelCount = useRef<() => void>(undefined);
  useEffect(() => () => cancelCount.current?.(), []);
  const isSearching = query.trim() !== '';
  // The stored fields of a result are its title and description (`storeFields`).
  const results = isSearching
    ? search.search(query).map((result) => ({
        slug: String(result.id),
        title: String(result.title),
        description: String(result.description),
      }))
    : [];
  return (
    <div className="flex flex-col gap-6">
      <search>
        <Field>
          <FieldLabel>{t('search')}</FieldLabel>
          <Input
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              cancelCount.current?.();
              const pause = window.setTimeout(() => {
                cancelCount.current = announceFromElement(count.current);
              }, COUNT_PAUSE_MS);
              cancelCount.current = () => window.clearTimeout(pause);
            }}
          />
        </Field>
      </search>
      <Text ref={count} className={isSearching ? 'text-muted-foreground' : 'sr-only'}>
        {isSearching ? t('results', { count: results.length }) : ''}
      </Text>
      {isSearching ? (
        <ul className="flex flex-col gap-2">
          {results.map((result) => (
            <li key={result.slug}>
              <HelpTopicLink {...result} />
            </li>
          ))}
        </ul>
      ) : (
        children
      )}
    </div>
  );
}

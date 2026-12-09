// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import {
  ticketPrioritySchema,
  ticketPublicStatusSchema,
  ticketStatusSchema,
} from '@trybun/contracts/tickets';
import { CATALOGUES } from '@trybun/i18n/catalogues';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { UserStateBadge, USER_STATE_LOOKS } from '../../users/components/user-state-badge.js';
import { PRIORITY_LOOKS, PriorityBadge } from './priority-badge.js';
import { INTERNAL_STATUS_LOOKS, PUBLIC_STATUS_LOOKS, StatusBadge } from './status-badge.js';

afterEach(cleanup);

/** The classes of the subtle tone a badge must carry: its fill and its text colour. */
const TONE_CLASSES = {
  'neutral-subtle': ['bg-secondary', 'text-secondary-foreground'],
  'info-subtle': ['bg-info-subtle', 'text-info-text'],
  'warning-subtle': ['bg-warning-subtle', 'text-warning-text'],
  'success-subtle': ['bg-success-subtle', 'text-success-text'],
  'destructive-subtle': ['bg-destructive-subtle', 'text-destructive-text'],
} as const;

function renderIn(locale: 'en' | 'pl', element: ReactElement) {
  return render(
    <NextIntlClientProvider locale={locale} messages={CATALOGUES[locale]} timeZone="UTC">
      {element}
    </NextIntlClientProvider>,
  );
}

/** The badge with its label: the element, its icon's drawing and its classes. */
function badge(label: string) {
  const element = screen.getByText(label).closest('[data-slot="badge"]');
  if (!(element instanceof HTMLElement)) {
    throw new Error(`No badge with the label "${label}"`);
  }
  const icon = element.querySelector('svg');
  return { element, icon, drawing: icon?.innerHTML ?? '' };
}

describe('StatusBadge (#719)', () => {
  it.each(ticketStatusSchema.options)(
    'shows the internal status %s with its label, a hidden icon and its tone',
    (status) => {
      renderIn('en', <StatusBadge status={status} />);
      const { element, icon } = badge(CATALOGUES.en.tickets.statuses[status]);

      expect(icon).not.toBeNull();
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      for (const name of TONE_CLASSES[INTERNAL_STATUS_LOOKS[status].tone]) {
        expect(element.classList).toContain(name);
      }
    },
  );

  it('gives every internal status its own icon, so the statuses differ in greyscale', () => {
    const drawings = ticketStatusSchema.options.map((status) => {
      cleanup();
      renderIn('en', <StatusBadge status={status} />);
      return badge(CATALOGUES.en.tickets.statuses[status]).drawing;
    });

    expect(new Set(drawings).size).toBe(ticketStatusSchema.options.length);
  });

  it('gives an internal status the tone of its public status (§4.2)', () => {
    // §4.2: new and triage → received; todo, in_progress, in_verification → in_progress;
    // waiting_for_requester → awaiting_reply; done → resolved; rejected, duplicate → closed.
    const publicOf = {
      new: 'received',
      triage: 'received',
      todo: 'in_progress',
      in_progress: 'in_progress',
      in_verification: 'in_progress',
      waiting_for_requester: 'awaiting_reply',
      done: 'resolved',
      rejected: 'closed',
      duplicate: 'closed',
    } as const;

    for (const status of ticketStatusSchema.options) {
      expect(INTERNAL_STATUS_LOOKS[status].tone).toBe(PUBLIC_STATUS_LOOKS[publicOf[status]].tone);
    }
  });

  it('keeps the danger tone free among statuses', () => {
    const tones = [
      ...Object.values(INTERNAL_STATUS_LOOKS),
      ...Object.values(PUBLIC_STATUS_LOOKS),
    ].map(({ tone }) => tone);

    expect(tones).not.toContain('destructive-subtle');
  });

  it.each(ticketPublicStatusSchema.options)(
    'shows the public status %s with its label, a hidden icon and its tone',
    (status) => {
      renderIn('en', <StatusBadge publicStatus={status} />);
      const { element, icon } = badge(CATALOGUES.en.tickets.publicStatuses[status]);

      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      for (const name of TONE_CLASSES[PUBLIC_STATUS_LOOKS[status].tone]) {
        expect(element.classList).toContain(name);
      }
    },
  );

  it('gives every public status its own icon', () => {
    const icons = new Set(Object.values(PUBLIC_STATUS_LOOKS).map(({ icon }) => icon));

    expect(icons.size).toBe(ticketPublicStatusSchema.options.length);
  });

  it('labels a status in the reader’s language', () => {
    renderIn('pl', <StatusBadge status="waiting_for_requester" />);

    expect(badge(CATALOGUES.pl.tickets.statuses.waiting_for_requester).icon).not.toBeNull();
  });
});

describe('PriorityBadge (#719)', () => {
  it.each(ticketPrioritySchema.options)(
    'shows the priority %s with its label, a hidden icon and its tone',
    (priority) => {
      renderIn('en', <PriorityBadge priority={priority} />);
      const { element, icon } = badge(CATALOGUES.en.tickets.priorities[priority]);

      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      for (const name of TONE_CLASSES[PRIORITY_LOOKS[priority].tone]) {
        expect(element.classList).toContain(name);
      }
    },
  );

  it('gives every priority its own icon and only critical the danger tone', () => {
    const looks = Object.entries(PRIORITY_LOOKS);

    expect(new Set(looks.map(([, { icon }]) => icon)).size).toBe(looks.length);
    expect(
      looks.filter(([, { tone }]) => tone === 'destructive-subtle').map(([name]) => name),
    ).toEqual(['critical']);
  });
});

describe('UserStateBadge (#719)', () => {
  it.each(['invited', 'deactivated', 'anonymized'] as const)(
    'shows the state %s with its label, a hidden icon and its tone',
    (state) => {
      renderIn('en', <UserStateBadge state={state} />);
      const { element, icon } = badge(CATALOGUES.en.users.accounts.states[state]);

      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      for (const name of TONE_CLASSES[USER_STATE_LOOKS[state].tone]) {
        expect(element.classList).toContain(name);
      }
    },
  );

  it('gives every marked state its own icon', () => {
    const icons = new Set(Object.values(USER_STATE_LOOKS).map(({ icon }) => icon));

    expect(icons.size).toBe(Object.keys(USER_STATE_LOOKS).length);
  });
});

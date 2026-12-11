import type { Messages } from '@trybun/i18n/catalogues';
import type { RequestLocale } from '@trybun/i18n/pseudo';
import { catalogueOf } from '@trybun/i18n/pseudo/messages';

/** Namespaces only the server uses: e-mails and the Keycloak login theme. */
const SERVER_NAMESPACES = new Set<string>(['emails', 'keycloak'] satisfies (keyof Messages)[]);

/** The messages of the web application. */
export type WebMessages = Omit<Messages, 'emails' | 'keycloak'>;

/** The messages of the web application in a language, without the namespaces of the server. */
export function getWebMessages(locale: RequestLocale): WebMessages {
  return Object.fromEntries(
    Object.entries(catalogueOf(locale)).filter(([namespace]) => !SERVER_NAMESPACES.has(namespace)),
  ) as WebMessages;
}

const ROOT = ['app', 'errorPage', 'ui'] as const satisfies (keyof WebMessages)[];
/** `QueryErrorAlert` and `QueryErrorRetry`: wherever a client query may fail. */
const QUERY_ERROR = ['queryError', 'rateLimited'] as const satisfies (keyof WebMessages)[];
/** `PersonName`: every view that names a person (#727). */
const PERSON_NAMES = ['personNames'] as const satisfies (keyof WebMessages)[];
const SHELL = [
  ...ROOT,
  'appShell',
  'help',
  'languages',
  'productTours',
  ...PERSON_NAMES,
  ...QUERY_ERROR,
] as const;

/**
 * The namespaces the client components of a route use, by the layout whose
 * `NextIntlClientProvider` passes them to the browser (§18.5). Server Components read every
 * namespace of the request, so only the texts of client components travel in the page. A nested
 * provider replaces the messages of its parent, so every set contains each namespace the client
 * modules under it read, its parent's included; `messages.spec.ts` checks it on the import graph.
 */
export const CLIENT_NAMESPACES = {
  /**
   * `app/layout.tsx`: the components of `@trybun/ui` and the error page of the `error.tsx` files
   * with the brand of its header, as `app/error.tsx` renders above the providers of the route
   * layouts.
   */
  root: ROOT,
  /** `app/sign-in/layout.tsx` */
  signIn: [...ROOT, 'signIn'],
  /**
   * `app/setup/layout.tsx`, with the error of a failed query (`QueryErrorAlert`, `rateLimited`);
   * no view of the wizard offers Try again (`QueryErrorRetry`).
   */
  setup: [...ROOT, 'errors', 'languages', 'rateLimited', 'setup'],
  /**
   * `app/invitations/layout.tsx`, with the error of a failed query (`QueryErrorAlert`,
   * `rateLimited`); the page of an invitation offers no Try again (`QueryErrorRetry`).
   */
  invitations: [...ROOT, 'errors', 'invitations', ...PERSON_NAMES, 'rateLimited'],
  /**
   * `AccountShell` of `app/(team)/layout.tsx`, `app/(portal)/layout.tsx` and `app/help/layout.tsx`:
   * the application shell, its menus, the product tours, the error of a failed query
   * (`QueryErrorAlert`, `QueryErrorRetry`) and the names of people (`PersonName`), which the views
   * of most routes under the shell show (#727).
   */
  shell: SHELL,
  /** `app/(portal)/portal/layout.tsx`: the portal views and their toasts. */
  portal: [...SHELL, 'attachments', 'comments', 'errors', 'portal', 'tickets'],
  /** `app/(team)/admin/layout.tsx` */
  administration: [...SHELL, 'administration'],
  /** `app/(team)/admin/accounts/layout.tsx` */
  accounts: [...SHELL, 'administration', 'errors', 'invitations', 'users', 'userStates'],
  /** `app/(team)/admin/organizations/layout.tsx` */
  organizations: [...SHELL, 'administration', 'errors', 'organizations', 'userStates'],
  /** `app/(team)/projects/layout.tsx` */
  projects: [...SHELL, 'errors', 'invitations', 'projects'],
  /**
   * `app/(team)/tickets/layout.tsx`: the team ticket views and their toasts. The portal views of
   * the ticket feature render only under `portal`, so its texts stay there.
   */
  tickets: [...SHELL, 'attachments', 'comments', 'errors', 'tickets'],
  /** `app/(team)/settings/layout.tsx` and `app/(portal)/portal/settings/layout.tsx` */
  settings: [...SHELL, 'errors', 'users'],
} as const satisfies Record<string, readonly (keyof WebMessages)[]>;

/** The route layouts that provide messages to client components. */
export type ClientMessagesRoute = keyof typeof CLIENT_NAMESPACES;

/** The messages the client components of a route need, for its `NextIntlClientProvider`. */
export function pickClientMessages<Route extends ClientMessagesRoute>(
  messages: WebMessages,
  route: Route,
): Pick<WebMessages, (typeof CLIENT_NAMESPACES)[Route][number]> {
  return Object.fromEntries(
    CLIENT_NAMESPACES[route].map((namespace) => [namespace, messages[namespace]]),
  ) as Pick<WebMessages, (typeof CLIENT_NAMESPACES)[Route][number]>;
}

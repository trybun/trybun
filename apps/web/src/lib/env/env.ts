import 'server-only';
import { LOCALES } from '@trybun/i18n/catalogues';
import { isTimeZone } from '@trybun/i18n/time-zones';
import { z } from 'zod';

/** The realm of Trybun in Keycloak (docker/keycloak/realm/trybun.yaml). */
const KEYCLOAK_REALM = 'trybun';

/** The host names of the loopback interface, as `URL.hostname` writes them. */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Whether an optional variable is set; Compose passes an unset one as an empty string. */
function isSet(value: string | undefined): boolean {
  return value !== undefined && value.trim() !== '';
}

/**
 * Whether NEXTAUTH_URL is a loopback address, where the E2E and QA environments run. An invalid
 * NEXTAUTH_URL is reported by its own field; `URL.canParse` keeps this check from throwing past the
 * list of every invalid variable.
 */
function isLoopback(nextAuthUrl: string): boolean {
  return URL.canParse(nextAuthUrl) && LOOPBACK_HOSTS.has(new URL(nextAuthUrl).hostname);
}

/** Server-side environment of the web application (§15.3); `NEXT_PUBLIC_*` is never used. */
const envSchema = z
  .object({
    TRYBUN_DOMAIN: z.hostname(),
    TRYBUN_API_URL: z.url({ protocol: /^https?$/ }),
    // Name defined by Prisma (§15.3); the database of the sessions (§14.4).
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    // Names defined by Auth.js 4 (§15.3): the public URL of the web application and the secret
    // that protects its cookies and encrypts the Keycloak tokens of the sessions.
    NEXTAUTH_URL: z.url({ protocol: /^https?$/ }),
    AUTH_SECRET: z.string().min(32),
    // Keycloak on the internal network: discovery, token endpoint, signing keys (§14.4).
    TRYBUN_KEYCLOAK_URL: z.url({ protocol: /^https?$/ }),
    // Public URL of Keycloak, the base of the token issuer. Default: https://<domain>/auth (§15.5).
    TRYBUN_KEYCLOAK_PUBLIC_URL: z.url({ protocol: /^https?$/ }).optional(),
    TRYBUN_KEYCLOAK_WEB_CLIENT_SECRET: z.string().min(1),
    // The system default language and time zone (§13.1), set by the install script (§15.5).
    TRYBUN_DEFAULT_LANGUAGE: z.enum(LOCALES).default('en'),
    TRYBUN_DEFAULT_TIME_ZONE: z
      .string()
      .refine(isTimeZone, 'Invalid IANA time zone')
      .default('UTC'),
    // The maximum size of one attachment (§13.3), the same variable as the server's: the browser
    // refuses a larger file before sending it.
    TRYBUN_ATTACHMENT_MAX_SIZE_MB: z.coerce.number().int().min(1).max(100).default(25),
    // The optional sign-in providers of end users (§15.3): the acceptance page of an invitation
    // offers a provider only when its client is configured (ADR 0009).
    TRYBUN_MICROSOFT_CLIENT_ID: z.string().optional(),
    TRYBUN_GOOGLE_CLIENT_ID: z.string().optional(),
    // The pseudo-locale of the tests (§2.9, §13.1): set by the E2E tests for `next start`, never by
    // `compose.yaml`. Accepted only on a loopback address, where the E2E and QA environments run.
    TRYBUN_PSEUDO_LOCALE: z.enum(['true', 'false']).default('false'),
    // The strict messages of the tests (#730): an error of next-intl in the rendering – a missing
    // message or argument, an invalid format – throws instead of being logged. Set by the E2E
    // tests for `next start`, never by `compose.yaml`; accepted only on a loopback address.
    TRYBUN_STRICT_MESSAGES: z.enum(['true', 'false']).default('false'),
    // Set by Next.js: `development` for `next dev`.
    NODE_ENV: z.string().optional(),
  })
  .refine((env) => env.TRYBUN_PSEUDO_LOCALE === 'false' || isLoopback(env.NEXTAUTH_URL), {
    path: ['TRYBUN_PSEUDO_LOCALE'],
    message: 'The pseudo-locale is for tests only: NEXTAUTH_URL must be a loopback address',
  })
  .refine((env) => env.TRYBUN_STRICT_MESSAGES === 'false' || isLoopback(env.NEXTAUTH_URL), {
    path: ['TRYBUN_STRICT_MESSAGES'],
    message: 'The strict messages are for tests only: NEXTAUTH_URL must be a loopback address',
  })
  .transform((env) => ({
    domain: env.TRYBUN_DOMAIN,
    apiUrl: env.TRYBUN_API_URL,
    databaseUrl: env.DATABASE_URL,
    authSecret: env.AUTH_SECRET,
    // The origin that state-changing browser requests of the BFF must send (CSRF, §14.4):
    // https://<TRYBUN_DOMAIN> in Compose, http://localhost:3000 in the local environment.
    origin: new URL(env.NEXTAUTH_URL).origin,
    // Auth.js 4 marks its cookies `Secure` by the same rule.
    shouldUseSecureCookies: env.NEXTAUTH_URL.startsWith('https://'),
    defaultLanguage: env.TRYBUN_DEFAULT_LANGUAGE,
    defaultTimeZone: env.TRYBUN_DEFAULT_TIME_ZONE,
    attachmentMaxSizeMb: env.TRYBUN_ATTACHMENT_MAX_SIZE_MB,
    isDevelopment: env.NODE_ENV === 'development',
    // `next dev` offers it too, so a local `pnpm e2e` that reuses `pnpm dev` runs the same checks.
    isPseudoLocaleEnabled: env.TRYBUN_PSEUDO_LOCALE === 'true' || env.NODE_ENV === 'development',
    // `next dev` too: a missing message fails the page while it is being written.
    shouldThrowOnMessageErrors:
      env.TRYBUN_STRICT_MESSAGES === 'true' || env.NODE_ENV === 'development',
    endUserIdentityProviders: [
      ...(isSet(env.TRYBUN_MICROSOFT_CLIENT_ID) ? (['microsoft'] as const) : []),
      ...(isSet(env.TRYBUN_GOOGLE_CLIENT_ID) ? (['google'] as const) : []),
    ],
    keycloak: {
      issuer: `${env.TRYBUN_KEYCLOAK_PUBLIC_URL ?? `https://${env.TRYBUN_DOMAIN}/auth`}/realms/${KEYCLOAK_REALM}`,
      internalRealmUrl: `${env.TRYBUN_KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}`,
      clientId: 'trybun-web',
      clientSecret: env.TRYBUN_KEYCLOAK_WEB_CLIENT_SECRET,
    },
  }));

export type WebEnv = z.output<typeof envSchema>;

export class InvalidEnvError extends Error {
  override readonly name = 'InvalidEnvError';
}

/** Parses the environment; an invalid or missing variable stops the start-up with a clear message. */
export function parseEnv(env: Record<string, string | undefined>): WebEnv {
  const result = envSchema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
  );
  throw new InvalidEnvError(
    ['Invalid configuration. Fix these environment variables:', ...problems].join('\n'),
  );
}

let cachedEnv: WebEnv | undefined;

/** The validated environment, parsed once per process. */
export function getEnv(): WebEnv {
  cachedEnv ??= parseEnv(process.env);
  return cachedEnv;
}

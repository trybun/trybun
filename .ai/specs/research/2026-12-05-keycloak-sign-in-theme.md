# Keycloak sign-in theme – practice, documentation and a probe

- **Date:** 2026-12-05
- **Kind:** practice review and a small real test (desk research by AI agents, one probe on a running Keycloak).
- **Method:**
  - **Primary sources:**
    - Keycloak's guides "Working with themes", "Localization", upgrading and server administration, for 26.8.
    - The Keycloak source at tag 26.8.2 and on `main` (commits up to 2026-12-04): theme files, `FreeMarkerLoginFormsProvider`, `FreeMarkerEmailTemplateProvider`, `ContentSecurityPolicyBuilder`, release notes 26.0–27.0.
    - Keycloak issues and pull requests.
    - The Keycloakify docs and source.
    - caniemail.com raw data.
    - WCAG 2.2 Understanding 2.4.2.
    - Tailwind CSS `@theme` docs, the W3C DTCG announcement and the Style Dictionary docs.
  - **Practice:**
    - GitHub code search for `parent=keycloak.v2` (58 login themes, search-ranked, not random) and for e-mail message overrides.
    - Named projects: OpenProject, Lagoon, OpenCloud, Tidepool, Ozone HIS, FFMUC, dnotitia/akb, labsai/EDDI, codegouvfr/keycloak-theme-dsfr, keycloakify-emails.
    - Practitioner write-ups: Pixel Union, Litmus, Email on Acid, Campaign Monitor.
  - **Probe:** Keycloak `quay.io/keycloak/keycloak:26.8.2-3` (the pinned digest) in `start-dev` with Mailpit and a throwaway theme and realm. Measured with Playwright 1.65.1 (Chromium) through computed styles and bounding boxes; then deleted.
  - **Criticism searched on purpose:** issue trackers, upgrade notes, practitioner reports.
- **Reliability:** items marked **(u)** were seen only in search summaries. Judgements marked **(own)** are the authors' reasoning, not a source.
- **Decisions:** the maintainer's answers are recorded on #685 (comments 7444629754, 7444834676, 7444907714). This note gives the evidence behind them.

## 1. Keycloak 27 removes `keycloak.v2`

- **Removed in 27:** `changes-27_0_0.adoc` on `main` says: "The built-in `keycloak.v2` login theme has been removed. If you maintain a custom login theme that extends or copies `keycloak.v2`, migrate it to PatternFly 6 before switching to `keycloak.v3`."
  - Login v1 and PatternFly 3/4 are removed too.
  - A migration script ships: `misc/scripts/migrate-login-theme-pf5-to-pf6.mjs`.
  - The 27.0 milestone is due 2027-03-31.
- **Expected to break custom themes:** keycloak/keycloak#33710 (blocker): "this upgrade will break custom themes … Keycloak 26.8.x will be supported for a period of time after Keycloak 27.0."
- **Pages move to a `base` theme in 27** (commit 945216c39, #54547): pages, macros and `template.ftl` move there, and CSS classes come from theme properties. "Custom themes can restyle fields and buttons by overriding individual Base macros or a few properties, instead of copying whole pages". #54544 (open) continues this.
- **What `keycloak.v3` looks like:** it uses `pf-v6-*` classes, `--pf-t--global--*` tokens and `pf-v6-theme-dark`, and keeps the `--keycloak-logo-*` variables.

## 2. Options for the sign-in pages

### 2.1 CSS over the parent theme (chosen)

- **Documentation:**
  - The themes guide recommends it: "leverage the built-in templates as much as possible … Configuring CSS styles to your themes allows you to adapt the UI."
  - `styles` must list the parent stylesheets first and the theme's own last.
  - `darkMode=false` switches dark mode off.
  - No CSS API is declared stable.
- **Practice:** 30 of the 58 themes found have no `.ftl` at all (e.g. OpenProject, Lagoon, OpenCloud). Some set `darkMode=false` (Ozone HIS, FFMUC).
- **Criticism:**
  - 26.7 changed the layout of the action buttons.
  - 26.8 (#50992): "Custom login themes that override `social-providers.ftl` or apply CSS targeting the identity provider icons may render incorrectly".
  - At 27 every `--pf-v5-*` rule must be migrated.
  - CSS cannot fix the markup defects of v2:
    - #51206: TOTP-setup labels point to a missing id.
    - #52422: the same `<title>` on every page.
    - #44904: no way to extend time limits.

### 2.2 Wait for Keycloak 27 and theme `keycloak.v3` directly (rejected)

- Nothing is done twice.
- The sign-in keeps Keycloak's own look until about Q2 2027 (27.0, plus the cooldown and the upgrade task).

### 2.3 Own FreeMarker templates (rejected)

- **Documentation:** "you may need to update your custom template when upgrading". Each customised template is diffed by hand at every upgrade. Template variables and macros are not a stable API.
- **Practice:** 12 of the 58 themes override `template.ftl`, 16 override one or two pages, and Tidepool overrides about 29.
- **Criticism:**
  - Security fixes do not reach a copy. CVE-2026-37980 (#48049, stored XSS) was fixed by commit 2301dce0f in 11 FTL files, `template.ftl` among them.
  - Accessibility fixes land in the templates (e.g. accf2bd58, 2026-11).
  - `template.ftl` holds the dark-mode script, session polling and the social-link guard. Lines changed: 26.0→26.2 87, 26.2→26.4 24, 26.6→26.7 39.
  - Pages copied from v2 must be rewritten for PatternFly 6 at 27.

### 2.4 Keycloakify (rejected)

- **The project:** v11, latest 11.16.4 (2026-10-21), MIT, about 315k npm downloads a week.
- **Its own claims:**
  - Keycloak 26 is supported ("all other versions" JAR); 26.8 is not named.
  - "we can't guarantee that a given build of your theme will work with future major versions of Keycloak".
  - The maintainer says the theme is insulated from PatternFly 6 (keycloakify#1059).
- **Against:**
  - Bus factor: one author has 3,069 commits, the next 46.
  - The build needs Maven and a JDK, and downloads plugins and Keycloak theme resources.
  - Translations are declared inline in TypeScript ("You can't import the translation from external files").
  - No built-in dark mode.
  - The inline `kcContext` script blocks a strict CSP (keycloak#49878).
  - Ejected pages are code to own and re-check on every release (Pixel Union, 2026-10-02).
  - Ported pages lag behind upstream accessibility fixes (keycloakify#1019, open).

## 3. Probe on Keycloak 26.8.2

The probe theme was `parent=keycloak.v2`, `darkMode=false` and `styles=css/styles.css css/trybun.css`. `trybun.css` mapped the tokens (copied from `globals.css`) onto PF5 variables and `--keycloak-logo-*`, and added Manrope (the latin and latin-ext woff2 of the web build) and `docs/brand/trybun-logo-light.svg`. It was tested on the login and its error state, reset password, "e-mail sent" and the OTP setup, at 1280×900 and on a 390 px mobile viewport, in `pl-PL`, with light and dark `prefers-color-scheme`.

| Check | Result |
|---|---|
| Primary button, links | `#035f5c`, white text on the button, via `--pf-v5-global--primary-color--*` and `--pf-v5-global--link--Color` |
| Font | `document.fonts.check('16px Manrope')` true; Polish letters from the latin-ext file |
| Mark | `#kc-header-wrapper::before` with `--keycloak-logo-url`, 202×48. The realm name stays in the DOM (font-size 0), so no HTML in messages is needed (forbidden since 26.5). The probe measured size only: the SVG's wordmark is a `<text>` in Manrope, and an SVG shown as an image gets no page web fonts, so on a machine without Manrope installed it falls back to another font (review 1 of #689; not checked in the probe); the theme needs the wordmark as outlines |
| Buttons | 44 px ("Zaloguj", "Wyślij", "Zatwierdź", show password), radius 6 px |
| `darkMode=false` | with a dark `prefers-color-scheme` the page stays light, `<meta name="color-scheme" content="light">`, no `pf-v5-theme-dark` |
| Card | radius 12 px, `--shadow-raised`, `--sunken` page background, teal top border |
| Form fields | **not enough with global variables:** inner `<input>` 36 px; text `#151515`; the PF5 boundary (`::before`/`::after`) stayed faint, below the 3:1 of WCAG 1.4.11; PF underline and own ring both shown on focus |
| Text links | **too small:** "Nie pamiętasz hasła?" 19 px, "Nie możesz zeskanować?" 24 px |
| `<title>` | "Zaloguj się do Trybun" on login, reset and OTP setup alike (#52422) |
| E-mail | overriding only `email/html/template.ftl` gave the mark, border, card and footer. Reset e-mail in Polish with Keycloak's texts; the mark loaded from `${url.resourcesUrl}` |

## 4. Source of the token values

- **Tailwind's `@theme`:** "By default only used CSS variables will be generated in the final CSS output", and `inline` puts values into utilities. A raw `globals.css` holds `@import "tailwindcss"`, `@theme` and `@custom-variant`, which browsers drop **(own)**. So neither the source file nor the compiled output can be imported as is.
- **dnotitia/akb (Keycloak v2 theme):** `scripts/theme-tokens.mjs` parses the `@theme` and `.dark` blocks of the app's Tailwind v4 CSS and writes `akb-tokens.generated.css`, with a "`--check` # fail on drift" mode. `akb-login.css` maps `--pf-v5-global--*` onto them, and a test fails on any colour literal. labsai/EDDI generates `brand-overrides.css` from brand configuration.
- **DTCG 2025.10** (2025-10-28) is the first stable version; it is a Community Group report, not a W3C standard. Style Dictionary 5.8.0 has 13 direct dependencies, and its full 2025.10 support is "a work in progress".
- **Decision:** a small generator from `globals.css` with `--check` in `pnpm lint`, the pattern of `packages/i18n/scripts/generate-keycloak-theme.js`.
- **Font files:** `@fontsource-variable/manrope` is already a dependency of `@trybun/ui` (Storybook, the brand PNGs of `docs/brand/README.md`), SIL OFL 1.1; the theme takes its latin and latin-ext WOFF2 files and licence from there (decided on #689).

## 5. E-mails

- **Theme set-up:**
  - The e-mail theme is set per realm (`emailTheme`).
  - `base/email/html/template.ftl` is a 6-line `emailLayout` macro with two commits in its history.
  - Each e-mail has an HTML and a plain-text template (`email/html/*.ftl`, `email/text/*.ftl`) and three messages: subject, text body, HTML body.
  - The 26.5 ban on HTML in messages applies to the login theme only; `*BodyHtml` keys still hold HTML, passed through `kcSanitize`.
- **Images:** the themes guide says "Email clients require absolute URLs for images", so `${url.resourcesUrl}`.
- **SVG support** (caniemail `image-svg`, tested 2026-09-16):
  - Gmail web and apps: partial, "rendered but rasterized in PNG".
  - Outlook Windows 2007–2016: no; Outlook 2016 for Mac: no.
  - Apple Mail: no before macOS 14 and iOS 15.
- **Inline images:** inline `<svg>` is not supported by Gmail, Outlook or Yahoo. Data URIs are blocked by Gmail and Outlook 2007–2016.
- **Practitioner practice:**
  - Litmus: PNG at 2× the display size, `width` attribute, inline `max-width`, `alt`.
  - Email on Acid: a transparent PNG with a contrast-safe edge for dark mode.
- **Keycloak's Polish texts** (`resources-community/.../email/messages/messages_pl.properties`, last changed 2025-06-18):
  - "Odnośnik do resetowania poświadczeń" (a calque of "credentials").
  - "email" beside "e-mail".
  - The subject "Link {0}" is not translated.
  - The expiry formatter puts nominative units after "w ciągu", giving "w ciągu 1 minuta" and "2 minuty" **(own)**.
- **Upstream changes to texts:**
  - `messages_en.properties` changed on 2026-11-25, 2026-11-24, 2026-09-28 and 2026-05-27.
  - Commit bacb4136b (#55129, on `main`, after 26.8.2) changed the meaning of `{3}` in `executeActionsBodyHtml` from comma-separated text to an `<ol>` list, without changing the number of arguments.
  - The positional arguments are defined only by the `msg(...)` calls in the `.ftl` files.
- **Practice:**
  - About 17 repositories override `passwordResetBodyHtml` and 15 override `executeActionsBodyHtml`; few have more than 30 stars.
  - keycloakify-emails writes the text in its own templates with named variables.

## 6. Page titles (WCAG 2.4.2)

- **How Keycloak sets the title:** `keycloak.v2` renders `<title>${title!}</title>`. `title` is `loginTitle` for every page except the logout pages (`FreeMarkerLoginFormsProvider`).
- **Upstream:**
  - keycloak/keycloak#52422 is open.
  - PR #55459 ("Allow a page-specific title for each login page", 2026-11-23) adds `loginTitle.<template>` keys. It has no review by a maintainer, no milestone, and the key convention is open. The `backport/26.8` label is mostly used for CVEs and bugs.
- **Theme scripts:**
  - The `scripts=` theme property adds `<script src>` tags in `<head>`; `<h1 id="kc-page-title">` follows in `<body>`, so the script must wait for `DOMContentLoaded`.
  - The default login CSP (`ContentSecurityPolicyBuilder`) is `frame-src 'self'; frame-ancestors 'self'; object-src 'none'`, with no `script-src`.
- **WCAG and practice:**
  - Understanding 2.4.2 accepts dynamic titles (for single-page applications).
  - Keycloakify sets the title in JavaScript, and so does codegouvfr/keycloak-theme-dsfr, built on it.
- **Criticism:**
  - A changed title is not announced in single-page routing (hidde.blog, 2018/2020).
  - Orca kept the original title after a change (W3C public-pfwg, 2014).
  - No test data was found for NVDA, JAWS or VoiceOver with a title changed during a full page load.

## 7. Account console

- `/realms/<realm>/account` is reachable by every user. After an organization invitation without a redirect URL, the user "will be redirected to the account console by default".
- It can be disabled through the `account` feature, the `account-console` client or the `manage-account` role.
- It moves to `keycloak.v4` (PatternFly 6) in 27.
- Tracked separately in #688.

## Not searched or left out

- Studies (none expected on this question), Discord, YouTube, Weblate history, the Red Hat KB (paywalled).
- Seen only in search summaries **(u)**:
  - posts by Authgear, Skycloak and Phase Two;
  - forum threads on `manage-account` and on e-mail customisation;
  - OpenRemote PR #36;
  - the Red Hat lifecycle page;
  - a 2025 keycloak-user post on backports.

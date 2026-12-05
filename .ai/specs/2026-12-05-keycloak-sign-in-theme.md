# Sign-in pages and Keycloak e-mails in Trybun's design system

| | |
|---|---|
| Status | `draft` |
| Created | 2026-12-05 |
| Plan task | – |
| System specification sections | §13.1, §13.4, §15.5, §2.14 (*Automated quality gates*, row *Generated code*); [`docs/brand/README.md`](../../docs/brand/README.md) |
| Related issues / PRs | #685 (this change; decisions in comments 7444629754, 7444834676, 7444907714), #581 (design-system foundations, *Non-goals*), #688 (account console, separate), keycloak/keycloak#52422 and #55459 (page titles upstream), [`research/2026-12-05-keycloak-sign-in-theme.md`](research/2026-12-05-keycloak-sign-in-theme.md) |

## Context

The first screens a person sees in Trybun come from Keycloak:
- the sign-in;
- the password reset;
- the set-up of the authenticator app (2FA for the team, §7.4);
- the other steps of the sign-in.

They still show Keycloak's own look: blue PatternFly buttons, Red Hat fonts, Keycloak's logo area. The theme `trybun` (`docker/keycloak/themes/trybun/login/`) holds only `theme.properties` (`parent=keycloak.v2`) and the messages generated from `@trybun/i18n`.

The e-mails Keycloak sends (the password reset; an action e-mail an Administrator sends from Keycloak) have no Trybun mark. Their Polish texts have errors:
- "poświadczeń", a calque of "credentials";
- "email" beside "e-mail";
- "w ciągu 1 minuta" instead of the genitive.

Two specifications left this out on purpose. The design-system foundations (#581): "Keycloak sign-in theming. It needs its own research and specification." The brand palette: its colours are the ones the theme uses.

The research note above compares the options and records a probe on Keycloak 26.8.2. The main facts:
- **Keycloak 27 (milestone 2027-03-31) removes `keycloak.v2`** and moves the sign-in to `keycloak.v3` on PatternFly 6. Any theme built on v2 is migrated then, whatever its kind.
- **CSS over the parent theme** is the route Keycloak's documentation recommends and that most themes found use. Copies of FreeMarker templates stop receiving upstream security and accessibility fixes (CVE-2026-37980 was fixed in 11 template files). Keycloakify brings a Maven/JDK build, translations duplicated in TypeScript and one main maintainer.
- **The probe showed that CSS alone gives** the brand colours, Manrope, the mark (without HTML in messages), 44 px buttons and a light page under a dark system setting. Form fields, small text links and the language selector need component-level rules. The `<title>` is the same on every page (keycloak/keycloak#52422).

## Goals

- The sign-in pages use Trybun's tokens: brand and neutral colours, type, radii, sizes, focus. They also show its mark.
- They are light only, like the application, until the application gets a dark theme.
- They meet the accessibility rules of §13.4 that a theme can reach: 44 px targets on phones and tablets, a 3:1 boundary of form fields, the focus indicator of §13.4, forced colours.
- Every page has a unique translated title (WCAG 2.4.2), as far as the screen-reader test of this specification allows. Where it does not, the gap is recorded and tracked.
- The Keycloak e-mails users receive show the mark and the brand colours. Their texts are Trybun's own, translated into every language of the product.
- The theme keeps working across Keycloak updates with one place to change: the mapping layer at the move to `keycloak.v3`.

## Non-goals

- **The account console** (`/realms/trybun/account`): research and decision in #688.
- **The admin console.** Only Administrators use it.
- **A dark theme** of the sign-in pages and e-mails. It comes with the dark theme of the application, in its own specification.
- **Copies of Keycloak's FreeMarker page templates, or Keycloakify** (rejected, see Context).
- **Fixes of the markup of `keycloak.v2`** that CSS cannot reach (#51206 TOTP labels, #44904 time limits). They are reported upstream and checked on every Keycloak update.

## Proposed change

### Sign-in pages

1. **The theme `trybun` stays a child of `keycloak.v2`**, with `darkMode=false`, the parent's stylesheets first and Trybun's after them:
   - `styles=css/styles.css css/trybun-tokens.css css/trybun.css`;
   - `locales` unchanged.
2. **Tokens, generated** (`css/trybun-tokens.css`):
   - A script in `@trybun/ui` reads the light tokens of `packages/ui/src/styles/globals.css` and writes them as custom properties with a `--trybun-` prefix: the colours of `:root`, the radii and the control sizes of `@theme`.
   - `pnpm build` writes the file. `--check` (in `pnpm lint`) fails when the file differs from `globals.css`, the pattern of `packages/i18n/scripts/generate-keycloak-theme.js`.
   - The file is committed, like the generated messages, so the theme stays a plain folder mounted by Compose and shipped in the deployment package (§15.4).
3. **Mapping layer** (`css/trybun.css`, written by hand), the only file that names PatternFly or Keycloak variables and classes:
   - **Global:** PF5 colour, link, text, border, radius and font variables, plus `--keycloak-logo-*` and `--keycloak-card-top-color`, set from `--trybun-*` and never from literal values (a test checks this).
   - **Components:**
     - Form fields: 44 px wide on phones and tablets, the text colour of the product, a boundary of `--input` (3:1), and the focus indicator of §13.4 instead of PatternFly's underline.
     - Buttons: 44 px.
     - Text links and the language selector: a 44 px hit area on phones and tablets, like the application.
     - The card: `--radius-dialog`, `--shadow-raised`, `--sunken` page background.
     - Forced colours: an outline in `Highlight` on the focused element (§13.4).
   - **Compact sizes on `xl` with a fine pointer** follow the rule of `globals.css` (`--control-height` 2 rem).
4. **Mark and font** are resources of the theme:
   - **Mark:** `img/trybun-logo-light.svg`, a copy of `docs/brand/`. It is shown by `#kc-header-wrapper::before` at the height the brand guide gives. The realm's display name stays in the page for assistive technology, and no HTML goes into messages (forbidden in the login theme since Keycloak 26.5).
   - **Font:** Manrope in WOFF2, latin and latin-ext, with its licence (SIL OFL 1.1). The source of the files is an open question (Q1).
   - **Favicon:** the theme's `favicons` property points to the brand's icon, so the tab shows Trybun's mark.
5. **Page titles** (WCAG 2.4.2, §13.4):
   - **The interim fix:** a script of the theme (`scripts=js/title.js`, a file of the theme, no inline script, no copied template). After `DOMContentLoaded` it sets `document.title` to `{heading} – Trybun`. The heading is the translated `<h1 id="kc-page-title">`. The separator and brand come from the catalogue entry `app.titlePart`, generated into the theme messages, and reach the script through a `data-` attribute or the `<title>` the template already renders. Without the heading, the title stays as Keycloak renders it.
   - **Gate:** the script ships only if a manual test shows that screen readers announce the new title. The test covers NVDA with Firefox and with Chrome on Windows, and VoiceOver with Safari on macOS and on iOS, for the sign-in, the password reset and the 2FA set-up, on a full page load. The result goes into the implementation pull request with the versions used. If the old title is announced, the script is left out and the gap of §13.4 is recorded (Changes to the system specification), tracked by an issue.
   - **Removal:** an issue is opened to remove the script when Keycloak offers titles per page through messages (keycloak/keycloak#55459, `loginTitle.<template>`). The titles then become generated theme messages.

### E-mails

6. **The e-mail theme `trybun`** (`docker/keycloak/themes/trybun/email/`, `parent=keycloak`) is set as the realm's `emailTheme` (`docker/keycloak/realm/trybun.yaml`).
   - It overrides only the layout macro `html/template.ftl`: the mark, a brand top border, the card on the `--sunken` background, a footer with the product name.
   - All styles are inline. Colours and sizes come from the same generated tokens at build time, written as literal values into the template (e-mail clients do not read custom properties).
   - The page templates of the e-mails (`html/*.ftl`, `text/*.ftl`) stay Keycloak's.
7. **The mark in e-mails** is `img/trybun-logo-light.png`:
   - 2× its display size, transparent background, generated from the SVG of `docs/brand/`;
   - loaded from `${url.resourcesUrl}` with `width`, inline `max-width` and `alt="Trybun"`;
   - no SVG (Gmail rasterizes it, Outlook 2007–2016 does not show it), no data URI, no CID.
8. **Texts:**
   - **Which e-mails:** subject, plain-text body and HTML body of every e-mail the realm can send to users. With today's configuration these are:
     - the password reset (`passwordReset*`, "Forgot password?");
     - the action e-mail an Administrator sends from Keycloak (`executeActions*`, with the `requiredAction.*` names it lists).

     E-mail verification, identity-provider linking and organization invitations are switched off in the realm, so they keep Keycloak's texts.
   - **Where they come from:** they live in the `keycloak` namespace of the catalogues of `@trybun/i18n` and are generated into `email/messages/messages_<locale>.properties` by the existing generator, extended to the e-mail theme.
   - **Link expiry in Polish:** the generator also writes Polish units of the link expiry (`linkExpirationFormatter.timePeriodUnit.*`) in the genitive the sentence needs ("w ciągu 1 minuty", "2 minut", "5 minut", "1 godziny", "12 godzin", "1 dnia", "2 dni").
9. **Guard against upstream changes:** a test reads the `msg("…", …)` calls of the overridden keys from the `.ftl` files of the pinned Keycloak version. It compares the argument expressions, not only their number, with a recorded snapshot and fails on any difference. Example: commit bacb4136b on Keycloak's `main` changed `{3}` of `executeActions` from text to an `<ol>` list without changing the number. A Keycloak update then updates the texts, the expiry units and the snapshot together (§2.10).

### Updates of Keycloak

10. **On the move to Keycloak 27** only `css/trybun.css` is migrated to `keycloak.v3` (PatternFly 6), with Keycloak's migration script `migrate-login-theme-pf5-to-pf6.mjs` as a starting point. The generated tokens, the mark, the font, the e-mail theme and the texts stay. An issue is opened for it when this specification is implemented.
11. **On every Keycloak update** the checks of §2.10 apply. The implementation adds two more:
    - **The snapshot test of point 9** (automatic).
    - **A visual check of the pages, by Playwright screenshots (`toHaveScreenshot`).** It covers the sign-in, the sign-in with an error, the password reset, the 2FA set-up and the 2FA code, on a phone, a tablet and a desktop, in Polish and in English. It runs on Keycloak in the integration environment of the Keycloak tests (`apps/server/test/keycloak/`), with the same pinned image.

## Changes to the system specification

| Section | Change |
|---|---|
| §13.1 | Login screens *and Keycloak e-mails* are translated: the texts of the e-mail theme are generated from the catalogues like the login messages. |
| §13.4 | Page titles: the sign-in pages of Keycloak get `{heading} – Trybun` from a script of the theme until Keycloak offers titles per page (or, if the screen-reader test fails: a recorded exception, tracked by an issue, until then). Targets, field boundaries, focus indicator and forced colours apply to the sign-in pages. |
| §15.5 | *Automatic Keycloak configuration*: the realm sets the e-mail theme `trybun`. The login theme is light only (`darkMode=false`) until the application has a dark theme. |
| §2.14 *Automated quality gates*, row *Generated code* | Adds the Keycloak theme tokens generated from `globals.css` and the e-mail messages. |
| [`docs/brand/README.md`](../../docs/brand/README.md) | Copies of the mark: the login theme (SVG) and the e-mail theme (PNG at 2×), next to the copies of the web application. |

Also: `.ai/memory/keycloak.md` (theme files, the snapshot test, what to check on a Keycloak update and at 27), the comment in `generate-keycloak-theme.js` and `README.md` where it lists the generated files. No new glossary term. No user documentation (`docs/user/`): the sign-in does not change in behaviour.

## Open questions

Implementation must not start until every question has an answer.

1. **Source of the Manrope files.** The web application loads Manrope through `next/font/google`, which downloads it at build time; the theme needs committed WOFF2 files with the licence. Options:
   - (a) copy them from the npm package `@fontsource/manrope` at a pinned version, by the token generator (a new dev dependency, OFL);
   - (b) commit the files and `OFL.txt` from the `google/fonts` repository at a pinned commit, with a test of their hash.

   **Answer:** to be researched and decided before implementation (proposal: (a), because the version is then managed and audited like every other dependency, §2.10).
2. **Assumption to confirm – the e-mails in scope.** Only the password reset and the action e-mail an Administrator sends (point 8). E-mail verification, identity-provider linking (no `idp-email-verification` step in the first broker login flows) and organization invitations are off in the realm. If one is switched on later, its texts become Trybun's in the same change. **Answer:** …
3. **Assumption to confirm – order of the implementation.** Three pull requests:
   - (1) generated tokens, mapping layer, mark, font, favicon, `darkMode=false` and the visual check;
   - (2) e-mail theme, PNG mark, texts and the snapshot test;
   - (3) the screen-reader test and, if it passes, the title script; otherwise the recorded exception.

   **Answer:** …

## Acceptance criteria

- [ ] The sign-in, error, password reset, "e-mail sent", 2FA set-up and 2FA code pages show Trybun's colours, Manrope and the mark. No PatternFly blue and no Red Hat font are visible (visual check of point 11).
- [ ] Every colour, radius and size in the theme comes from `--trybun-*`. A test fails on a literal value in `css/trybun.css`. `pnpm lint` fails when `css/trybun-tokens.css` differs from `globals.css`.
- [ ] Buttons, form fields, text links and the language selector have a 44 × 44 px target on phones and tablets.
- [ ] Field boundaries reach 3:1, focus follows §13.4 (border plus 1 px ring on bordered controls), and forced colours show the `Highlight` outline.
- [ ] With a dark system setting the pages stay light. `<html>` never gets `pf-v5-theme-dark`.
- [ ] The realm name stays available to assistive technology. No message contains HTML.
- [ ] Page titles: the screen-reader test is recorded in the implementation pull request. Then either every listed page has `{heading} – Trybun` in Polish and English, or §13.4 records the exception and an issue tracks it. In both cases an issue tracks the move to `loginTitle.<template>`.
- [ ] The password reset and the action e-mail show the PNG mark, the brand border and the footer, in Polish and in English. The texts come from `@trybun/i18n`. Polish expiry phrases are grammatical for 1, 2, 5, 12 and 22 of each unit.
- [ ] The snapshot test fails when an argument expression of an overridden key changes in the `.ftl` files of the pinned Keycloak version.
- [ ] An issue exists for the move of the mapping layer to `keycloak.v3` at Keycloak 27.
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tour updated where relevant (Rules 3, 4): none expected, since the behaviour does not change.

## Changelog

- 2026-12-05 – Created from the research and the decisions on #685.

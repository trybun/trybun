# Sign-in pages and Keycloak e-mails in Trybun's design system

| | |
|---|---|
| Status | `draft` |
| Created | 2026-12-05 |
| Plan task | – |
| System specification sections | §13.1, §13.4, §15.5, §2.14 (*Automated quality gates*, row *Generated code*); [`docs/brand/README.md`](../../docs/brand/README.md) |
| Related issues / PRs | #685 (this change; decisions in comments 7444629754, 7444834676, 7444907714), #689 (this specification; review 1 7445008248, decisions 7445066530), #581 (design-system foundations, *Non-goals*), #688 (account console, separate), keycloak/keycloak#52422 and #55459 (page titles upstream), [`research/2026-12-05-keycloak-sign-in-theme.md`](research/2026-12-05-keycloak-sign-in-theme.md) |

## Context

The first screens a person sees in Trybun come from Keycloak:
- the sign-in;
- the password reset;
- the set-up of the authenticator app (2FA for the team, §7.4);
- the first sign-in through GitHub, Microsoft or Google from an invitation.

They still show Keycloak's own look: blue PatternFly buttons, Red Hat fonts, Keycloak's logo area. The theme `trybun` (`docker/keycloak/themes/trybun/login/`) holds only a generated `theme.properties` (`parent=keycloak.v2`, `locales`) and the messages generated from the `keycloak` namespace of `@trybun/i18n` (`packages/i18n/scripts/generate-keycloak-theme.js`).

The e-mails Keycloak sends have no Trybun mark. Their Polish texts have errors:
- "poświadczeń", a calque of "credentials";
- "email" beside "e-mail";
- the untranslated subject "Link {0}";
- "w ciągu 1 minuta" instead of the genitive.

Two specifications left this out on purpose. The design-system foundations (#581): "Keycloak sign-in theming. It needs its own research and specification." The brand palette: its colours are the ones the theme uses.

The research note above compares the options and records a probe on Keycloak 26.8.2. The main facts:
- **Keycloak 27 (milestone 2027-03-31) removes `keycloak.v2`** and moves the sign-in to `keycloak.v3` on PatternFly 6. Any theme built on v2 is migrated then, whatever its kind.
- **CSS over the parent theme** is the route Keycloak's documentation recommends and that most themes found use. Copies of FreeMarker templates stop receiving upstream security and accessibility fixes (CVE-2026-37980 was fixed in 11 template files). Keycloakify brings a Maven/JDK build, translations duplicated in TypeScript and one main maintainer.
- **The probe showed that CSS alone gives** the brand colours, Manrope, the mark (without HTML in messages), 44 px buttons and a light page under a dark system setting. Form fields, small text links and the language selector need component-level rules. The `<title>` is the same on every page (keycloak/keycloak#52422).

## Goals

- The sign-in pages use Trybun's tokens: brand and neutral colours, type, radii, sizes, shadows, focus. They also show its mark.
- They are light only, like the application, until the application gets a dark theme.
- They meet the rules of §13.4 that a theme can reach: 44 px targets on phones and tablets, a 3:1 boundary of form fields, the focus indicator of each kind of control, forced colours.
- Every page has a unique translated title (WCAG 2.4.2), as far as the screen-reader test of this specification allows. Where it does not, the gap is recorded and tracked.
- Every e-mail Keycloak can send to users shows the mark and the brand colours. Its texts are Trybun's own, in every language of the catalogues.
- The theme keeps working across Keycloak updates with one place to change: the mapping layer at the move to `keycloak.v3`.

## Non-goals

- **The account console** (`/realms/trybun/account`): research and decision in #688.
- **The admin console.** Only Administrators use it.
- **A dark theme** of the sign-in pages and e-mails. It comes with the dark theme of the application, in its own specification.
- **Copies of Keycloak's FreeMarker page templates, or Keycloakify** (rejected, see Context).
- **Fixes of the markup of `keycloak.v2`** that CSS cannot reach (#51206 TOTP labels, #44904 time limits). They are reported upstream and checked on every Keycloak update.

## Proposed change

### One generator for the theme

1. **One generator owns the whole theme folder** `docker/keycloak/themes/trybun/`. The theme's `theme.properties` files, messages, tokens, data files, mark, favicon and fonts are all generated, so one `--check` compares the whole folder. The only hand-written files are the mapping layer (point 4) and the title script (point 7).
   - It is the existing generator, extended. Since it now reads `@trybun/ui` as well as `@trybun/i18n`, it moves out of `@trybun/i18n` to the root `scripts/` folder (a resolved assumption, Q1).
   - `pnpm build` runs it, `pnpm lint` runs its `--check`, and its tests run in the `scripts` Vitest project.
2. **Messages of the catalogues** follow the rules of the existing generator: only text and positional arguments (`{0}`), turned into Java `MessageFormat`. Two extensions:
   - **Plural:** an ICU `plural` with the categories `one` and `other` is turned into a Java `ChoiceFormat` (`{0,choice,1#…|1<…}`). This is enough for the link-expiry units, whose Polish genitive takes one form for 1 and another for every other number ("w ciągu 1 minuty", "2 minut", "5 minut", "22 minut").
   - **HTML in e-mail bodies:** only the e-mail keys ending in `BodyHtml` may contain HTML, parsed with `@formatjs`' `ignoreTag`. The generator accepts only the elements `p`, `a` (its `href` only `{n}`), `strong`, `br`, `ol` and `li`, without attributes otherwise, and fails on anything else. Keycloak still passes these bodies through `kcSanitize`. Login messages never contain HTML (Keycloak 26.5).

### Sign-in pages

3. **The login theme `trybun` stays a child of `keycloak.v2`.** Its generated `theme.properties` sets:
   - `darkMode=false`;
   - `styles=css/styles.css css/trybun-tokens.css css/trybun.css` (the parent's stylesheets first, Trybun's after them);
   - `scripts=js/trybun-title.js`;
   - `favicons` pointing to the brand's icon;
   - `locales` from the catalogues.
4. **Tokens, generated** (`css/trybun-tokens.css`): the light tokens of `packages/ui/src/styles/globals.css`, with a `--trybun-` prefix and every `var()` reference resolved to its final value. The set:
   - the colours of `:root`;
   - the shadows (`--shadow-*`);
   - the sizes of `:root` (`--control-height`, `--target-min`, …) together with their compact block `@media (width >= 80rem) and (pointer: fine)`;
   - the radii of `@theme inline`;
   - the font family.

   `.dark` is not read (light only).
5. **Mapping layer** (`css/trybun.css`, written by hand), the only file that names PatternFly or Keycloak variables and classes. It sets values only from `--trybun-*`; a test fails on a literal colour, length or shadow in it. It covers:
   - **Global variables:** the PF5 colour, link, text, border, radius and font variables, plus `--keycloak-logo-*` and `--keycloak-card-top-color`.
   - **Targets:** buttons, form fields (the `<input>` itself, not only its wrapper), text links, the language selector, the password-visibility toggle and the GitHub, Microsoft and Google buttons are at least `--trybun-target-min` (44 px) on phones and tablets. Compact sizes on `xl` with a fine pointer follow `globals.css`.
   - **Form fields:** the text colour of the product, a boundary of `--input` (3:1, WCAG 1.4.11), and the danger colour on an invalid field (`aria-invalid`). PatternFly's underline is removed.
   - **Focus, by kind of control (§13.4):**
     - a bordered control (field, select, outlined button) gets the border in `--ring` plus a 1 px ring;
     - a borderless element (text link, language selector, password toggle) gets a 2 px ring;
     - a filled button gets a 2 px ring after a 2 px gap in the background colour;
     - an invalid field keeps the danger colour of §13.4.
   - **Forced colours:** a 2 px outline in `Highlight` only on the focused element; no shadows.
   - **The card:** `--radius-dialog`, `--shadow-raised`, the `--sunken` page background, the brand top border.
   - **Identity-provider buttons:** styled by their button classes, not by the icon classes that Keycloak 26.8 changed (#50992).
6. **Mark, font and favicon**, generated into the theme's resources:
   - **Mark:** `img/trybun-logo-light.svg`, a copy of `docs/brand/trybun-logo-light.svg` with the wordmark converted to outlines. A browser shows an SVG used as an image without the page's web fonts, so a `<text>` wordmark would fall back to another font. The generator converts the text with Manrope ExtraBold from `@fontsource-variable/manrope`, the same font the brand PNGs use (`docs/brand/README.md`).
     - It is shown by `#kc-header-wrapper::before` at no less than the brand's minimum width of 80 px.
     - The realm's display name stays in the page for assistive technology.
   - **Font:** the latin and latin-ext WOFF2 files of `@fontsource-variable/manrope` (already a dependency of `@trybun/ui`, SIL OFL 1.1) and its licence file are copied into the theme.
   - **Favicon:** the brand's icon, as in the web application.
7. **Page titles** (WCAG 2.4.2, §13.4):
   - **The format** is the one of the application, `{heading} – Trybun`, from the catalogue entries `app.titlePart` and `app.title`.
     - The generator writes one data file per locale (`js/trybun-title.<locale>.json`) with the joined pattern.
     - The script `js/trybun-title.js` (hand-written, no inline script, no copied template) runs after `DOMContentLoaded`. It reads the data file of `<html lang>` and sets `document.title` from `textContent.trim()` of `<h1 id="kc-page-title">`.
     - Without the heading or the data file, the title stays as Keycloak renders it.
   - **The login heading** `keycloak.loginAccountTitle` becomes "Zaloguj się" / "Sign in" (the mark above the card already shows the brand), so the login's title is "Zaloguj się – Trybun", like `signIn.tabTitle` of the application.
   - **Gate:** a manual test with screen readers on a full page load:
     - NVDA with Firefox and with Chrome on Windows;
     - VoiceOver with Safari on macOS and on iOS;
     - on the sign-in, the password reset and the 2FA set-up.

     The result goes into the implementation pull request with the versions used. If the new title is announced, the script ships as the interim fix. If it is not, the gap of §13.4 is recorded (Changes to the system specification) and tracked by an issue; whether the script still ships for the tab, the history and the bookmarks is Q3.
   - **Removal:** an issue is opened to replace the script when Keycloak offers titles per page through messages (keycloak/keycloak#55459, `loginTitle.<template>`). The titles then become generated theme messages.
8. **The pages covered** are every login template the realm's flows can reach. With today's configuration:
   - `login` (with and without the GitHub, Microsoft and Google buttons, and with an error);
   - `login-reset-password` and the "e-mail sent" `info`;
   - `login-update-password` (after the reset link);
   - `login-config-totp`, `login-otp` and its choice between several OTP credentials;
   - `login-update-profile` / `VERIFY_PROFILE`;
   - the first broker login pages: `idp-review-user-profile`, `login-idp-link-confirm`, re-authentication (`login`);
   - `login-page-expired`, `error` and `info`.

   A new flow that reaches another template brings it into the tests of point 12.

### E-mails

9. **The e-mail theme `trybun`** (`email/`, `parent=keycloak`, generated `theme.properties` with `locales`) is set as the realm's `emailTheme` (`docker/keycloak/realm/trybun.yaml`).
   - It overrides only the layout macro `html/template.ftl`: the mark, a brand top border, the card on the `--sunken` background, a footer with the product name. The generator writes the template with the token values inlined, since e-mail clients do not read custom properties.
   - The page templates of the e-mails (`html/*.ftl`, `text/*.ftl`) stay Keycloak's. The plain-text e-mails keep Keycloak's plain layout, with Trybun's texts.
   - The e-mail goes out in the language of the user's `locale` attribute (set by the API, §13.1), else the realm's default.
10. **The mark in e-mails** is `img/trybun-logo-light.png`:
    - 2× its display size, transparent background, rendered from the outlined SVG by the procedure of `docs/brand/README.md` (Chromium through Playwright, grayscale antialiasing);
    - loaded from `${url.resourcesUrl}` with `width`, inline `max-width` and `alt="Trybun"`;
    - no SVG (Gmail rasterizes it, Outlook 2007–2016 does not show it), no data URI, no CID.
11. **Texts:**
    - **Which e-mails:** subject, plain-text body and HTML body of all five e-mails Keycloak can send to users: password reset (`passwordReset*`), action e-mail (`executeActions*`, with the `requiredAction.*` names it lists), e-mail verification (`emailVerification*`), organization invitation (`orgInvite*`) and identity-provider link (`identityProviderLink*`).
      - The last three are off by default in the realm today, but an Administrator can switch them on in Keycloak (§15.5), so they get Trybun's texts too.
      - The link-expiry units (`linkExpirationFormatter.timePeriodUnit.*`) are included, in the genitive the Polish sentence needs.
    - **Where they come from:** they live in the `keycloak` namespace of the catalogues and are generated into `email/messages/messages_<locale>.properties`.
12. **Guard against upstream changes:**
    - **The snapshot:** a test of the `scripts` project reads the `msg("…", …)` calls of every overridden e-mail key from the `.ftl` files of Keycloak's themes JAR, in the pinned image. It compares the argument expressions, not only their number, with a recorded snapshot and fails on any difference. Example: commit bacb4136b on Keycloak's `main` changed `{3}` of `executeActions` from text to an `<ol>` list without changing the number.
    - **Reading the JAR:** the test extracts the JAR from the image (`docker run --entrypoint cat`) into a cache keyed by the image digest. It runs in CI whenever the Keycloak pin changes, and the pins are kept equal by `pnpm lint` (§2.10).
    - **On a Keycloak update:** the texts, the expiry units and the snapshot change together.

### Tests of the sign-in pages

13. The existing Playwright E2E of `apps/web` reaches Keycloak in CI (job "E2E and Lighthouse").
    - **What it checks:** on every page of point 8 (where a flow of the E2E environment can reach it), in every language of the catalogues, on a phone, a tablet and a desktop, it asserts through computed styles and bounding boxes:
      - brand colours on the primary button, links and focus;
      - Manrope as the computed font and loaded;
      - no PatternFly blue;
      - every target at least 44 × 44 px on phones and tablets;
      - field boundaries of at least 3:1;
      - the focus indicator of each kind of control;
      - with a dark `colorScheme`, a light page and no `pf-v5-theme-dark`;
      - under Chromium's `forcedColors: 'active'`, the `Highlight` outline only on the focused element;
      - the title of point 7, when the script ships.
    - **The axe check** of `accessibility.ts` runs on these pages too.
    - **No screenshot comparison.** It would be a new pattern, and it cannot prove colours or sizes.
    - **Pages the E2E environment cannot reach** are named in the test with the reason. Example: the identity-provider buttons need a provider; the second realm of `apps/server/test/keycloak/` shows how one can be set up.

### Updates of Keycloak

14. **On the move to Keycloak 27** only `css/trybun.css` and `js/trybun-title.js` are migrated to `keycloak.v3` (PatternFly 6), with Keycloak's migration script `migrate-login-theme-pf5-to-pf6.mjs` as a starting point. Generated files, mark, font, e-mail theme and texts stay. An issue is opened for it when this specification is implemented.
15. **On every Keycloak update** the checks of §2.10 apply, plus the snapshot test of point 12 and the E2E checks of point 13.

## Changes to the system specification

| Section | Change |
|---|---|
| §13.1 | Login screens *and Keycloak e-mails* are translated: the texts of the e-mail theme are generated from the catalogues like the login messages, and e-mails follow the user's language. |
| §13.4 | Page titles: the sign-in pages of Keycloak get `{heading} – Trybun` from a script of the theme until Keycloak offers titles per page (or, if the screen-reader test fails: a recorded exception, tracked by an issue, until then). Targets, field boundaries, the focus indicator of each kind of control and forced colours apply to the sign-in pages. |
| §15.5 | *Automatic Keycloak configuration*: the realm sets the e-mail theme `trybun`. The login theme is light only (`darkMode=false`) until the application has a dark theme. |
| §2.14 *Automated quality gates*, row *Generated code* | Adds the Keycloak theme: `theme.properties`, the login and e-mail messages, the tokens, the title data, the e-mail layout template, the outlined mark, its PNG, the favicon and the font files, all generated from `@trybun/ui`, `@trybun/i18n` and `docs/brand/`. |
| [`docs/brand/README.md`](../../docs/brand/README.md) | Copies of the mark: the Keycloak themes (outlined SVG, PNG at 2× for e-mails, favicon), next to the copies of the web application. |

New or changed glossary terms (code identifier, EN/PL labels):

- None. The heading `keycloak.loginAccountTitle` changes to "Sign in" / "Zaloguj się", the labels of the application.

Also:
- `.ai/memory/keycloak.md`: the theme files, the snapshot test, what to check on a Keycloak update and at 27.
- `README.md`, where it lists the generated files.
- The comment in `docker/keycloak/realm/trybun.yaml` that says "Keycloak sends no e-mails (ADR 0009)": the password reset is on.

No user documentation (`docs/user/`): the sign-in does not change in behaviour.

## Open questions

Implementation must not start until every question has an answer.

1. **Assumption to confirm – where the generator lives.** It moves from `packages/i18n/scripts/generate-keycloak-theme.js` to the root `scripts/` folder, since it now reads `@trybun/ui`, `@trybun/i18n` and `docs/brand/`, and it owns the whole theme folder. **Answer:** yes, root `scripts/`, tests in the `scripts` Vitest project (maintainer, 2026-12-05).
2. **Assumption to confirm – order of the implementation.** Three pull requests:
   - (1) the generator, the tokens, the mapping layer, the mark, the font, the favicon, `darkMode=false` and the E2E checks;
   - (2) the e-mail theme, the PNG mark, the texts and the snapshot test;
   - (3) the screen-reader test and, depending on its result, the title script or the recorded exception.

   **Answer:** yes, three pull requests in this order (maintainer, 2026-12-05).
3. **If screen readers announce the old title** (point 7): ship the script anyway, because the tab, the history and the bookmarks still gain a unique title, and record the gap only for screen-reader users? Or leave the script out and record the gap, as decided on #685? The first is the authors' own reasoning; no source was found either way. **Answer:** decided after the screen-reader test, before pull request (3); the question matters only if the test fails (maintainer, 2026-12-05).

## Acceptance criteria

- [ ] Every page of point 8 that the E2E environment reaches shows Trybun's colours, Manrope and the mark, in every language of the catalogues. The E2E checks of point 13 pass. Unreachable pages are listed in the test with the reason.
- [ ] The wordmark of the mark is drawn in Manrope (outlines), not in a fallback font.
- [ ] Every colour, length and shadow of `css/trybun.css` comes from `--trybun-*`; a test fails on a literal. `pnpm lint` fails when any generated file of the theme differs from its sources.
- [ ] Buttons, form fields, text links, the language selector, the password toggle and the identity-provider buttons have a 44 × 44 px target on phones and tablets.
- [ ] Field boundaries reach 3:1. Focus follows §13.4 for each kind of control. Under forced colours the 2 px `Highlight` outline shows on the focused element only.
- [ ] With a dark system setting the pages stay light; `<html>` never gets `pf-v5-theme-dark`.
- [ ] The realm name stays available to assistive technology. No login message contains HTML. E-mail HTML is limited to the allowed elements.
- [ ] Page titles: the screen-reader test is recorded in the implementation pull request. Then either every page of point 8 has `{heading} – Trybun`, or §13.4 records the exception and an issue tracks it. In both cases an issue tracks the move to `loginTitle.<template>`. The login's title is "Zaloguj się – Trybun" / "Sign in – Trybun".
- [ ] All five e-mails show the PNG mark, the brand border and the footer. Their subjects, plain-text and HTML bodies come from `@trybun/i18n`, in the language of the user's `locale`. Polish expiry phrases are grammatical for 1, 2, 5, 12 and 22 of each unit.
- [ ] The snapshot test fails when an argument expression of an overridden key changes in the `.ftl` files of the pinned Keycloak version.
- [ ] Issues exist for the move to `keycloak.v3` at Keycloak 27 and for the replacement of the title script.
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tour updated where relevant (Rules 3, 4): none expected, since the behaviour does not change.

## Changelog

- 2026-12-05 – Created from the research and the decisions on #685.
- 2026-12-05 – Review 1 (#689): outlined mark, one generator for the whole theme, title data from the catalogues, the login heading "Sign in", focus by kind of control, every reachable page, all five e-mails, Manrope from `@fontsource-variable/manrope`, E2E checks instead of screenshots.
- 2026-12-05 – Answers to Q1–Q3.

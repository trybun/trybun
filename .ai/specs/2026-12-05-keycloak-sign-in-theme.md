# Sign-in pages and Keycloak e-mails in Trybun's design system

| | |
|---|---|
| Status | `approved` |
| Created | 2026-12-05 |
| Plan task | – |
| System specification sections | §13.1, §13.4, §15.5, §2.14 (*Automated quality gates*, row *Generated code*); [`docs/brand/README.md`](../../docs/brand/README.md) |
| Related issues / PRs | #685 (this change; decisions in comments 7444629754, 7444834676, 7444907714), #689 (this specification; reviews 7445008248, 7445208215, 7445322805; decisions 7445066530, 7445225228, 7445371517), #581 (design-system foundations, *Non-goals*), #688 (account console, separate), keycloak/keycloak#52422 and #55459 (page titles upstream), [`research/2026-12-05-keycloak-sign-in-theme.md`](research/2026-12-05-keycloak-sign-in-theme.md) |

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
- The theme keeps working across Keycloak updates. At the move to `keycloak.v3` only the hand-written files (the mapping layer and the title script) and, in the generator, the parent and its stylesheet change.

## Non-goals

- **The account console** (`/realms/trybun/account`): research and decision in #688.
- **The admin console.** Only Administrators use it.
- **A dark theme** of the sign-in pages and e-mails. It comes with the dark theme of the application, in its own specification.
- **Copies of Keycloak's FreeMarker page templates, or Keycloakify** (rejected, see Context). One exception, decided on #694: `login-reset-password.ftl`, whose button `keycloak.v2` labels with the generic `doSubmit` of six pages. The copy names its upstream template, Keycloak version and sha256, and `apps/server/test/keycloak/theme-templates.integration.spec.ts` fails when the pinned image's template differs (point 16).
- **Fixes of the markup of `keycloak.v2`** that CSS cannot reach (#51206 TOTP labels, #44904 time limits). They are reported upstream and checked on every Keycloak update.

## Proposed change

### One generator for the theme

1. **One generator owns the whole theme folder** `docker/keycloak/themes/trybun/`. Everything in it is generated or copied by the generator, so one `--check` compares the whole folder:
   - the `theme.properties` files, the messages, the tokens with their `@font-face` rules, the title data and the e-mail layout template are generated;
   - the mark, its PNG, the favicon, the font files and the font licence are copied.

   The only hand-written files are the mapping layer (point 5), the accessibility script (point 5) and the title script (point 7), listed in the generator. `--check` walks the whole folder: any other file fails it, and the generator refuses to write while one is there instead of removing it (files git ignores excepted; a missing hand-written file is reported too); extra files of the generated folders are removed. The compact block of the tokens holds every token whose value changes with the compact sizes, derived ones included. The literal test of the mapping layer allows only `var(--trybun-*)` and the theme's own variables (`--theme-*`, `--keycloak-logo-url`; PatternFly's are not, as PatternFly declares them again inside its components), knows the 148 named colours of CSS Color 4 (from `color-name`), and allows the system colours of CSS Color 4 only under forced colours.
   - **Location:** the existing generator, extended. Since it now reads `@trybun/ui`, `@trybun/i18n`, `@fontsource-variable/manrope` and `docs/brand/`, it moves out of `@trybun/i18n` to the root `scripts/` folder (Q1).
   - **Root devDependencies:** `@formatjs/icu-messageformat-parser` 3.5.23 (the version of `@trybun/i18n`), `@fontsource-variable/manrope` 5.3.0 (the version of `@trybun/ui`) and `postcss` `^8.5.30` (to read `globals.css`; the lockfile resolves it to 8.5.32, a version it already held). They are already in the lockfile, so no new package enters the supply chain; §2.10 applies to them like to every dependency.
   - **Wiring:**
     - **Build:** the root script `keycloak-theme` (`node scripts/generate-keycloak-theme.js`) is registered in `turbo.json` as the root task `//#keycloak-theme`, with its sources as `inputs` and `docker/keycloak/themes/trybun/**` as `outputs`. The root `build` becomes `turbo run build keycloak-theme`; a root task named `build` would call itself.
     - **Check:** the root `lint` calls `node scripts/generate-keycloak-theme.js --check` directly, like `check-prisma.js` and `check-supply-chain.js`.
     - **Tests:** the generator's unit tests (`scripts/generate-keycloak-theme.spec.js`) run in the `scripts` Vitest project.
2. **Messages of the catalogues** follow the rules of the existing generator: only text and positional arguments (`{0}`), turned into Java `MessageFormat`. Two extensions:
   - **Plural:** an ICU `plural` with the categories `one` and `other` is turned into a Java `ChoiceFormat` in Keycloak's own form (`{0,choice,0#…|1#…|1<…}`, `other` for 0), and `#` becomes `{0}`. This is enough for the link-expiry units, whose Polish genitive takes one form for 1 and another for every other number ("w ciągu 1 minuty", "2 minut", "5 minut", "22 minut"). A unit test of the generator checks the output for 1, 2, 5, 12 and 22.
   - **Rich text in e-mail bodies:** the HTML keys of the e-mail theme (the keys ending in `Html`, e.g. `passwordResetBodyHtml`, `eventUserDisabledByTemporaryLockoutHtml`) use ICU rich-text tags, the convention of the application (`<link>{identifier}</link>`).
     - The generator turns the tags `p`, `strong`, `br`, `ol`, `li`, `linkN` and `link` into HTML. `br` is written `<br></br>`, since `<br>` does not parse. `<linkN>text</linkN>` becomes `<a href="{N}">text</a>`: the action link of an e-mail names its action ("Set a new password"), as an action-token address of up to 1500 characters names nothing (WCAG 2.4.4/2.4.9; decided on #698). `<link>{n}</link>` becomes `<a href="{n}">{n}</a>`, for the closing fallback paragraph with the full address. It fails on any other tag.
     - Dates and times of the event e-mails keep an ICU style (`{0, date, long}`, `{0, time, long}`), which Java formats with the time zone: the system default `TRYBUN_DEFAULT_TIME_ZONE`, given to the Keycloak service as `TZ`. **Known gap:** §13.1 asks for the user's own time zone, which Keycloak does not know; showing it would need copies of the e-mail page templates, which point 9 excludes (decided on #698).
     - The literal text of an HTML key is HTML-escaped (`&`, `<`, `>`, `"`). A self-closing `<br/>` or `<img/>`, which the parser reads as text, therefore arrives as text, never as markup; a unit test proves it.
     - The catalogues hold no raw HTML, so the catalogue test and the pseudo-locale work unchanged.
   - **Two bundles from one namespace:** the `keycloak` namespace has two sub-namespaces, `keycloak.login` (into `login/messages/`) and `keycloak.email` (into `email/messages/`), so a key such as `requiredAction.CONFIGURE_TOTP`, which both Keycloak bundles have, is set per theme. The key pattern admits `_` and `-` after the first character (`requiredAction.CONFIGURE_TOTP`). The existing keys move to `keycloak.login`.
     - Keycloak still passes these bodies through `kcSanitize`. Login messages never contain markup (Keycloak 26.5).

### Sign-in pages

3. **The login theme `trybun` stays a child of `keycloak.v2`.** Its generated `theme.properties` sets:
   - `darkMode=false`;
   - `styles=css/styles.css css/trybun-tokens.css css/trybun.css` (the parent's stylesheets first, Trybun's after them);
   - `locales` from the catalogues;
   - `scripts=js/trybun-accessibility.js` (point 5), and when the title script ships (point 7) also `js/trybun-title-data.js js/trybun-title.js`;
   - `favicons=img/favicon.ico` (point 6) and `contentHashPattern` (below).

   Every stylesheet, script, font and image of the login theme carries its content hash in its file name (`css/trybun.<hash>.css`, 10 hex digits of SHA-256; #690). Keycloak's resource URLs (`/auth/resources/<id>/…`) change only with a Keycloak upgrade, and browsers keep a file for 30 days (`staticMaxAge`), so a changed file needs a new name. The generator rewrites a stylesheet's `url()` references before it hashes it, as Django's `ManifestStaticFilesStorage`, webpack and Vite do, so a changed font or mark renames the stylesheet too; `styles`, `scripts` and `favicons` name the hashed files, and `contentHashPattern` lets Keycloak serve them without redirecting an older resource version. The hand-written `css/trybun.css` and `js/*.js` live in `docker/keycloak/theme-sources/trybun/` and are copied in by the generator. The e-mail mark keeps its name, because sent e-mails refer to it.
4. **Tokens, generated** (`css/trybun-tokens.css`): the light tokens of `packages/ui/src/styles/globals.css`, with a `--trybun-` prefix and every `var()` reference resolved to its final value. The set:
   - the colours of `:root`;
   - the shadows (`--shadow-*`);
   - the sizes of `:root` (`--control-height`, `--target-min`, …) together with their compact block `@media (width >= 80rem) and (pointer: fine)`;
   - the radii of `@theme inline`;
   - the font family, and the `@font-face` rules of the copied Manrope files with their unicode ranges.

   `.dark` is not read (light only).
5. **Mapping layer** (`css/trybun.css`, written by hand), the only file that names PatternFly or Keycloak variables and classes. It sets values only from `--trybun-*`; a test fails on a literal colour, length or shadow in it. It covers:
   - **Global variables:** the PF5 colour, link, text, border, radius and font variables, plus `--keycloak-logo-*` and `--keycloak-card-top-color`.
   - **Status and component colours:** the PF5 status colours (`--100` for icons and accent borders, `--200` for alert titles and the error text under a field, as the `-text` tokens), the background of inline alerts as the `-subtle` tokens, and the `*--dark-*` variables from which PF5 declares the global colours again inside `.pf-v5-c-alert`, `.pf-v5-c-data-list` and `.pf-v5-c-form-control`. The tooltip of "Restart sign-in" takes the colours, radius and opacity of the application's tooltip.
   - **Targets:** at least `--trybun-target-min` (44 px) on phones and tablets for:
     - buttons, and the GitHub, Microsoft and Google buttons;
     - form fields (the `<input>` itself, not only its wrapper) and the language selector;
     - checkboxes with their labels ("Remember me", "Sign out from other devices");
     - links outside running text and the password-visibility toggle.

     Compact sizes on `xl` with a fine pointer follow `globals.css`: every control, links outside running text included, is then as tall as a control of the application (`--trybun-control-height`), checkboxes 24 px. A link inside a paragraph keeps the line height (WCAG 2.5.8, inline exception).
   - **Widths:** the focus indicator and the borders take their widths from `--focus-ring-width`, `--focus-ring-offset`, `--focus-ring-bordered-width` and `--border-width`, variables added to `:root` of `globals.css` with the values of the Tailwind utilities the components use (`ring-2`, `ring-offset-2`, `ring-1`, `border`).
   - **Form fields:** the text colour of the product, a boundary of `--input` (3:1, WCAG 1.4.11), and the danger colour on an invalid field (`aria-invalid`). PatternFly's underline is removed.
   - **Focus, by kind of control (§13.4):**
     - a bordered control (field, the language selector `<select>`, outlined button, and a button joined to a field: the password toggle and "Restart sign-in", which PatternFly 5 draws as part of the field's group) gets the border in `--ring` plus a 1 px ring;
     - a borderless element (text link, the read-only username) gets a 2 px ring: right around a link, as `TextLink` of the application, and after the 2 px gap around the read-only username, whose box has no padding;
     - a checkbox, as `Checkbox` of the application, gets the border in `--ring` and a 2 px ring after a 2 px gap;
     - a filled button gets a 2 px ring after a 2 px gap in the background colour;
     - an invalid field keeps the danger colour of §13.4.
   - **Outlined buttons** ("Back to sign in", the identity-provider buttons, `pf-m-secondary` and `pf-m-tertiary`): as `Button` `variant="outline"` of the application – the `--border` border, no fill, `--accent` on hover.
   - **Disabled buttons:** as `Button` of the application, the colours of their kind at half opacity. Keycloak disables the submit button while the form is sent, so every sign-in shows this state. PatternFly's other disabled greys map to `--muted` and `--muted-foreground`.
   - **Read-only and disabled fields:** the read-only username of the one-time code page reads as text, as PatternFly's `pf-m-readonly.pf-m-plain` and Carbon's read-only state: no box, the full text colour, on focus the 2 px ring of a borderless element after the 2 px gap (the field has no padding, so a ring right around would touch its letters); "Restart sign-in" beside it is a standalone button. A grey fill would mean "disabled", which a disabled field shows as `Input` does (`--muted`, half opacity). The value as plain text, the strongest practice, needs markup the theme does not change.
   - **Checkboxes:** drawn on the real input as `Checkbox` of the application (`appearance: none`, as Primer does; `accent-color` sets neither the border nor the size, nor the colour of the check in Safari): `--choice-size`, the `--input` border, the `--primary` fill with the application's check icon as a mask, and a hit area of `--hit-area` (44 px, 24 px compact). Both are new variables of `globals.css`, which `Checkbox` and `RadioGroupItem` of the application use too. Under forced colours the box takes `CanvasText`, a checked one `Highlight` with the check in `HighlightText`.
   - **Forced colours:** a 2 px outline in `Highlight` only on the focused element; no shadows.
   - **The card:** `--radius-dialog`, `--shadow-raised`, the `--sunken` page background, the brand top border.
   - **Identity-provider buttons:** styled by their button classes, not by the icon classes that Keycloak 26.8 changed (#50992).
   - **Accessibility fixes CSS cannot make** go into the hand-written `js/trybun-accessibility.js`, each a copy of the change of an upstream fix, removed with the Keycloak release that ships it (#692). The first: the read-only username of the one-time code page has no accessible name (keycloak/keycloak#54597, fixed in 27.0.0 by #54660, which points the label to `kc-attempted-username`), found by the axe check of point 13.
6. **Mark, font and favicon**, copied into the theme's resources:
   - **Mark:** `img/trybun-logo.svg`, a copy of the brand asset `docs/brand/trybun-logo-light-outlined.svg`; the generator refuses one that has a `<text>`.
     - **The asset:** the logo with the wordmark converted to outlines in Manrope ExtraBold. A browser shows an SVG used as an image without the page's web fonts, so a `<text>` wordmark would fall back to another font; the outlined file also serves print and design tools, as `docs/brand/README.md` asks. It is made once by a procedure documented in `docs/brand/README.md`, like the brand PNGs, and remade when the logo changes.
     - **Display:** `#kc-header-wrapper::before`, at no less than the brand's minimum width of 80 px.
     - **Accessible name:** the realm's display name stays in the page for assistive technology.
   - **Font:** the latin and latin-ext WOFF2 files of `@fontsource-variable/manrope` (SIL OFL 1.1) and its licence file.
   - **Favicon:** `img/favicon.ico`, a copy of `docs/brand/favicon.ico`, as in the web application.
7. **Page titles** (WCAG 2.4.2, §13.4):
   - **The format** is the one of the application, `{heading} – Trybun`, from the catalogue entries `app.titlePart` and `app.title`.
     - The generator writes `js/trybun-title-data.js`, which defines the joined pattern of every locale. It is listed before the script in `scripts=`, so both load synchronously with the page as two small files, with no request at run time.
     - The script `js/trybun-title.js` (hand-written, no inline script, no copied template) runs at `DOMContentLoaded`. It takes the pattern of `<html lang>` and sets `document.title` from `textContent.trim()` of `<h1 id="kc-page-title">`.
     - Without the heading or the pattern, the title stays as Keycloak renders it.
   - **The login heading** `keycloak.login.loginAccountTitle` becomes "Zaloguj się" / "Sign in" (the mark above the card already shows the brand), so the login's title is "Zaloguj się – Trybun", like `signIn.tabTitle` of the application. The tests that assert the old heading change with it (`apps/web/e2e/sign-in.spec.ts`, `apps/server/test/keycloak/realm.integration.spec.ts`).
   - **The texts of the pages** (#694, research and decisions there) follow the application: sentence case and verbs on buttons in English ("Sign in", "Forgot password?", "Send reset link", "Back to sign in", without "«"), the imperative "Zaloguj się" instead of the noun "Logowanie" in Polish, a gender-neutral, conditional confirmation of the reset e-mail (it is shown for unknown accounts too), and "E-mail address" / "Adres e-mail" as the name of the sign-in field. The realm sets `registrationEmailAsUsername` (the user name is the e-mail address, §7.4), so Keycloak shows the `email` label instead of "Username or email". The password-reset page shows its instruction above the field (template copy, see Non-goals). The one-time code page takes its heading from `doLogIn` until `loginOtpTitle` (Keycloak after 26.8.2, #692).
   - **Gate:** a manual test with screen readers on a full page load:
     - NVDA with Firefox and with Chrome on Windows;
     - VoiceOver with Safari on macOS and on iOS;
     - on the sign-in, the password reset and the 2FA set-up.

     The result goes into the implementation pull request with the versions used. If the new title is announced, the script and its data ship as the interim fix. If it is not, the gap of §13.4 is recorded (Changes to the system specification) and tracked by an issue; whether the script still ships for the tab, the history and the bookmarks is Q3.
     - **Result (2026-12-06, implementation pull request (3)):** the maintainer's test announced the new title on the sign-in, the password reset and the 2FA set-up with NVDA (Firefox, Chrome, Windows) and VoiceOver (Safari, macOS and iOS), in the current stable versions of 2026-12-06. The script and its data ship as the interim fix; Q3 does not apply.
   - **Removal:** issue #699 tracks replacing the script when Keycloak offers titles per page through messages (keycloak/keycloak#55459, `loginTitle.<template>`). The titles then become generated theme messages.
8. **The pages covered** are every login template the realm's flows can reach. With today's configuration:
   - `login` (with and without the GitHub, Microsoft and Google buttons, and with an error);
   - `login-reset-password` and the "e-mail sent" `info`;
   - `login-update-password` (after the reset link);
   - `login-config-totp`, `login-otp` and its choice between several OTP credentials;
   - `login-update-profile` / `VERIFY_PROFILE`;
   - the first broker login pages: `idp-review-user-profile`, `login-idp-link-confirm`, re-authentication (`login`);
   - `login-page-expired`, `error` and `info`.

   A new flow that reaches another template brings it into the tests of point 13.

### E-mails

9. **The e-mail theme `trybun`** (`email/`, `parent=keycloak`, generated `theme.properties` with `locales`) is set as the realm's `emailTheme` (`docker/keycloak/realm/trybun.yaml`).
   - **Layout:** it overrides only the layout macro `html/template.ftl`, with the mark, a brand top border, the card on the `--sunken` background and a footer with the product name. The generator writes the template with the token values inlined, since e-mail clients do not read custom properties.
   - **Page templates:** the page templates of the e-mails (`html/*.ftl`, `text/*.ftl`) stay Keycloak's. The plain-text e-mails keep Keycloak's plain layout, with Trybun's texts.
   - **Language:** the e-mail goes out in the language of the user's `locale` attribute (set by the API, §13.1), else the realm's default.
10. **The mark in e-mails** is `img/trybun-logo-light.png`, a copy of the brand asset `docs/brand/trybun-logo-light-email.png`:
    - the mark shown 160 px wide on a rounded plate in the card colour (#ffffff, clear space of the crossbar), 2× its display size (352 × 108 px), made once from the outlined SVG by the procedure of `docs/brand/README.md` (Chromium through Playwright, grayscale antialiasing), like the other brand PNGs. The plate, not a transparent background: a client that inverts the e-mail in dark mode (Gmail for iOS, Outlook for Windows) does not invert images, and Gmail strips `prefers-color-scheme`, so only a background inside the image keeps the dark mark readable (decided on #685);
    - loaded from `${url.resourcesUrl}` with `width`, inline `max-width` and `alt="Trybun"`;
    - no SVG (Gmail rasterizes it, Outlook 2007–2016 does not show it), no data URI, no CID.
11. **Texts:**
    - **The rule:** every e-mail of Keycloak's `base` e-mail theme that a user of the realm can receive gets Trybun's subject, plain-text body and HTML body. An e-mail is "receivable" when a setting an Administrator can change in Keycloak (§15.5) can send it, even if the realm has it off today. At 26.8.2 these are:
      - the password reset (`passwordReset*`) and the action e-mail (`executeActions*`, with the `requiredAction.*` names it lists);
      - the e-mail verification (`emailVerification*`), also with a code (`emailVerificationBodyCode`);
      - the confirmation of an e-mail change (`emailUpdateConfirmation*`);
      - the organization invitation (`orgInvite*`, also `orgInviteBodyPersonalized*`);
      - the identity-provider link (`identityProviderLink*`);
      - the event e-mails of the `email` event listener (`event*`: failed sign-in, removed and updated credentials, password and OTP, temporary and permanent lockout);
      - the notifications of Keycloak's workflows (`workflow-notification`: `accountNotification*`, `accountDisableNotification*`, `accountDeleteNotification*`). The `workflows` feature is enabled by default in 26.8.2 (checked on the pinned image through `/admin/serverinfo`). The template picks its subject and body keys at run time (`msg(subjectKey…)`, `msg(messageKey…)`), so the snapshot test records which keys it can pick. An Administrator's own `customMessage` stays as written;
      - the link-expiry units (`linkExpirationFormatter.timePeriodUnit.*`), in the genitive the Polish sentence needs.
    - **Excluded, with the reason:**
      - `email-test`: sent only to an Administrator who tests the SMTP settings in the admin console (Non-goals);
      - `verifiable-credential-offer`: it belongs to the preview feature `oid4vc-vci`, disabled by default and not enabled in `compose.yaml` (checked through `/admin/serverinfo`). Enabling it brings its e-mail into this rule.
    - **Where they come from:** the `keycloak.email` sub-namespace of the catalogues, generated into `email/messages/messages_<locale>.properties`.
12. **Guard against upstream changes** (`apps/server/test/keycloak/email-theme.integration.spec.ts`, next to the check of the copied templates of #694 and with its reading of the themes jar (`themes-jar.ts`), in the Keycloak integration tests that the required job "Tests and coverage" runs with Docker; decided on #685 instead of an own Vitest project and CI job, which would give the same check with one more job and one more required check):
    - **Image:** the test uses the Keycloak image of `compose.yaml`, like `apps/server/test/keycloak/keycloak.ts`, and reads the themes JAR from it without starting Keycloak.
    - **Arguments:** for every overridden e-mail key it records, in a snapshot, and compares:
      - the `msg("…", …)` calls of the `.ftl` files, by their argument expressions, not only their number;
      - the placeholders of the key in Keycloak's `messages_en.properties`, which also covers the keys formatted in Java (subjects such as `identityProviderLinkSubject`, `orgInviteSubject`, the `linkExpirationFormatter.*` units and the `requiredAction.*` names).

      It fails on any difference. Example: commit bacb4136b on Keycloak's `main` changed `{3}` of `executeActions` from text to an `<ol>` list without changing the number.
    - **Templates:** it fails when the `base` e-mail theme has a template that point 11 neither covers nor excludes, so a new e-mail of a Keycloak update cannot go out with Keycloak's texts unnoticed.
    - **On a Keycloak update:** the texts, the expiry units and the snapshot change together.

### Tests

13. **Sign-in pages:** the existing Playwright E2E of `apps/web` reaches Keycloak in CI (job "E2E and Lighthouse").
    - **What it checks:** on every page of point 8 that the E2E environment reaches, in every language of the catalogues, on a phone, a tablet and a desktop, it asserts through computed styles and bounding boxes:
      - brand colours on the primary button, links and focus;
      - Manrope as the computed font and loaded;
      - only Trybun's colours: every colour of a visible element and of its `::before` and `::after` (text, background, visible borders, outline, text decoration, shadows, SVG fill and stroke) is the value of a `--trybun-*` token, `transparent` or the element's text colour; an element hidden by `visibility` (a tooltip) counts;
      - every target of point 5 at least 44 px high on phones and tablets, a button without text (an icon) also 44 px wide;
      - field boundaries of at least 3:1;
      - the focus indicator of each kind of control, an invalid field and the gap of a filled button included: each page names the kinds it has, every one must be checked and an unknown control fails;
      - with a dark `colorScheme`, a light page and no `pf-v5-theme-dark`;
      - under Chromium's `forcedColors: 'active'`, for every kind of control, the 2 px `Highlight` outline only on the focused element (around the box of a field), and none at rest;
      - the title of point 7, when the script ships.
    - **The "e-mail sent" page:** the notice after a password-reset request for an unknown account (Keycloak shows the same notice and sends no e-mail) is one of the reached pages.
    - **The axe check** of `accessibility.ts` runs on these pages too.
    - **No screenshot comparison.** It would be a new pattern, and it cannot prove colours or sizes.
    - **Pseudo-locale:** the width checks of §2.9 in `en-XA` do not apply. `en-XA` is not a language of Keycloak (§13.1), and Keycloak's own texts cannot be pseudo-localized.
    - **Unreachable pages:** each page the E2E environment cannot reach (the first broker login pages and the identity-provider buttons, without a provider; the 2FA set-up, if every seeded account already has OTP) is named in the test with the reason, and #691 tracks them until the E2E stack can reach them, e.g. with a provider realm.
14. **E-mails:** a password-reset E2E with its own account (not a seeded account of `auth.setup.ts`):
    - it reads the e-mail from Mailpit, which the E2E environment already runs;
    - it checks the mark, the brand border, the footer, the subject and the language of the account;
    - it follows the link to `login-update-password`.

    Reading Mailpit is a new test pattern; the implementation proposes it under Rule 12 (§18).

### Updates of Keycloak

15. **On the move to Keycloak 27** (#692) the hand-written `css/trybun.css` and `js/trybun-title.js` are migrated to `keycloak.v3` (PatternFly 6), with Keycloak's migration script `migrate-login-theme-pf5-to-pf6.mjs` as a starting point. The generator changes the `parent` and the parent's stylesheet in `theme.properties`. The fix of keycloak#54597 leaves `js/trybun-accessibility.js`. The copy of `login-reset-password.ftl` (#694) is made again from the new upstream template (on upstream main it moved to `base/login`, with `autocomplete="username"`, still `doSubmit` and the `info` section), with the same changes, and its header names the new upstream templates; the Polish `loginOtpTitle` is added. Tokens, mark, font, e-mail theme and texts stay.
16. **On every Keycloak update** the checks of §2.10 apply, plus the snapshot test of point 12, the E2E checks of points 13 and 14 and the check of the copied templates (Non-goals): a changed upstream template is merged into the copy before its sha256 and version are updated.

## Changes to the system specification

| Section | Change |
|---|---|
| §13.1 | Login screens *and Keycloak e-mails* are translated: the texts of the e-mail theme are generated from the catalogues like the login messages, and e-mails follow the user's language. |
| §13.4 | Page titles: the sign-in pages of Keycloak get `{heading} – Trybun` from a script of the theme until Keycloak offers titles per page (or, if the screen-reader test fails: a recorded exception, tracked by an issue, until then). Targets, field boundaries, the focus indicator of each kind of control and forced colours apply to the sign-in pages. |
| §7.4 | *Users cannot change their e-mail address themselves*: names the realm settings that make it so (`registrationEmailAsUsername`, user name not editable), #694. |
| §15.5 | *Automatic Keycloak configuration*: the realm sets the e-mail theme `trybun`. The login theme is light only (`darkMode=false`) until the application has a dark theme. |
| §2.14 *Automated quality gates*, row *Generated code* | Adds the Keycloak theme: `theme.properties`, the login and e-mail messages, the tokens with their `@font-face` rules, the title data and the e-mail layout template, generated from `@trybun/ui` and `@trybun/i18n`; the mark, its PNG and the favicon copied from `docs/brand/`, the font files with their licence copied from `@fontsource-variable/manrope`, and the hand-written stylesheet and scripts copied from `docker/keycloak/theme-sources/`, each named by its content hash (#690). |
| [`docs/brand/README.md`](../../docs/brand/README.md) | New assets: the outlined logo and the e-mail PNG, with their procedure. Copies of the mark: the Keycloak themes, next to the copies of the web application. |

New or changed glossary terms (code identifier, EN/PL labels):

- None. The heading `keycloak.login.loginAccountTitle` changes to "Sign in" / "Zaloguj się", the labels of the application.

Also:
- `.ai/memory/keycloak.md`: the theme files, the snapshot test, what to check on a Keycloak update and at 27.
- `README.md`, where it lists the generated files and the Vitest projects.
- The comment in `docker/keycloak/realm/trybun.yaml` that says "Keycloak sends no e-mails (ADR 0009)": the password reset is on.
- `packages/ui/src/styles/globals.css`: the width variables of point 5.
- `turbo.json` (the root task), the root `package.json` (the devDependencies, `keycloak-theme`, `build`, `lint`); the guard of point 12 is an integration test of `apps/server`, so no own Vitest project or CI job.
- Maintainer action: none – the guard runs in the required job "Tests and coverage" (decided on #685, replacing the own `keycloak-theme` job).

No user documentation (`docs/user/`): the sign-in does not change in behaviour.

## Open questions

Implementation must not start until every question has an answer.

1. **Assumption to confirm – where the generator lives.** It moves from `packages/i18n/scripts/generate-keycloak-theme.js` to the root `scripts/` folder, since it now reads several packages and `docs/brand/`, and it owns the whole theme folder. **Answer:** yes, root `scripts/`, unit tests in the `scripts` Vitest project (maintainer, 2026-12-05); the Docker test has its own project (review 2).
2. **Assumption to confirm – order of the implementation.** Three pull requests:
   - (1) the brand assets, the generator, the tokens, the mapping layer, the mark, the font, the favicon, `darkMode=false` and the E2E checks of point 13;
   - (2) the e-mail theme, the PNG mark, the texts, the snapshot test and the e-mail E2E of point 14;
   - (3) the screen-reader test and, depending on its result, the title script or the recorded exception.

   **Answer:** yes, three pull requests in this order (maintainer, 2026-12-05).
3. **If screen readers announce the old title** (point 7): ship the script anyway, because the tab, the history and the bookmarks still gain a unique title, and record the gap only for screen-reader users? Or leave the script out and record the gap, as decided on #685? The first is the authors' own reasoning; no source was found either way. **Answer:** decided after the screen-reader test, before pull request (3); the question matters only if the test fails (maintainer, 2026-12-05).

## Acceptance criteria

- [ ] Every page of point 8 that the E2E environment reaches shows Trybun's colours, Manrope and the mark, in every language of the catalogues. The E2E checks of point 13 pass. Each unreachable page is named in the test and tracked by an issue.
- [ ] The wordmark of the mark is drawn in Manrope (outlines), not in a fallback font.
- [ ] Every colour, length and shadow of `css/trybun.css` comes from `--trybun-*`; a test fails on a literal. `pnpm lint` fails when any file of the theme folder differs from what the generator writes or copies.
- [ ] The targets of point 5 are at least 44 × 44 px on phones and tablets.
- [ ] Field boundaries reach 3:1. Focus follows §13.4 for each kind of control. Under forced colours the 2 px `Highlight` outline shows on the focused element only.
- [ ] With a dark system setting the pages stay light; `<html>` never gets `pf-v5-theme-dark`.
- [ ] The realm name stays available to assistive technology. No login message contains markup. The catalogues hold no raw HTML; e-mail bodies use only the allowed rich-text tags.
- [ ] Page titles: the screen-reader test is recorded in the implementation pull request. Then either every page of point 8 has `{heading} – Trybun`, or §13.4 records the exception and an issue tracks it. In both cases an issue tracks the move to `loginTitle.<template>`. The login's title is "Zaloguj się – Trybun" / "Sign in – Trybun".
- [ ] Every e-mail of point 11 has Trybun's subject, plain-text and HTML body from `@trybun/i18n`, in every language of the catalogues, with the PNG mark, the brand border and the footer in HTML. The password-reset E2E of point 14 passes. Polish expiry phrases are grammatical for 1, 2, 5, 12 and 22 of each unit (unit test of the generator).
- [ ] The snapshot test fails when an argument expression of an overridden key changes, or when the `base` e-mail theme gains a template that point 11 neither covers nor excludes.
- [ ] Issues exist for the move to `keycloak.v3` at Keycloak 27 and for the replacement of the title script.
- [ ] Works on phone, tablet and desktop (Rule 9).
- [ ] User documentation and product tour updated where relevant (Rules 3, 4): none expected, since the behaviour does not change.

## Changelog

- 2026-12-05 – Created from the research and the decisions on #685.
- 2026-12-05 – Review 1 (#689): outlined mark, one generator for the whole theme, title data from the catalogues, the login heading "Sign in", focus by kind of control, every reachable page, all five e-mails, Manrope from `@fontsource-variable/manrope`, E2E checks instead of screenshots.
- 2026-12-05 – Answers to Q1–Q3.
- 2026-12-05 – Review 2 (#689): rich-text tags instead of raw HTML, outlined logo and e-mail PNG as brand assets, root devDependencies and wiring, own Vitest project for the snapshot test, the rule for e-mails with exclusions, synchronous title data, select and checkboxes, the password-reset E2E with Mailpit, tracked unreachable pages.
- 2026-12-05 – Review 3 (#689): `workflow-notification` covered (workflows on by default), HTML keys by the suffix `Html` with escaped literals and `<br></br>`, snapshot of the placeholders of Java-formatted keys, sub-namespaces `keycloak.login` and `keycloak.email`, the turbo root task, exact versions, the required check, ChoiceFormat for 0.
- 2026-12-05 – Approved by the maintainer (merge of #689).
- 2026-12-05 – Implementation pull request (1): `postcss` resolves to 8.5.32; the favicon by the file `img/favicon.ico` instead of the `favicons` property; the mark as `img/trybun-logo.svg`; width variables in `globals.css`; links as tall as a control on large screens; `js/trybun-accessibility.js` for keycloak#54597; issues #690 (stale theme after an update), #691 (unreachable pages), #692 (Keycloak 27).
- 2026-12-06 – Review 1 (#693): status colours, inline alert backgrounds, the `*--dark-*` variables and the "Restart login" tooltip in the mapping layer; no PatternFly shadow on the card below 576 px; the colour check as an allow-list of the tokens instead of "no PatternFly blue"; the "e-mail sent" page; the focus check covers the kinds of control each page names, invalid fields and the gap of a filled button.
- 2026-12-06 – Review 1 (#693), m1 and m2: checkboxes as the application's (`appearance: none`, `--choice-size`, `--hit-area`); the password toggle and "Restart login" are bordered as part of their field (point 5 named the toggle borderless). The change-password page with its checkbox joins the E2E pages in implementation pull request (2); a manual measurement with `rememberMe` on is recorded on #693.
- 2026-12-06 – Review 1 (#693), m3 and m4: outlined buttons as the application's outline button; the read-only username without a box; disabled fields as `Input`. The identity-provider buttons were measured by hand with a temporary provider (#691).
- 2026-12-06 – Review 1 (#693), m9 and m10: the width of icon buttons; forced colours for every kind of control and at rest, which found the read-only username without the `Highlight` outline.
- 2026-12-06 – Review 1 (#693), m5–m7: the literal test allows only `--trybun-*` and own variables and reads named colours from `color-name`; `--check` walks the whole theme folder; compact tokens include derived ones.
- 2026-12-06 – Review 1 (#693), m8, m11 and nits: the E2E reaches the pages through a page object with role locators in both languages, and a fixture closes every context; links get their ring without a gap, as `TextLink`; the local size variable of the theme is `--theme-control-block-size`.
- 2026-12-06 – Review 2 (#693), major: disabled buttons keep the colours of their kind at half opacity; the colour check runs again with the buttons disabled.
- 2026-12-06 – Review 2 (#693), minors: `--pf-v5-global--Color--light-100` mapped; the literal test allows only the theme's own variables (not PatternFly's) and system colours only under forced colours; the forced-colours rule names the controls whose focus rule outweighs it; a checked, disabled checkbox takes `GrayText`. `:indeterminate` is left out on purpose: a Keycloak form cannot set it without a script, so it has no consumer.
- 2026-12-06 – Review 2 (#693), nits: the focused part of a joined group is drawn above its neighbour (its ring showed on three sides only); the forced-colours check compares the kinds it covered; the read-only username keeps the gap of the focus ring (no padding); files git ignores do not stop the generator.
- 2026-12-06 – Review 3 (#693), nits: point 5 and the generator paragraph describe the current state; `git check-ignore` with NUL-separated paths; the literal test ignores strings and font keywords and knows WebKit's own colours; a disabled button joined to a field keeps the card background.
- 2026-12-06 – #694: the texts of the sign-in pages (sentence case, verbs, Polish imperative, conditional reset confirmation, "E-mail address"), `registrationEmailAsUsername` in the realm, and the copy of `login-reset-password.ftl` with its upstream check, an exception to the rejection of template copies.
- 2026-12-06 – Review 1 (#697): `missingUsernameMessage` overridden; the reset instruction is the field's description (`aria-describedby`, the copy renders the field and also names `field.ftl`); „Wróć do logowania”, „Spróbuj innej metody”, "Restart sign-in" / „Zacznij logowanie od nowa”; one name of the link ("password reset link"); point 15 names the copied template.
- 2026-12-06 – Review 2 (#697): "Back to sign in" in point 5; „Podaj adres e-mail.” as the application's required-field messages; the template check reads the jar with `yauzl`, the server's ZIP library.
- 2026-12-06 – Implementation pull request (2), step 4 (decided on #685): the e-mail mark is shown 160 px wide on a plate in the card colour instead of a transparent background, for e-mail clients that invert colours in dark mode.
- 2026-12-06 – Implementation pull request (2), step 5 (research and decisions on #685): the e-mail layout is one fluid column of at most 600 px with an Outlook-only ghost table and `role="presentation"`, `color-scheme: light only`, system fonts, the mark in its own cell so it lines up with the text (the product name as text when Keycloak has no `url`), a footer with the product name and why the e-mail was sent (`emailFooterReason`), a localised `aria-roledescription` (`emailRoleDescription`), `<title>` and `aria-label` from `subject`; no preheader.
- 2026-12-06 – Implementation pull request (2), step 6a: Trybun's texts of the password reset and the action e-mail, the 14 required-action names (every one an Administrator can enable) as lower-case instructions for the list of the action e-mail, the link-expiry units in the Polish genitive; the realm uses the e-mail theme. Long link addresses break inside the body (Keycloak's sanitizer removes styles of the links).
- 2026-12-06 – Implementation pull request (2), step 6b: Trybun's texts of the e-mail verification (with a link and with a code), the confirmation of an e-mail change, the organization invitation (also personalized) and the identity-provider link.
- 2026-12-06 – Implementation pull request (2), step 6c: Trybun's texts of the event e-mails (failed sign-in, changed and removed password, authenticator app and sign-in methods, temporary and permanent lockout) and of the workflow notifications (days as a plural). Every e-mail of point 11 now has Trybun's texts; only `email-test` and `verifiable-credential-offer` keep Keycloak's (excluded). The footer line names the account or an invitation (an invitee may have no account).
- 2026-12-06 – Implementation pull request (2), step 7 (decided on #685): the guard against upstream changes is `apps/server/test/keycloak/email-theme.integration.spec.ts` in the required job "Tests and coverage", with the jar reading shared with the check of the copied templates, instead of an own Vitest project and CI job; no required check to add. It also checks that every message of the e-mails and every required-action name has Trybun's text in every language and that no text uses an argument its template does not pass.
- 2026-12-06 – Implementation pull request (2), step 8 (pattern approved on #685): the password-reset E2E reads the e-mail from Mailpit (`e2e/mailpit.ts`) for an account created through an invitation (`e2e/end-user-account.ts`), checks the subject, the language, the mark, the footer and the width at 390 px, and follows the link; the new password page (`login-update-password`, with its checkbox) is a page of `keycloak-theme.spec.ts`. Its heading and button stay Keycloak's texts.
- 2026-12-06 – Review 1 (#698): links named by their action with a fallback address (point 2), dates with their zone, the realm name in apposition in Polish („w systemie {0}”), workflow notices without the free-text reason and without repeated lines, the expiry units of the catalogues tested for 1, 2, 5, 12 and 22, the guard also for Java-formatted keys; README, AGENTS.md, §2.14, §13.1 and §15.5 describe the e-mail theme.
- 2026-12-06 – Review 2 (#698): the guard checks that a named link, its fallback and the plain-text address use one argument; workflow notices and the verification e-mail say each fact once; the Keycloak service gets `TZ` from `TRYBUN_DEFAULT_TIME_ZONE`, and the user's own zone is a recorded gap.
- 2026-12-06 – Implementation pull request (3): the page titles `{heading} – Trybun` (`js/trybun-title-data.js` generated, `js/trybun-title.js` by hand), shipped after the screen-reader test announced them; removal tracked by #699. The fields of the sign-in pages clip their content, so a select or a browser's autofill colour keeps the rounded corners (reported by the maintainer).
- 2026-12-08 – #690: content-hashed names for the stylesheets, scripts, fonts and images of the login theme, the favicon by the `favicons` property again (now to name its hashed file), the hand-written resources moved to `docker/keycloak/theme-sources/trybun/` (point 3).

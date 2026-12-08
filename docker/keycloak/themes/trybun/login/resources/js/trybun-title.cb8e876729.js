// Copied from docker/keycloak/theme-sources/trybun/login/resources/js/trybun-title.js by scripts/generate-keycloak-theme.js. Do not edit: edit the source and run `pnpm keycloak-theme`.
// After an edit run `pnpm keycloak-theme`: it copies this file into
// docker/keycloak/themes/trybun with its content hash in the name (#690).
// The title of every sign-in page in the format of the application, `{heading} – Trybun` (WCAG
// 2.4.2, §13.4; change specification 2026-12-05-keycloak-sign-in-theme.md, point 7): keycloak.v2
// gives every page the same title (keycloak/keycloak#52422). The patterns of the languages come
// from `trybun-title-data.js`, generated from `app.titlePart` and `app.title` of the catalogues.
// Removed when Keycloak titles its pages through messages (keycloak/keycloak#55459).
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const titles = window.trybunTitles ?? {};
  const language = document.documentElement.lang;
  const pattern = titles[language] ?? titles[language.split('-')[0]];
  // The heading without the HTML comment naming the template that Keycloak writes into it.
  const heading = document.getElementById('kc-page-title')?.textContent.trim();
  if (pattern !== undefined && heading) {
    document.title = pattern.before + heading + pattern.after;
  }
});

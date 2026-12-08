// Copied from docker/keycloak/theme-sources/trybun/login/resources/js/trybun-accessibility.js by scripts/generate-keycloak-theme.js. Do not edit: edit the source and run `pnpm keycloak-theme`.
// After an edit run `pnpm keycloak-theme`: it copies this file into
// docker/keycloak/themes/trybun with its content hash in the name (#690).
// Accessibility fixes of keycloak.v2 that CSS cannot make (change specification
// 2026-12-05-keycloak-sign-in-theme.md). Each mirrors an upstream fix and is removed when the
// Keycloak release that ships it is installed (#692).
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // keycloak/keycloak#54597, fixed in Keycloak 27.0.0 (#54660): on the pages after the username
  // (the one-time code, the password of a known user) the read-only username has no accessible
  // name, because its label still points to the `username` field of the login form.
  const attempted = document.getElementById('kc-attempted-username');
  const label = document.querySelector('label[for="username"]');
  if (attempted !== null && label !== null && document.getElementById('username') === null) {
    label.htmlFor = 'kc-attempted-username';
  }
});

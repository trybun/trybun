# 0022 – A page that reads data shows a skeleton while its route loads

- Status: accepted
- Date: 2026-12-13
- Deciders: the maintainer (`@dtk7c2`), who decided skeletons for route loads and the delay of about 1 s on 2026-12-11 ([decisions of step 3 of #719](https://github.com/trybun/trybun/issues/719#issuecomment-7614911028), decision 6) and the placement, the status codes, the shapes, the animation and the accessibility on 2026-12-13 ([decisions of step 3d](https://github.com/trybun/trybun/issues/719#issuecomment-7680735265), on the [research](https://github.com/trybun/trybun/issues/719#issuecomment-7680729407)), and accepted this record after the QA of #750 on 2026-12-14
- Specification: [§18.2](../spec/18-code-patterns.md#182-quick-reference), [§18.5](../spec/18-code-patterns.md#185-web-application)
- Issues: #719 (step 3d), #749 (found on the way)

## Context and problem statement

§18.5 asked for `loading.tsx` with skeletons, and no page had one: a navigation to a page that
reads data on the server kept the old page until the new one was rendered, without a sign that
anything happened; without a `loading.tsx`, Next.js does not prefetch a dynamic route at all.

A `loading.tsx` is a `<Suspense>` boundary around the page. Once its fallback has rendered, the
response is streaming and its status is sent: the Next.js 16.4.6 documentation (`loading.md`,
"Status codes") says that a `notFound()` below it is then served with `200` and
`<meta name="robots" content="noindex">`, and that a `redirect()` becomes a redirect in the
browser. A test in Trybun confirmed it: a bare `loading.tsx` in the Administrator panel turned the
`404` of its E2E tests into `200`.

Where should a page show a skeleton, of what shape, and what happens to the status codes?

## Decision drivers

- Established practice of skeletons (shadcn `Skeleton`, Primer `SkeletonBox` and `SkeletonText`,
  Polaris `SkeletonPage`, Carbon, GitLab Pajamas, Atlassian, Cloudscape, Plane; NN/g "Skeleton
  Screens 101"): the shape of the content, nothing for a fast load, no shapes for actions.
- WCAG 2.2: 2.2.2 (motion that starts by itself stops within 5 s), 2.3.3 and
  `prefers-reduced-motion`, 4.1.3 (the new content is no status message), forced colours (CSS
  Color Adjustment 1, §3.1).
- §18.5: no cross-request caching of API data, so Cache Components and partial prefetching are
  no option now.
- Rule 6: the shapes are shared parts, not drawn page by page.

## Considered options

1. **A `loading.tsx` beside each page that reads data on the server.**
2. **One `loading.tsx` per route group or section** – the fewest files; a test in a minimal
   Next.js 16.4.6 app showed no fallback for `/list` → `/list/1` (Next.js shows the deepest
   boundary it has prefetched), the shape of one page for all, and every `404` and redirect of the
   group turned into `200`.
3. **No skeletons, a pending link (`useLinkStatus`) or a progress bar** – "a quick patch" in the
   documentation of Next.js, and dynamic routes stay unprefetched.
4. **Skeletons only where no page can answer `404` or redirect** – keeps every status code, but the
   most frequent navigation, a list to its record, gives no feedback.

For the status codes: accept `200` with `noindex`; give such pages no skeleton (option 4); or
check before the response starts – in Proxy, which cannot ask the API about permissions (§18.5),
or in a layout above the skeletons.

## Decision outcome

Option 1, with the maintainer's choices:

- A `loading.tsx` beside each `page.tsx` that reads data on the server – 13 pages –, none for a
  route group or a section. A `loading.tsx` wraps every route below its folder, so a page with
  routes below it sits with its `loading.tsx` in the route group `(index)` (Next.js, "Opting for
  loading skeletons on a specific route"): each skeleton wraps its own page only, and a test checks
  that no page is wrapped by another page's skeleton (review of #750). A page that redirects gets
  none (the portal root, the portal's new
  ticket, the resolution confirmation, `projects/[projectId]`), nor a page without a read of the
  API (sign-in, set-up, invitations, help, the team home, the settings).
- **The Administrator panel keeps its `404`**: its layout, above the skeletons of its pages, checks
  `open_administration` of the signed-in account with `getAdministrator`, the check of its pages –
  on the account the shell has already read in the request – and answers others with the not-found
  page. Its pages still ask the API, which decides
  every access (§14.4). Tested: the E2E tests of the panel and its organizations pass with the
  skeletons, their `404` included.
- **A record that does not exist or is invisible** – a ticket of the team or the portal, an
  organization, the settings of a project, a project of the portal – answers a page load with
  `200`, the not-found page and `noindex`. Its check is the read of the record, which cannot stand
  before the skeleton without emptying it of its purpose. A client-side navigation was never
  affected. The E2E tests of the not-found pages assert `200` and `noindex`.
- The shapes are composed from `Skeleton` (a box), `SkeletonText` (a line as high as the font of
  its text style, with half the leading as margin – Primer's technique, so nothing moves when the
  text arrives) and `SkeletonGroup` of `@trybun/ui`, into the page skeletons of
  `features/app-shell` (a list, a record, a form). A page whose title is a fixed text renders its
  real `PageHeader`; actions get no shape; widths are fixed, as the server renders them.
- Nothing shows for about 1 s, in CSS alone (`animation-delay`, `fill-mode: both`), so the server's
  HTML holds it back before any script; no minimum time. The shapes pulse twice only without
  reduced motion – an opacity change, which stops before 5 s –, and forced colours draw them as an
  outline in the colour of the text (Primer).
- The shapes are `aria-hidden`; one visually hidden, static "Loading the page…" is the text of the
  group. No live region and no `aria-busy`: the skeleton is replaced, not changed, screen readers
  barely honour `aria-busy`, and the router of Next.js announces the title of the new page.

### Consequences

- Every navigation to a page that reads data shows its shape after 1 s at the latest, and Next.js
  prefetches the skeletons of dynamic routes.
- A page load of a missing record no longer answers `404`: logs and monitoring see `200`, and the
  page carries `noindex`. The status of a page that should refuse must be decided in a layout above
  the skeletons.
- The redirect of a ticket's lower-case identifier to its canonical upper-case address
  (`getTicketPage`) runs after the skeleton has started, on the ticket pages of the team and the
  portal: a page load answers `200` and the browser follows the redirect, where it answered `307`.
- Until React reveals a streamed page in place of its skeleton – up to about 300 ms after the load
  (React 19's throttled reveal) – the page's HTML is also in a hidden element: an E2E test that
  finds a text with `getByText` right after a page load filters for the visible one.
- The contrast of the shapes is about 1.2:1; whether skeletons need 3:1 (WCAG 1.4.11) was left
  open in w3c/wcag#2048, and 3:1 would read as content. A known compromise.
- Found on the way, not caused by this decision: a prefetch of a link runs the `generateMetadata`
  of its page, with or without a skeleton – #749.

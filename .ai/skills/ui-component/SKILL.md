---
name: ui-component
description: Add a UI component to @trybun/ui in Trybun – from shadcn/ui on Base UI, adapted to the design tokens, 44 px touch targets, translations and accessibility, with stories for all states and the phone, tablet and desktop viewports.
---

# Add a UI component

Rules: [§2.6](../../../docs/spec/02-agent-rules.md) (Rule 6), [§2.9](../../../docs/spec/02-agent-rules.md) (Rule 9), [§13.4](../../../docs/spec/13-non-functional.md), [§18.6](../../../docs/spec/18-code-patterns.md). Reference implementation: [`button.tsx`](../../../packages/ui/src/components/button.tsx) and [`button.stories.tsx`](../../../packages/ui/src/components/button.stories.tsx). Pitfalls: `.ai/memory/shadcn.md`.

1. **Check what exists** in `packages/ui/src/components/`; extend or compose an existing component instead of adding a similar one. The same element needed a second time becomes a shared component, never a copy ([§2.6](../../../docs/spec/02-agent-rules.md) "The second use makes a component").
2. **Add it from shadcn/ui** (Base UI flavour, never `-b radix`): `pnpm --filter @trybun/ui exec shadcn add <component>`. Use the documentation pages under `/docs/components/base/`. Add the dependencies the CLI did not install (it may skip `class-variance-authority`, `lucide-react`) with `pnpm --filter @trybun/ui add`.
3. **Adapt before first use**:
   - Tokens only: replace arbitrary values (`text-[0.8rem]`, `min-w-[96px]`, `rounded-[min(…)]`) and Tailwind palette colours (`bg-black/10`) with theme tokens (`globals.css`). Focus rings are `ring-ring` at full opacity. A new token is a change of `docs/brand/README.md` for human approval.
   - Touch targets: interactive elements 44 px (`h-11`, `size-11`, `min-h-11`), compact only with `xl:pointer-fine:`; form fields 16 px text below that.
   - Texts owned by the component (screen-reader labels, close buttons) come from the `ui` namespace of `packages/i18n/messages/*.json` through `useTranslations('ui')`; content comes through props and children.
   - Phones: overlays are bottom sheets; elements at the bottom edge use `pb-safe-offset-*`.
   - Patterns of [§18.5](../../../docs/spec/18-code-patterns.md): no `useMemo`, `useCallback`, `memo` or `forwardRef`; `render` instead of `asChild`; colour never the only cue of a state.
   - Focus and forced colours ([§18.6](../../../docs/spec/18-code-patterns.md)): beside a focus ring write `focus-visible:outline-hidden`, never `outline-none` (the lint rejects it; components of the shadcn registry arrive with it); the highlighted item of a list gets `data-highlighted:outline-hidden data-highlighted:-outline-offset-2`; an element that takes the focus by script and shows none is `focus-unmarked`. A mark of a state must survive forced colours, which remove backgrounds and shadows and draw transparent borders: draw it by a border or give the fill a colour of the system in the `forced-colors` block of `globals.css`, keep a place by padding and not by a transparent border, and assert it in the story of the state.
4. **Stories** `<component>.stories.tsx` next to it, following `button.stories.tsx`: one story per state (default, variants, disabled, invalid, open, loading, empty, error – whichever apply), a `play` function for the main interaction, and `Phone`, `Tablet` and `Desktop` stories with `globals: viewport(…)` that check the Rule 9 behaviour (target sizes, bottom sheet). Query by role or label, never by class.
5. **Run** `pnpm --filter @trybun/ui test` (every story in light and dark with axe, and a third time in forced colours with the check of the focus indicators; a story whose test reads colours as written is tagged `authored-colours`; Chromium installed once with `pnpm --filter @trybun/ui exec playwright install chromium`) and `pnpm --filter @trybun/ui lint`, look at the component in `pnpm storybook` in both themes and languages, then the [`verify-change`](../verify-change/SKILL.md) skill.

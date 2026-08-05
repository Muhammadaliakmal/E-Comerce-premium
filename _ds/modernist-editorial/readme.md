# `_ds/modernist-editorial` — token source of truth

This directory is the **token source of truth** for CartFlow's Modernist / Editorial
Industrial visual system. `CLAUDE.md` Article 0 ranks it at precedence #3 — above
`docs/PLAN.md` — and Article III requires that every colour, font, space, radius, shadow,
and duration in the product resolve to a variable defined in `styles.css`.

## What lives here

`styles.css` defines, in one place:

- **Primitive ramps** — `--color-neutral-100…900`, `--color-accent-100…900`.
- **Semantic roles** — `--cf-bg`, `--cf-surface`, `--cf-raise`, `--cf-tile`, `--cf-text`,
  `--cf-muted`, `--cf-line`, `--cf-hair`, `--cf-accent`, `--cf-accent-press`,
  `--cf-on-accent`, `--cf-ok`, `--cf-warn`, `--cf-error`. These are the **only** layer
  components read for colour, and they are swapped wholesale under `[data-theme="dark"]`.
- **Scale tokens** — `--radius-*` (all `0`), `--space-1…8`, the responsive type scale,
  `--shadow-sm|md|lg`, the motion curves/durations, z-index, and the focus ring.
- **Global utilities** — `.grayscale`, `.hr`, `.hairline`, `.elev-sm|md|lg`.
- **Motion** — the `cf-*` keyframes, the `.cf-stagger` reading-order cascade, and the
  single `prefers-reduced-motion` guard.

## Rules

1. **Change a value once, here.** Never hard-code a colour/space/radius/shadow/duration
   in a component. If a value needs to change, change the token.
2. **Dark mode is a token swap.** Only `--cf-*` roles change under `[data-theme]`. A
   component that redefines a colour is a defect (Article III.7).
3. **Radius is `0`.** The only exception is `border-radius: 50%` on a genuinely circular
   avatar or dot, applied locally — never through a `--radius-*` token.

## Provenance

Reconstructed from `docs/design/CartFlow-Design-System.md` (§2 tokens, §5 motion, §6.3
Style-Dictionary export) after the original export was lost. Semantic values are verbatim
from those tables; the 100–900 ramps are interpolated between the documented anchors
(accent 500 = `#ec3013`, accent 700 = `#ae1800`). Interactive component classes
(`.btn`, `.input`, `.card`, `.tag`, …) are appended by Stage 2 as each primitive is built.

## Consumed by

`apps/web/src/app.css` imports this file and maps its tokens into Tailwind v4 via
`@theme`, so both raw `var(--cf-*)` reads and Tailwind utilities (`bg-canvas`, `text-ink`,
`shadow-lg`, …) resolve to the same source.

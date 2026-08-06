# CartFlow — Motion & Depth Spec

Governed by `CLAUDE.md` Articles IV and V. Where this file and the constitution disagree, the constitution wins.

**The thesis:** CartFlow's motion is _mechanical_, not organic. Nothing floats, drifts, breathes, or glows. Panels hinge. Planes tip. Steps rotate like faces of a solid. The modular grid moves in layers because it has physical depth, not because depth is fashionable. Every animation should read as a well-machined object responding to a hand.

---

## 1. Tokens

```css
--ease-standard: cubic-bezier(0.25, 0.8, 0.25, 1); /* everything */
--ease-exit: cubic-bezier(0.4, 0, 1, 1); /* dismissals only */
--ease-spring: cubic-bezier(0.34, 1.36, 0.64, 1); /* badges, toggles only */

--t-micro: 150ms; /* press, count crossfade */
--t-ui: 260ms; /* hover, chips, buttons */
--t-layout: 420ms; /* sheets, rails, grid morph */
--t-page: 560ms; /* route change ceiling */

--stagger: 30ms;
--perspective: 1200px;
--tilt-max: 6deg;
```

Read these in JS from the computed style — never re-declare the numbers in TypeScript.

**Hard ceiling: 600ms.** Anything longer is a defect, including the turntable snap-back.

---

## 2. Global keyframes

Shipped once, in the token layer.

```css
@keyframes cf-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes cf-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes cf-sheet {
  from {
    transform: translateY(102%) rotateX(8deg);
  }
  to {
    transform: translateY(0) rotateX(0);
  }
}
@keyframes cf-toast {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  12%,
  82% {
    opacity: 1;
    transform: none;
  }
  100% {
    opacity: 0;
    transform: translateY(-6px);
  }
}
@keyframes cf-pop {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes cf-shim {
  0% {
    opacity: 0.5;
  }
  50% {
    opacity: 1;
  }
  100% {
    opacity: 0.5;
  }
}

.cf-stagger > * {
  animation: cf-rise 0.42s var(--ease-standard) both;
}
.cf-stagger > * {
  animation-delay: calc(var(--stagger) * var(--i, 0));
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

The CSS guard alone is insufficient — JS-driven animation ignores it. Wrap the app in `<MotionConfig reducedMotion="user">` **and** branch on `useReducedMotion()` wherever a variant defines a transform.

---

## 3. Shared variants

```ts
// src/motion/variants.ts
export const ease = [0.25, 0.8, 0.25, 1] as const;
export const easeExit = [0.4, 0, 1, 1] as const;

export const view = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.03, delayChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.18, ease: easeExit } },
};

export const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.42, ease } },
};

export const card = {
  rest: { y: 0, boxShadow: '0 0 0 rgba(0,0,0,0)' },
  hover: {
    y: -4,
    boxShadow: 'var(--shadow-lg)',
    transition: { type: 'spring', stiffness: 320, damping: 24 },
  },
  tap: { scale: 0.97, transition: { duration: 0.14, ease } },
};

export const sheet = {
  hidden: { y: '102%', rotateX: 8 },
  show: { y: 0, rotateX: 0, transition: { duration: 0.42, ease } },
  exit: { y: '102%', transition: { duration: 0.3, ease: easeExit } },
};

export const badgePop = { pop: { scale: [1, 1.18, 1], transition: { duration: 0.32, ease } } };
```

---

## 4. Interaction matrix

| Element        | Trigger      | Property                                 | Duration / curve   |
| -------------- | ------------ | ---------------------------------------- | ------------------ |
| Page / view    | Route change | opacity 0→1, y 14→0, children +30ms      | 420ms standard     |
| Product card   | Hover        | translateY −4px + shadow-lg              | 260ms standard     |
| Card tile      | Hover        | scale 1 → 1.045                          | 400ms standard     |
| Add bar        | Card hover   | translateY 100% → 0                      | 260ms standard     |
| Any button     | Press        | scale → .96                              | 140ms standard     |
| Primary button | Hover        | accent → accent-press                    | 180ms standard     |
| Input          | Focus        | bottom border → accent, surface → raise  | 200ms standard     |
| Stepper ±      | Press        | scale .90 + count crossfade              | 120ms standard     |
| Bag badge      | Item added   | scale 1 → 1.18 → 1                       | 320ms **spring**   |
| Toast          | Add / order  | 10px rise + fade, hold 1.5s, exit −6px   | 2000ms total       |
| Bottom sheet   | Open         | hinge: y 102%→0, rotateX 8→0, scrim fade | 420ms standard     |
| Sheet          | Dismiss      | drag-follow, snap or fling               | 300ms exit         |
| Side rail      | Collapse     | width 236→68, labels fade first          | 420ms standard     |
| Breakpoint     | Resize       | width/height/grid-template morph         | 550ms standard     |
| Filter chip    | Select       | background/ink invert                    | 180ms standard     |
| Skeleton       | Loading      | shimmer, opacity .5↔1                    | 1200ms linear loop |
| Step bar       | Advance      | CubeTrack rotateX to next face           | 420ms standard     |
| Spec panel     | Toggle       | rotateY 0 → 180                          | 420ms standard     |

**Rules of use, every page:** one accent action per view · entry is always rise + fade with a 30ms cascade in reading order · hover lifts, press scales — never both at once · layout morphs, content crossfades · nothing exceeds 600ms.

---

## 5. Per-page choreography

Every page. A page without an entry sequence is unfinished.

### Catalog

Hero kicker → display headline → CTAs, each +30ms. The 2px rule **draws** left-to-right (`scaleX 0→1`, `transform-origin: left`, 420ms) — the only place a rule animates. Stat cells cascade. Chip rail slides in from the left, 20px. Grid cascades in reading order. On scroll, `<DepthLayer>` separates rules (`z −60`), tiles (`z 0`), and type (`z 40`). Cards carry `<TiltPlane>`.

### Product

Tile arrives via shared `layoutId` from the grid — it **morphs**, it does not fade. Buy panel cascades right of it. Thumbs stagger. Finish picker inverts on select (180ms). Qty stepper crossfades the count. Add button label counts up to the new line total. `<Turntable>` fades in on mount behind `<Capable3D>`; a drag hint appears once and never again.

### Bag

Line rows cascade. Removing a row collapses its height and fades, with the rows below animating up via `layout`. Quantity change crossfades the count and morphs the total's digits. Summary panel enters after the list. Empty state: headline rises, CTA follows at +80ms.

### Checkout

Step bar rotates via `<CubeTrack>` between steps — never a crossfade. Form fields cascade per section, not per field. Delivery rows invert their square marker on select. Sticky summary enters last. The pay button locks with an inline spinner and a label change to "Processing" — it never becomes a different-sized element.

### Order confirmation

A single orchestrated beat: rule draws → order number rises → line items cascade → total → CTAs. Slowest sequence in the app, still under 600ms end to end.

### Auth

Card hinges in (`rotateX 8 → 0`). Fields cascade. Validation errors slide down 6px and fade — they never shift the layout on appearance, so reserve the message row's height.

### Account

Order rows cascade. Status timeline draws its connecting rule progressively. Tab changes use `<CubeTrack>`.

### Search overlay

Scrim fades, panel hinges from the top edge, input focuses on entry-complete. Results cascade as they arrive, not all at once on settle.

### 404 / error

Display numeral rises. Rule draws. Copy and one CTA follow. Same grammar as every other page — an error page is not an excuse to stop designing.

### Admin

Tables cascade rows to a maximum of 12, then appear instantly — a 200-row cascade is a bug, not choreography. Charts animate their series in over 420ms, once, on first paint only.

---

## 6. Depth components

| Component      | Behaviour                                                                                       | Guard                                |
| -------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------ |
| `<TiltPlane>`  | Pointer-driven, 6° cap both axes, spring return. Radius stays 0. No sheen layer.                | Pointer-fine only; disabled on touch |
| `<DepthLayer>` | Scroll-linked `translateZ` under one shared perspective                                         | Scroll-linked, never time-linked     |
| `<HingePanel>` | `rotateX(8deg) → 0`, `transform-origin: bottom`                                                 | Sheets, panes, dialogs               |
| `<CubeTrack>`  | `preserve-3d` face rotation                                                                     | Step bars, tabs                      |
| `<Turntable>`  | R3F, **orthographic** camera, matte material, one key + one fill, grayscale, Y-drag, arrow keys | Behind `<Capable3D>`                 |
| `<Capable3D>`  | The gate                                                                                        | See below                            |

### The gate

```ts
const capable =
  !reducedMotion &&
  hasWebGL() &&
  (navigator.hardwareConcurrency ?? 2) >= 4 &&
  !(navigator as any).connection?.saveData;
```

When `capable` is false, render the static `.grayscale` product image. **This is the acceptance test for the whole 3D layer: with the gate forced off, every page must still look and work correctly.** The canvas is an enhancement. The store is complete without it.

---

## 7. Performance contract

- Animate `transform` and `opacity` only. Never `width`, `top`, `left`, `filter`, or `box-shadow`.
- `will-change` applied on interaction start, removed on end. Never in a stylesheet.
- 3D chunk: lazy, `IntersectionObserver`-gated, ≤165 KB gzipped (three+R3F WebGL floor; see Article IV), `dpr={[1,2]}`, `frameloop="demand"`.
- Pause every loop when the tab is hidden (`visibilitychange`) or the element is offscreen.
- 60fps sustained under a 4× CPU throttle. Verify in the Performance panel — no purple layout bars during any animation.
- Skeletons reserve exact final dimensions. CLS ≤ 0.05 is a motion requirement, not just a loading one.

---

## 8. Accessibility contract

- `prefers-reduced-motion: reduce` → all transforms dropped, all 3D disabled, opacity retained, durations `0.01ms`. Both CSS and JS paths.
- Every 3D surface has a keyboard equivalent: the turntable takes arrow keys, the flip card has a real button, the cube track is driven by the step buttons.
- Motion never carries information alone. If a state change animates, it also changes text, colour, or `aria` state.
- Toast and cart badge live inside one `aria-live="polite"` region.
- Focus is trapped inside sheets and dialogs and restored to the trigger on close.
- Animated content is never the only signal of a loading state — pair every skeleton with `aria-busy="true"`.

---

## 9. Review checklist

Before any animated surface is called done:

- [ ] Only `transform` / `opacity` animate
- [ ] Duration is a token, not a literal, and is ≤ 600ms
- [ ] Curve is one of the three tokens
- [ ] Entry cascade is 30ms in reading order
- [ ] Hover lifts **or** press scales — not both
- [ ] Reduced-motion verified with OS setting on, in both CSS and JS
- [ ] Keyboard path exists and is equivalent
- [ ] 60fps under 4× CPU throttle
- [ ] No layout shift on entry (dimensions reserved)
- [ ] Works with the 3D gate forced off

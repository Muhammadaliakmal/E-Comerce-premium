# CartFlow — Responsive E-Commerce UI System

**Product:** CartFlow — a direct-to-consumer store for well-made everyday objects.
**Visual direction:** Editorial Industrial (Modernist). Flat surfaces, a visible modular grid, **zero corner radius**, strong 2px rules, one red accent on a near-mono ground, all type set in **Archivo**. Nothing floats, nothing is decorated — alignment and the strength of the dividers do the organising.

> Deviation note: the brief asked for 12px/8px radii. This system is bound to Modernist, where `--radius-*` is `0` on purpose. Elevation and separation come from 2px rules and shadow steps instead. If you need radii, change the token in one place (`--radius-md`) and every component follows.

Live reference implementation: `CartFlow.dc.html` (device switcher, light/dark, four screens, working cart).

---

## 1. Architectural Overview & Component Hierarchy

```
AppShell
├── ThemeProvider              data-theme="light|dark" on <html>; all tokens are CSS vars
├── SideRail          ≥900px   brand · primary nav · department list · account
├── TopBar            all      breadcrumb · screen title · search · theme toggle · bag
├── ViewRouter
│   ├── CatalogView            Hero · StatRow · FilterChips · ProductGrid(ProductCard)
│   ├── ProductView            Gallery(TileImage + Thumbs) · BuyPanel(Price, FinishPicker,
│   │                          QtyStepper, AddToBag, SpecList)
│   ├── BagView                LineItem[] · OrderSummary
│   └── CheckoutView           StepBar · AddressForm · DeliveryChoice · PayButton · OrderSummary
├── BagSurface                 ≤899px → BottomSheet · ≥900px → right SidePane
├── BottomNav         ≤899px   4 destinations, 56px tall, 44px min targets
└── Toast                      transient confirmation, 2s
```

**Primitives** (built once, reused everywhere): `Button` (primary / secondary / ghost / icon / block), `Tag`, `Input`, `Segmented`, `Stepper`, `Card`, `Rule`, `Tile` (image placeholder), `Sheet`, `Dialog`, `Toast`.

**Layering:** content `z0` → sticky bars `z4` → scrim `z8` → sheet/pane `z9` → dialog `z10` → toast `z12`.

---

## 2. Design Tokens

### 2.1 Color

| Role                | Light                | Dark                    | Use                           |
| ------------------- | -------------------- | ----------------------- | ----------------------------- |
| `--cf-bg`           | `#f3f2f2`            | `#181716`               | Page canvas                   |
| `--cf-surface`      | `#eae9e9`            | `#211f1e`               | Rails, summary panels, inputs |
| `--cf-raise`        | `#fbfafa`            | `#2d2b2b`               | Hover/focus surface           |
| `--cf-tile`         | `#d7d3d3`            | `#3a3737`               | Image placeholder field       |
| `--cf-text`         | `#201e1d`            | `#f3f2f2`               | Ink                           |
| `--cf-muted`        | `rgba(32,30,29,.55)` | `rgba(243,242,242,.56)` | Secondary copy                |
| `--cf-line`         | `rgba(32,30,29,.40)` | `rgba(243,242,242,.38)` | **2px** structural rule       |
| `--cf-hair`         | `rgba(32,30,29,.14)` | `rgba(243,242,242,.13)` | 1px cell divider              |
| `--cf-accent`       | `#ec3013`            | `#ff563c`               | Primary action, one per view  |
| `--cf-accent-press` | `#ae1800`            | `#dd2b0f`               | Pressed / hover-deep          |
| `--cf-on-accent`    | `#f3f2f2`            | `#181716`               | Label on accent fill          |
| `--cf-ok`           | `#1f6b46`            | `#5fbf8f`               | Success / in stock            |
| `--cf-warn`         | `#8a5b12`            | `#e0a441`               | Low stock, delay              |
| error               | `#ae1800`            | `#ff563c`               | Validation (accent-700)       |

Accent ramp available as `--color-accent-100…900`; neutrals as `--color-neutral-100…900` (from `_ds/…/styles.css`). Body copy in red must use `--color-accent-700`, never the base accent — contrast on the light ground is tuned to 3:1, enough for chrome and large type only.

**Dark mode** is a token swap only. No component redefines a colour; every value resolves through `[data-theme]`. Persist the choice in `localStorage.cartflow-theme`, default to `prefers-color-scheme`.

### 2.2 Type — Archivo, mobile-first scale

| Token     | Mobile | Tablet | Desktop | Weight / tracking       |
| --------- | ------ | ------ | ------- | ----------------------- |
| `display` | 38     | 52     | 64      | 900 / −0.04em / lh .95  |
| `h1`      | 28     | 32     | 34      | 900 / −0.03em           |
| `h2`      | 20     | 22     | 24      | 800 / −0.02em           |
| `title`   | 15     | 16     | 16      | 700                     |
| `body`    | 14     | 14     | 15      | 400 / lh 1.6            |
| `small`   | 12     | 12     | 13      | 400                     |
| `label`   | 10     | 10     | 10      | 700 / .16em / uppercase |
| `price`   | 15     | 15     | 15–26   | 900 tabular-nums        |

Everything is flush left — headings, copy, and button labels. Use `text-wrap: balance` on display, `pretty` on paragraphs.

### 2.3 Space, rules, elevation

Scale `4 / 8 / 12 / 16 / 24 / 32` (`--space-1…8`). Radius `0` throughout. Rules: `2px --cf-line` between major sections, `1px --cf-hair` between grid cells. Shadows only on lift: `sm 0 1px 2px`, `md 0 3px 10px`, `lg 0 12px 32px` (ink-tinted).

---

## 3. Layout & Responsiveness

### 3.1 Breakpoints

| Name         | Range                    | Grid                                   | Gutter / margin |
| ------------ | ------------------------ | -------------------------------------- | --------------- |
| `sm` mobile  | ≤599 (393×852pt ref)     | 4 col                                  | 16 / 18         |
| `md` tablet  | 600–899 (834×1194pt ref) | 8 col                                  | 20 / 28         |
| `lg` desktop | 900–1439                 | 12 col                                 | 24 / 32         |
| `xl` large   | ≥1440                    | 12 col, max 1440 content, rail outside | 24 / 40         |

Use **container queries** (`container-type: inline-size` on the app shell), not viewport media queries — the same components then work inside a split pane, a modal, or an embedded storefront.

### 3.2 Reflow matrix

| Component      | ≤599                                     | 600–899                        | ≥900                                                       |
| -------------- | ---------------------------------------- | ------------------------------ | ---------------------------------------------------------- |
| Navigation     | Bottom nav, 4 tabs, 56px                 | Bottom nav + search in top bar | Persistent 236px side rail (collapsible to 68px icon rail) |
| Product grid   | 2-up                                     | 3-up                           | 4-up (5-up ≥1600)                                          |
| Product detail | Stacked: gallery → buy panel             | 1:1 split                      | 1.05 : 0.95 split, buy panel sticky                        |
| Bag            | Full screen + bottom sheet from any view | Full screen, summary below     | List/summary split, or right pane over catalog             |
| Checkout       | One column, step bar scrolls with page   | Form + summary 1 : .8          | Form 1.25 : summary .75, summary sticky                    |
| Search         | Icon → full-screen overlay               | Inline field, 320px            | Inline field, 420px                                        |
| Filters        | Horizontal scroll chip rail              | Chip rail                      | Chip rail + faceted column ≥1280                           |
| Hero           | 38px display, stacked CTAs               | 52px, inline CTAs              | 64px, inline CTAs + stat row 4-up                          |

**Context is never lost:** the bag is the same list at every size, only its container changes (sheet ↔ pane). Scroll position, filters and step state persist across breakpoint changes — resizing morphs the container, it does not remount the view.

### 3.3 Touch & accessibility

Minimum target 44×44 everywhere (steppers, chips, nav, icon buttons). Focus is `outline: 2px solid var(--cf-accent); outline-offset: 2px` — never the browser default. All motion respects `prefers-reduced-motion: reduce` (durations → 0.01ms, transforms dropped, opacity kept).

---

## 4. Screen Specs

### 4.1 Catalog (01)

Hero band (kicker · display headline · two CTAs) over a 2px rule → 4-cell stat row → chip filter rail → product grid. **ProductCard:** 4:5 tile, corner badge, category label, name, price + struck was-price. Hover lifts the card −4px, scales the tile 1.045, and slides an `ADD TO BAG` bar up from the tile's bottom edge. On touch, the add bar is always visible on the last row of each card. Grid items enter staggered at 30ms.

### 4.2 Product (02)

Gallery column (square tile + 4 thumbs) / buy panel. Buy panel order: kicker → name → price + discount tag → description → finish picker → qty stepper + add button (label carries the live line total) → spec rows separated by 1px rules. Adding fires the toast and increments the bag badge.

### 4.3 Bag (03)

Line rows: 76×92 tile, category, name, finish, remove link, stepper, line total. Summary panel on `--cf-surface`: subtotal, shipping (free over $80), estimated tax, 2px rule, total at 24px, checkout button. Empty state is a headline + one CTA, never an illustration.

### 4.4 Checkout (04)

Three-segment step bar (current step is a solid ink fill). Address form on a 2-column grid collapsing to 1. Delivery options are full-width rows with a 12px square marker. Pay button carries the amount. Order summary repeats the lines and totals; sticky ≥900.

---

## 5. Motion Guide & Animation Matrix

**Curves** — `--ease-standard: cubic-bezier(.25,.8,.25,1)` (default, everything), `--ease-exit: cubic-bezier(.4,0,1,1)`, `--ease-spring: cubic-bezier(.34,1.36,.64,1)` (badges, toggles only).
**Durations** — `--t-micro 150ms`, `--t-ui 260ms`, `--t-layout 420ms`, `--t-page 560ms`.

| Element             | Trigger      | Property                                              | Duration / curve   |
| ------------------- | ------------ | ----------------------------------------------------- | ------------------ |
| Page / view         | Route change | opacity 0→1, translateY 14→0, children staggered 30ms | 420ms standard     |
| Product card        | Hover        | translateY −4px + shadow-lg                           | 260ms standard     |
| Card tile           | Hover        | scale 1 → 1.045                                       | 400ms standard     |
| Add bar             | Card hover   | translateY 100% → 0                                   | 260ms standard     |
| Any button          | Press        | scale → .96                                           | 140ms standard     |
| Primary button      | Hover        | background accent → accent-press                      | 180ms standard     |
| Input               | Focus        | bottom border → accent, surface → raise               | 200ms standard     |
| Stepper ±           | Press        | scale .90 + count crossfade                           | 120ms standard     |
| Bag badge           | Item added   | scale 1→1.18→1                                        | 320ms spring       |
| Toast               | Add / order  | in 10px rise + fade, hold 1.5s, out −6px              | 2000ms total       |
| Bottom sheet        | Open         | translateY 102% → 0, scrim fade                       | 420ms standard     |
| Sheet               | Dismiss      | drag-follow, snap or fling out                        | 300ms exit         |
| Side rail           | Collapse     | width 236 → 68, labels fade out first                 | 420ms standard     |
| Device / breakpoint | Resize       | width, height, grid-template morph                    | 550ms standard     |
| Filter chip         | Select       | background/ink invert                                 | 180ms standard     |
| Skeleton            | Loading      | shimmer sweep, opacity .5↔1                           | 1200ms linear loop |

**Keyframes** (ship these once, globally):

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
    transform: translateY(102%);
  }
  to {
    transform: translateY(0);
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

.cf-stagger > * {
  animation: cf-rise 0.42s cubic-bezier(0.25, 0.8, 0.25, 1) both;
}
.cf-stagger > *:nth-child(n) {
  animation-delay: calc(30ms * var(--i, 0));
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

**Rules of use, every page:** one accent action per view; entry is always rise+fade with a 30ms cascade in reading order; hover is lift, press is scale-down, never both at once; layout changes morph (`transition` on grid/width), content changes crossfade; nothing animates longer than 600ms.

---

## 6. Code Blueprint

### 6.1 Tailwind config

```js
// tailwind.config.js
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--cf-bg)',
        surface: 'var(--cf-surface)',
        raise: 'var(--cf-raise)',
        tile: 'var(--cf-tile)',
        ink: 'var(--cf-text)',
        muted: 'var(--cf-muted)',
        line: 'var(--cf-line)',
        hair: 'var(--cf-hair)',
        accent: {
          DEFAULT: 'var(--cf-accent)',
          press: 'var(--cf-accent-press)',
          on: 'var(--cf-on-accent)',
        },
        ok: 'var(--cf-ok)',
        warn: 'var(--cf-warn)',
      },
      fontFamily: { sans: ['Archivo', 'system-ui', 'sans-serif'] },
      borderRadius: { none: '0', DEFAULT: '0' }, // radius is 0 by design
      spacing: { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 6: '24px', 8: '32px' },
      boxShadow: {
        sm: '0 1px 2px rgb(45 43 43 / .14)',
        md: '0 3px 10px rgb(45 43 43 / .16)',
        lg: '0 12px 32px rgb(45 43 43 / .22)',
      },
      transitionTimingFunction: { standard: 'cubic-bezier(.25,.8,.25,1)' },
      transitionDuration: { micro: '150ms', ui: '260ms', layout: '420ms', page: '560ms' },
      screens: { sm: '600px', md: '900px', lg: '1440px' },
      containers: { card: '600px', pane: '900px' },
    },
  },
  plugins: [require('@tailwindcss/container-queries')],
};
```

Component classes:

```html
<!-- primary button: flush-left label, zero radius, press scale -->
<button
  class="min-h-[44px] bg-accent text-accent-on font-extrabold text-[13px] tracking-[.08em]
               px-5 py-4 text-left transition duration-ui ease-standard
               hover:bg-accent-press active:scale-[.96]
               focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent
               focus-visible:outline-offset-2"
>
  ADD TO BAG
</button>

<!-- product grid: container-query driven -->
<div class="@container/app">
  <div class="grid grid-cols-2 @[600px]/app:grid-cols-3 @[900px]/app:grid-cols-4">…</div>
</div>
```

### 6.2 Framer Motion variants

```js
export const ease = [0.25, 0.8, 0.25, 1];

export const view = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.03, delayChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

export const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.42, ease } },
};

export const card = {
  rest: { y: 0, boxShadow: '0 0 0 rgba(0,0,0,0)' },
  hover: {
    y: -4,
    boxShadow: '0 12px 32px rgba(45,43,43,.22)',
    transition: { type: 'spring', stiffness: 320, damping: 24 },
  },
  tap: { scale: 0.97, transition: { duration: 0.14, ease } },
};

export const sheet = {
  hidden: { y: '102%' },
  show: { y: 0, transition: { duration: 0.42, ease } },
  exit: { y: '102%', transition: { duration: 0.3, ease: [0.4, 0, 1, 1] } },
};

export const badgePop = { pop: { scale: [1, 1.18, 1], transition: { duration: 0.32, ease } } };
```

Wrap route changes in `<AnimatePresence mode="wait">`, give every reflowing container a `layout` prop so breakpoint changes morph rather than jump, and share the product tile between grid and detail with `layoutId={'tile-' + id}`.

### 6.3 Design tokens (Figma / Style Dictionary)

```json
{
  "color": {
    "canvas": { "light": "#f3f2f2", "dark": "#181716" },
    "surface": { "light": "#eae9e9", "dark": "#211f1e" },
    "tile": { "light": "#d7d3d3", "dark": "#3a3737" },
    "ink": { "light": "#201e1d", "dark": "#f3f2f2" },
    "accent": { "light": "#ec3013", "dark": "#ff563c" },
    "accentPress": { "light": "#ae1800", "dark": "#dd2b0f" },
    "ok": { "light": "#1f6b46", "dark": "#5fbf8f" },
    "warn": { "light": "#8a5b12", "dark": "#e0a441" }
  },
  "radius": { "sm": 0, "md": 0, "lg": 0 },
  "space": { "1": 4, "2": 8, "3": 12, "4": 16, "6": 24, "8": 32 },
  "font": { "family": "Archivo", "weights": [400, 700, 800, 900] },
  "motion": {
    "ease": "cubic-bezier(0.25,0.8,0.25,1)",
    "duration": { "micro": 150, "ui": 260, "layout": 420, "page": 560 },
    "stagger": 30
  },
  "target": { "min": 44 }
}
```

---

## 7. Implementation order

1. Token layer + `data-theme` switch (persist, honour `prefers-color-scheme`).
2. Primitives: Button, Input, Stepper, Tag, Card, Rule, Tile, Sheet, Toast.
3. AppShell with container queries → SideRail / BottomNav swap.
4. Catalog → Product → Bag → Checkout, in that order; each is a `ViewRouter` child using the `view`/`item` variants.
5. Motion pass: hover/press states, stagger, sheet, badge pop, reduced-motion guard.
6. Replace placeholder tiles with real photography, wrapped in `.grayscale`.

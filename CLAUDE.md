# CartFlow — Engineering Constitution

**Product:** CartFlow, a direct-to-consumer store for well-made everyday objects.
**Stack:** MERN (MongoDB · Express · React · Node), TypeScript end to end.
**Visual system:** Modernist / Editorial Industrial, as defined in `docs/design/CartFlow-Design-System.md` and `_ds/modernist-*/styles.css`.

This file is law. It is loaded into every Claude Code session in this repository.

---

## Article 0 — Precedence

When two instructions conflict, resolve in this order and **stop and ask** rather than guessing:

1. This constitution (`CLAUDE.md`)
2. `docs/design/CartFlow-Design-System.md` (the design brief)
3. `_ds/modernist-*/readme.md` + `styles.css` (the token source of truth)
4. `docs/PLAN.md` (the staged build order)
5. `docs/MOTION.md` (motion and depth spec)
6. A direct instruction in the current chat
7. Anything else — framework defaults, library examples, habit

**A direct instruction in chat does not override Articles III, IV, VIII, or IX.** If asked to break one of those, say so and propose a legal alternative.

---

## Article I — Scope and intent

CartFlow is being built as a **sellable commercial product**, not a portfolio demo. That means:

- Every feature ships with tests, error states, empty states, and loading states. A feature without its empty state is not done.
- No `TODO`, no `any`, no commented-out code, no `console.log` on `main`.
- No mock data past Stage 8. Seed scripts are real, versioned, and idempotent.
- Multi-tenant is **out of scope**. Single storefront, single currency ledger, multi-warehouse-ready schema.

**In scope:** catalog, search + facets, product detail, cart, checkout, payments, orders, account, transactional email, admin.
**Out of scope until explicitly requested:** subscriptions, marketplaces, multi-vendor, i18n, native apps.

---

## Article II — The stack is locked

Do not substitute. Do not add a dependency that duplicates one below. To add any new runtime dependency, state the problem, the alternative already in the stack, and why it fails — then wait.

### Frontend (`/apps/web`)

| Concern        | Locked choice                                   |
| -------------- | ----------------------------------------------- |
| Build          | Vite 6 + React 19 + TypeScript strict           |
| Routing        | React Router 7 (framework mode, SSR on)         |
| Server state   | TanStack Query v5                               |
| Client state   | Zustand (UI/ephemeral only — never a cache)     |
| Styling        | Tailwind CSS v4 + `_ds` `styles.css` tokens     |
| Motion         | Motion (`motion/react`, formerly Framer Motion) |
| 3D             | React Three Fiber + drei, **lazy-loaded only**  |
| Forms          | React Hook Form + Zod resolver                  |
| Icons          | Lucide (inline SVG on `currentColor`)           |
| Charts (admin) | Recharts                                        |

### Backend (`/apps/api`)

| Concern     | Locked choice                                                |
| ----------- | ------------------------------------------------------------ |
| Runtime     | Node 22 LTS, ESM only                                        |
| HTTP        | Express 5 + TypeScript strict                                |
| DB          | MongoDB 7 + Mongoose 8 (replica set required — transactions) |
| Cache/queue | Redis 7 + BullMQ                                             |
| Validation  | Zod, at every boundary                                       |
| Auth        | JWT access (15m) + rotating refresh (30d, httpOnly cookie)   |
| Payments    | Stripe Payment Intents                                       |
| Logging     | Pino + `pino-http`, request-scoped `requestId`               |
| Mail        | React Email + Resend                                         |
| Media       | S3-compatible + sharp, AVIF/WebP derivatives                 |

### Shared

`/packages/contracts` — Zod schemas + inferred types, imported by **both** apps. The API and the web client never define the same shape twice. This package is the contract.

### Tooling

pnpm workspaces · Vitest · Playwright · Testing Library · ESLint (flat) + Prettier · Husky + lint-staged · Docker Compose for Mongo/Redis/Mailpit · GitHub Actions.

---

## Article III — Design law (inviolable)

Derived directly from the Modernist adherence rules. Breaking any of these is a defect, not a style preference.

1. **Zero radius.** `--radius-*` is `0` on purpose. Never write `rounded-*`, never a `border-radius` literal. The single exception is a `border-radius: 50%` on a genuinely circular avatar or dot marker — nothing else.
2. **Never hard-code a colour, font, space, shadow, or duration.** Every value resolves through a CSS variable from `styles.css`. No hex literals in components. Ever.
3. **Rules do the organising.** `2px var(--color-divider)` between major sections, `1px` hairline between grid cells. Do not soften rules to hairlines, and do not replace a rule with whitespace.
4. **Flush left.** Headings, body copy, and button labels — including labels inside wide buttons. Never centre a button label or hero copy.
5. **One accent action per view.** The red is the primary action and small emphasis only. Body-size text in red uses `--color-accent-700`, never the base accent (base is tuned to 3:1 — chrome and large type only).
6. **Photography is monochrome.** Every content image goes through `.grayscale`. Never tint, never colourise, never duotone.
7. **Dark mode is a token swap.** No component may redefine a colour. Every value resolves through `[data-theme]`. Persist to `localStorage.cartflow-theme`, default to `prefers-color-scheme`, and inline a blocking script in `<head>` so there is no flash of wrong theme.
8. **Reuse the `_ds` classes** — `.btn`, `.btn-primary`, `.tag`, `.field`, `.input`, `.card`, `.nav`, `.table`, `.dialog`, `.hr`, `.grayscale`, `.elev-sm/md/lg`. Do not invent a parallel class that does the same job.
9. **Minimum touch target 44×44** on every interactive element.
10. **Focus is `outline: 2px solid var(--color-accent); outline-offset: 2px`** via `:focus-visible`. Never the browser default, never `outline: none` without a replacement.

### Banned outright

`border-radius` on surfaces · glassmorphism · `backdrop-filter: blur` as decoration · neon or glow shadows · bevel/emboss · gradient meshes · floating orbs or blobs · particle fields · colour-tinted imagery · centred hero copy · a second accent hue · emoji as interface iconography.

---

## Article IV — Depth and 3D law

The brief asks for 3D. The system says _nothing floats and nothing is decorated_. Both are satisfied by one rule:

> **3D is architecture, not ornament. Depth comes from flat planes moving in real perspective — sheets of card that tip, hinge, stack, and rotate. It never comes from lighting effects.**

### Permitted

| Device             | Where                              | Constraint                                                                                                                                                |
| ------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Plane tilt**     | Product cards, stat cells          | `perspective: 1200px` on the container, max **6°** on each axis, pointer-driven, springs back to rest. Radius stays 0. No sheen or glare layer.           |
| **Depth parallax** | Catalog hero, section breaks       | Grid rules at `translateZ(-60px)`, tiles at `0`, type at `40px`, under one shared perspective. Scroll-linked, not time-linked.                            |
| **Hinge**          | Bottom sheet, side pane, dialog    | Enters on an X-axis hinge: `rotateX(8deg) → 0` with `transform-origin: bottom`. Reads as a physical panel dropping into place.                            |
| **Cube track**     | Checkout step bar, tab switches    | `preserve-3d` track rotated on X between faces. Steps are faces of one solid, not crossfades.                                                             |
| **Flip**           | Product spec panel                 | `rotateY(180deg)` reveals specs on the reverse face of the same card.                                                                                     |
| **Flight arc**     | Add to bag                         | FLIP transform of the product tile along a 3D arc (`translateZ` peaks mid-flight) into the bag icon, ending in the badge pop.                             |
| **Turntable**      | Product detail — **the signature** | R3F, **orthographic camera** (no vanishing-point drama), matte untextured material, one key light + one fill, grayscale render, drag to rotate on Y only. |

### Constraints on all of it

- Only `transform` and `opacity` animate. Nothing else. No animated `width`, `top`, `filter`, or `box-shadow`.
- `will-change` is applied on interaction start and removed on end — never left in a stylesheet.
- The 3D canvas is `React.lazy` + `Suspense`, behind an `IntersectionObserver`, **≤165 KB gzipped**, `dpr={[1, 2]}`, and `frameloop="demand"` — it renders only while being interacted with. (Amended from 150 KB in Stage 4: three's `WebGLRenderer` plus its monolithic `ShaderLib` — which the renderer indexes by material type at runtime, defeating tree-shaking — is ~160 KB gzip on its own for any lit scene. 165 KB is the honest floor for the locked React Three Fiber + three stack after selective `extend()` and terser. The canvas remaining a lazy, gated enhancement is what matters; the exact ceiling tracks the stack's real minimum.)
- It is fully disabled, replaced by the static `.grayscale` product image, when any of: `prefers-reduced-motion: reduce`, `navigator.hardwareConcurrency < 4`, `navigator.connection.saveData`, or WebGL context creation fails. **The static image is the baseline; the canvas is the enhancement.** The page is complete and sellable without it.
- Every 3D surface has a non-3D keyboard path. The turntable gets arrow-key rotation and a thumbnail strip. The flip card gets a real button.

### Banned

Perspective camera drift · orbit controls with zoom/pan · environment maps and HDRIs · reflections · bloom, DOF, chromatic aberration · animated gradients on meshes · imported `.glb` over 2 MB · any scene that blocks first paint.

---

## Article V — Motion law

Full matrix in `docs/MOTION.md`. The non-negotiables:

- **Curves:** `--ease-standard: cubic-bezier(.25,.8,.25,1)` for everything; `--ease-exit: cubic-bezier(.4,0,1,1)` for dismissals; `--ease-spring: cubic-bezier(.34,1.36,.64,1)` for badges and toggles only.
- **Durations:** micro `150ms` · ui `260ms` · layout `420ms` · page `560ms`. **Nothing animates longer than 600ms.** No exceptions, including the 3D turntable's snap.
- **Entry is always** rise + fade (`y: 14 → 0`, `opacity: 0 → 1`) with a **30ms cascade in reading order**.
- **Hover lifts, press scales down. Never both at once.**
- **Layout changes morph** (`layout` prop / transition on grid template). **Content changes crossfade.** A breakpoint change resizes the container — it never remounts the view, and it never loses scroll position, filters, or step state.
- **Every page animates**, including 404, empty states, auth, and admin. A page with no entry choreography is unfinished.
- `prefers-reduced-motion: reduce` drops all transforms and all 3D, keeps opacity, and clamps durations to `0.01ms`. Ship the global guard once, in the token layer, and additionally branch in JS via `useReducedMotion()` so Motion variants respect it too — the CSS guard alone does not stop JS-driven animation.

---

## Article VI — Frontend architecture law

- **Feature-sliced, not type-sliced.** `src/features/catalog/{api,components,hooks,model}` — not a global `components/` bucket. Only genuinely shared primitives live in `src/ui`.
- **Server state is TanStack Query. Client state is Zustand.** Never mirror server data into Zustand. If it came from the API, Query owns it.
- **Every list view is URL-driven.** Filters, sort, page, and search live in the query string so state is shareable and back/forward works. `nuqs` or a typed `useSearchParams` wrapper — pick one in Stage 5 and use it everywhere.
- **Data fetching is route-level.** Loaders prefetch into the Query cache; components `useSuspenseQuery`. No fetch-on-mount waterfalls.
- **Three states, always, for every async surface:** skeleton (shimmer, `1200ms` linear loop), error (with a retry action and a plain-language cause), empty (a headline and one CTA — never an illustration).
- **Optimistic UI is mandatory** for cart add/remove/quantity, with rollback on failure and a toast that names what failed.
- **Images:** `<picture>` with AVIF → WebP → JPEG, explicit `width`/`height` to reserve layout, `loading="lazy"` below the fold, `fetchpriority="high"` on the LCP element only.
- **No `useEffect` for derived state.** Derive during render or use a selector.

---

## Article VII — Backend architecture law

- **Layers, strictly one-directional:** `route → controller → service → repository → model`. A controller never touches Mongoose. A service never touches `req` or `res`.
- **Validate at the edge.** Every route parses `body`, `params`, and `query` through a Zod schema from `@cartflow/contracts` before the controller runs. An unvalidated route is a defect.
- **One error shape.** A single `AppError` class and one terminal error middleware. Responses are always `{ error: { code, message, details?, requestId } }`. `code` is a stable machine string; `message` is human, plain, and never leaks an internal cause.
- **Never trust client-supplied money, prices, or totals.** The server recomputes every total from its own product records on every request. A price in a request body is ignored, always.
- **Idempotency is required** on every mutating commerce endpoint. Client sends `Idempotency-Key`; server stores key → response for 24h in Redis and replays it on repeat. Checkout without this is not shippable.
- **Multi-document writes use transactions.** Order creation, stock reservation, and payment reconciliation are each a single session.
- **Pagination is cursor-based** on an indexed sort key. Never `skip` past page 5.
- **No queries in loops.** Aggregate or `$in`. Every query added must be explained by an index; add the index in the same commit.
- **Background work goes to BullMQ** — email, image derivatives, reservation expiry, webhook retries. Never block a request on them.

---

## Article VIII — Data law (inviolable)

1. **Money is an integer in minor units** (`priceMinor: 4999`) plus an ISO currency code. Floats for money are a defect. All arithmetic server-side. Format only at the view layer with `Intl.NumberFormat`.
2. **Stock is a ledger, not a counter.** Append-only `StockMovement` documents (`RECEIPT`, `RESERVE`, `RELEASE`, `SHIP`, `ADJUST`) with a `reason` and an actor. On-hand is derived and cached; it is never mutated in place. This makes every stock number auditable — which is the difference between a demo and a product.
3. **Orders are immutable once placed.** Price, title, and options are **snapshotted onto the line item** at order time. Changing a product later must never alter historical orders.
4. **Reservations expire.** Adding to cart reserves stock with a TTL; a BullMQ job releases expired reservations. Overselling is a data-law violation.
5. **Soft-delete commerce records** (`deletedAt`). Hard deletes are only for GDPR erasure requests, and those are logged.
6. **Every document carries** `createdAt`, `updatedAt`, and a `schemaVersion`. Migrations are versioned files in `apps/api/migrations`, never ad-hoc shell commands.
7. **Optimistic concurrency** via Mongoose `optimisticConcurrency` on anything with contended writes (stock, cart, order status).

---

## Article IX — Security law (inviolable)

- Secrets come from the environment and are parsed by Zod at boot. **The process refuses to start on an invalid or missing config.** No secret ever reaches the client bundle; anything client-side is prefixed `VITE_PUBLIC_`.
- Refresh tokens: httpOnly + Secure + SameSite=Strict cookies, **rotated on every use, with reuse detection that revokes the whole family**.
- Passwords: argon2id. Never bcrypt-with-defaults, never anything home-rolled.
- Rate limiting on auth, checkout, and search. Progressive lockout on repeated auth failure.
- Helmet, a strict CSP with **no `unsafe-inline`** (nonce the theme script), CORS on an explicit allowlist, and a body size cap.
- **Authorisation is checked in the service layer, per resource** — never only in the route, never only in the UI. Assume every endpoint is called directly with a stolen token.
- Stripe webhooks verify the signature and are idempotent by `event.id`.
- Never log tokens, passwords, card data, or full addresses. Pino redaction paths are configured in Stage 6.
- `pnpm audit` gate in CI. No dependency added without checking its footprint and maintenance status.

---

## Article X — Quality floor

Non-negotiable, measured in CI, not asserted:

| Metric                                     | Gate                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| Lighthouse Performance (mobile, throttled) | ≥ 90                                                                       |
| LCP / CLS / INP                            | ≤ 2.0s / ≤ 0.05 / ≤ 150ms                                                  |
| Initial JS (gzipped, route-split)          | ≤ 180 KB, 3D excluded and lazy                                             |
| Axe violations                             | **0** on every route, light and dark                                       |
| WCAG                                       | 2.2 AA — keyboard-complete, focus trapped in dialogs and restored on close |
| Sustained frame rate during any animation  | 60fps; no layout thrash in the Performance panel                           |
| API p95 (cached catalog read)              | ≤ 120ms                                                                    |
| TypeScript                                 | `strict: true`, zero errors, zero `any`, zero `@ts-ignore`                 |

Accessibility specifics: one `h1` per page, landmarks on every region, `aria-live="polite"` on the toast and cart badge, `aria-current` on nav, skeletons marked `aria-busy`, and every icon-only button labelled.

---

## Article XI — Testing law

- **Unit (Vitest):** every service, every pure helper. Money maths, ledger derivation, discount rules, and tax get exhaustive coverage including boundaries and zero/negative cases.
- **Integration (Vitest + `mongodb-memory-server`):** every route, through the real validation and auth middleware. Auth, idempotency replay, and concurrent stock decrement are required cases.
- **E2E (Playwright):** browse → filter → product → add to bag → checkout → paid order, on mobile and desktop viewports, in both themes. Plus one keyboard-only pass of that same journey.
- **Visual regression (Playwright screenshots)** on the primitive library and each of the four core screens, light and dark.
- **Every bug fix starts with a failing test** that reproduces it. No exceptions.
- Coverage floor 80% on `apps/api/src/services`. Coverage elsewhere is a signal, not a target — do not write tests to move the number.

---

## Article XII — Workflow law

- Conventional Commits. Small, single-purpose commits. Branch per stage: `stage/06-api-foundation`.
- `pnpm verify` = `typecheck && lint && test && build`. It must pass before any stage is declared complete.
- Husky pre-commit runs lint-staged; pre-push runs `pnpm verify`.
- ADRs in `docs/adr/NNNN-title.md` for any decision that will be questioned in six months.
- `.env.example` is updated in the same commit as any new variable.

---

## Article XIII — Definition of Done

A stage is complete only when **every** line is true. State them explicitly when you report completion.

- [ ] `pnpm verify` passes clean
- [ ] Zero TypeScript errors, zero `any`, zero `@ts-ignore`
- [ ] Every new async surface has skeleton, error, and empty states
- [ ] Every new page has entry choreography per `docs/MOTION.md`
- [ ] Keyboard-navigable end to end; focus visible and correctly ordered
- [ ] Axe clean, light and dark
- [ ] Renders correctly at 320px, 393px, 834px, 1440px, and 1920px
- [ ] `prefers-reduced-motion` verified — no transforms, no 3D
- [ ] No hard-coded colour, spacing, radius, or duration
- [ ] Tests written and passing at the level Article XI requires
- [ ] `.env.example` and `README` updated if the surface changed
- [ ] Exit criteria in `docs/PLAN.md` for this stage all met

---

## Article XIV — Working agreement

How to behave in this repository:

1. **Read before writing.** At session start, read this file, `docs/PLAN.md`, and the current stage's section. Then state which stage you are on and what you intend to do — before touching a file.
2. **One stage at a time.** Do not scaffold ahead. Do not create files for Stage 9 while Stage 6 is open. Finish, verify, report, then move.
3. **Plan, then build.** For any non-trivial task, lay out the approach and the files you will touch, and wait for confirmation.
4. **Never invent product decisions.** If the design system or the plan does not specify something — a copy string, a business rule, a tax behaviour — ask. Do not fill the gap with a plausible default and move on.
5. **Never silently deviate.** If a locked choice genuinely does not work, stop, explain the failure concretely, propose the alternative, and wait.
6. **Verify your own claims.** Do not say something works without running it. Run the test, run the build, read the output.
7. **Report honestly.** If a stage is 80% done, say 80% and name the missing 20%. Do not mark a checklist item complete to be agreeable.
8. **Delete more than you add.** Before finishing a stage, remove dead code, unused exports, and abandoned experiments.
9. **Copy is design material.** Active voice, sentence case, plain verbs. A button that says "Place order" produces a toast that says "Order placed." Errors state what happened and what to do — they do not apologise and they are never vague. Empty screens invite an action.

---

_Amendments to this constitution are made by editing this file in a dedicated commit, never in passing._

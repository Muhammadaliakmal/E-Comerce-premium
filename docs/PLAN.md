# CartFlow — Build Plan

Read with `CLAUDE.md`. That file is the law; this file is the order of work.

**Rules of this plan:** one stage at a time, in order. No scaffolding ahead. A stage ends only when every exit criterion below is met _and_ Article XIII's Definition of Done passes. Report which stage you are on at the start of every session.

**Backend before frontend features.** Stages 1–5 build the visual system with no data. Stages 6–7 build the API spine. From Stage 8 on, each domain is built API-first, then wired to the UI in the same stage.

---

## Stage 0 — Foundation

**Goal:** an empty monorepo where `pnpm verify` passes and CI is green.

Deliverables:

- pnpm workspace: `apps/web`, `apps/api`, `packages/contracts`, `packages/config`
- TypeScript strict base config, extended by each package
- ESLint flat config + Prettier + Husky + lint-staged
- `docker-compose.yml`: MongoDB 7 **as a single-node replica set** (transactions need it), Redis 7, Mailpit
- `.env.example`, `pnpm verify` script, GitHub Actions running typecheck → lint → test → build
- `README.md` with a working from-scratch setup path

**Exit:** fresh clone → `pnpm i && docker compose up -d && pnpm verify` succeeds with no manual steps. CI green.

---

## Stage 1 — Token layer and theme

**Goal:** the Modernist system is live and switchable, with no flash.

Deliverables:

- `_ds/modernist-*/styles.css` imported globally; Tailwind v4 `@theme` mapping every token per the design system's Tailwind config
- Archivo self-hosted (400/700/800/900), `font-display: swap`, preloaded, subset to latin
- `ThemeProvider` on `data-theme`, persisted to `localStorage.cartflow-theme`, defaulting to `prefers-color-scheme`
- **Blocking inline script in `<head>`** setting `data-theme` before first paint, CSP-nonced
- A `/dev/tokens` route rendering every colour role, both ramps, the full type scale, the space scale, and the three shadow steps

**Exit:** toggling theme repaints with zero flash on hard reload. `/dev/tokens` matches the design system tables exactly. No hex literal exists anywhere in `apps/web/src`.

---

## Stage 2 — Primitives

**Goal:** the component vocabulary, built once.

Build in this order: `Button` (primary/secondary/ghost/icon/block) · `Input` + `Field` · `Segmented` · `Stepper` · `Tag` · `Card` · `Rule` · `Tile` · `Sheet` · `Dialog` · `Toast` · `Skeleton`.

Each ships with: every variant, every state (rest/hover/press/focus-visible/disabled/loading), a 44px minimum target, correct ARIA, and a story on `/dev/primitives`.

`Dialog` and `Sheet` use the native `<dialog>` element or a focus-trap with restore-on-close. Toast is a single `aria-live="polite"` region — not one region per toast.

**Exit:** `/dev/primitives` shows all variants in a 4×4 state matrix, light and dark. Axe clean. Full keyboard traversal. Visual regression baselines captured. No page-level component has been written yet.

---

## Stage 3 — Motion core

**Goal:** motion is a shared system, not per-component improvisation.

Deliverables:

- `src/motion/tokens.ts` — the three curves and four durations, read from CSS variables
- `src/motion/variants.ts` — `view`, `item`, `card`, `sheet`, `badgePop`, exactly as specified in `docs/MOTION.md`
- `useReducedMotion()` wired into a `MotionConfig` so **JS-driven animation** also collapses, not just CSS
- `<Stagger>` wrapper applying the 30ms reading-order cascade
- Global keyframes (`cf-rise`, `cf-fade`, `cf-sheet`, `cf-toast`, `cf-pop`) and the `prefers-reduced-motion` guard, shipped once
- Press/hover states retrofitted onto every Stage 2 primitive

**Exit:** `/dev/motion` demonstrates every entry, hover, press, sheet, and toast animation. Toggling OS reduced-motion visibly kills all transforms. Performance panel shows zero layout thrash — only compositor work.

---

## Stage 4 — Depth and 3D core

**Goal:** the depth grammar of Article IV, isolated and lazy.

Deliverables:

- `<TiltPlane>` — pointer-driven, 6° cap, spring return, shared `perspective: 1200px`
- `<DepthLayer>` — scroll-linked `translateZ` parallax for rules / tiles / type
- `<HingePanel>` — the `rotateX(8deg) → 0` entry for sheets, panes, dialogs
- `<CubeTrack>` — `preserve-3d` face rotation for the checkout step bar
- `<Turntable>` — R3F, orthographic camera, matte material, one key + one fill, grayscale output, Y-axis drag, arrow-key rotation, `frameloop="demand"`
- `<Capable3D>` — the gate: renders children only when WebGL exists, motion is not reduced, `hardwareConcurrency >= 4`, and `saveData` is off. Otherwise renders the static `.grayscale` fallback.

**Exit:** the 3D chunk is a separate lazy bundle ≤165 KB gzipped (see Article IV amendment — three+R3F's WebGL floor), confirmed in the build output. With the gate forced off, every surface still looks and works correctly — **this is the acceptance test that 3D is an enhancement, not a dependency.** 60fps sustained on a throttled 4× CPU profile.

---

## Stage 5 — App shell and routing

**Goal:** navigation, layout, and responsive behaviour with placeholder content.

Deliverables:

- `AppShell` with `container-type: inline-size` — **container queries, not viewport media queries**
- `SideRail` ≥900px (collapsible 236 → 68px, labels fade first) ↔ `BottomNav` ≤899px (4 tabs, 56px)
- `TopBar`: breadcrumb, title, search, theme toggle, bag button with badge
- `BagSurface`: bottom sheet ≤899px, right side pane ≥900px — **the same list component, only the container changes**
- React Router 7 routes for all four screens plus auth, account, 404
- URL-state helper for filters/sort/page/search — chosen once here, used everywhere after
- Route transitions with `<AnimatePresence mode="wait">`

**Exit:** resizing across every breakpoint **morphs** the layout — no remount, no lost scroll position, no lost filter state. Reflow matches the design system's reflow matrix row for row. All routes reachable by keyboard.

---

## Stage 6 — API foundation

**Goal:** the backend spine before any domain exists.

Deliverables:

- Express 5 + ESM, layered `route → controller → service → repository → model`
- Zod-parsed environment config that **refuses to boot on invalid input**
- `AppError` + single terminal error middleware returning `{ error: { code, message, details?, requestId } }`
- Pino + `pino-http` with request-scoped `requestId` and redaction paths for tokens, passwords, and addresses
- Helmet, CORS allowlist, body cap, `express-rate-limit` on Redis
- Mongoose connection with retry, graceful shutdown, `schemaVersion` + timestamps on a base schema
- Idempotency middleware (Redis, 24h key → response replay)
- BullMQ setup with one health-check worker
- `/health` (liveness) and `/ready` (Mongo + Redis reachable)
- Migration runner in `apps/api/migrations`

**Exit:** integration tests pass against `mongodb-memory-server`. Deleting a required env var prevents boot with a readable message. Replaying a request with the same `Idempotency-Key` returns the stored response without re-executing.

---

## Stage 7 — Identity

**Goal:** auth that would survive a pentest.

Deliverables:

- Register, login, logout, refresh, forgot/reset password, email verification
- argon2id hashing; access JWT 15m; refresh 30d in an httpOnly + Secure + SameSite=Strict cookie
- **Refresh rotation with reuse detection** — a replayed refresh token revokes the entire token family
- Session list and per-session revoke
- Role model: `customer` / `admin`, enforced **in the service layer, per resource**
- Progressive lockout and rate limits on all auth routes
- Auth UI: login, register, reset — full entry choreography, inline validation, and honest error copy
- Guest identity via a signed cart cookie, merged into the account on login

**Exit:** tests cover rotation, reuse detection, lockout, and expiry. Calling a customer-owned endpoint with another user's valid token returns 403 from the service layer, not the route. Guest cart survives login as a merge, not a replacement.

---

## Stage 8 — Catalog

**Goal:** real products, real search, real facets.

Deliverables:

- Schemas: `Product`, `Variant` (finish/size), `Category`, `Media`, with compound indexes for the facet queries
- Search via MongoDB Atlas Search or a text index; facets by category, finish, price band, availability; cursor pagination
- Idempotent seed script with real product copy and images
- Image pipeline: sharp → AVIF/WebP/JPEG derivatives to S3, on a BullMQ job
- **Catalog view:** hero band → 2px rule → 4-cell stat row → chip filter rail → product grid (2/3/4-up, 5-up ≥1600)
- **ProductCard:** 4:5 tile, corner badge, category label, name, price + struck was-price. Hover lifts −4px, tile scales 1.045, `ADD TO BAG` bar slides up from the tile's bottom edge. On touch, the add bar is permanently visible on the card's last row.
- **Product view:** gallery (square tile + 4 thumbs) / buy panel — kicker, name, price + discount tag, description, finish picker, qty stepper, add button carrying the live line total, spec rows on 1px rules
- Shared element: the tile morphs from grid to detail via `layoutId={'tile-' + id}`
- `<Turntable>` mounted in the gallery behind `<Capable3D>`

**Exit:** filters and sort are URL-driven and shareable. Skeleton, error, and empty states on every surface. Grid enters with the 30ms stagger. Catalog LCP ≤ 2.0s on throttled mobile. Every facet query is index-backed — prove it with `explain()`.

---

## Stage 9 — Cart and reservations

**Goal:** a server-authoritative cart that cannot oversell.

Deliverables:

- Server cart keyed by user or guest cookie; **the server recomputes every total from its own product records and ignores any client-supplied price**
- Append-only `StockMovement` ledger (`RECEIPT` / `RESERVE` / `RELEASE` / `SHIP` / `ADJUST`) with reason and actor; on-hand derived and cached in Redis
- `RESERVE` on add-to-cart with a TTL; a BullMQ job releases expiries
- Optimistic concurrency on contended writes
- **Bag view:** line rows (76×92 tile, category, name, finish, remove, stepper, line total) and a summary panel on `--color-surface` — subtotal, shipping (free over $80), estimated tax, 2px rule, 24px total, checkout button
- Empty state: a headline and one CTA. No illustration.
- Optimistic add/remove/quantity with rollback and a toast naming any failure
- Add-to-bag flight arc → badge pop → toast

**Exit:** a concurrency test firing N simultaneous adds against stock of 1 results in exactly one reservation. Killing the client mid-add leaves no orphan reservation after TTL. Bag renders identically in the sheet and the pane.

---

## Stage 10 — Checkout, payment, orders

**Goal:** money moves, correctly, exactly once.

Deliverables:

- **Checkout view:** three-segment step bar (current step a solid ink fill, transitions via `<CubeTrack>`), address form on a 2-column grid collapsing to 1, delivery options as full-width rows with a 12px square marker, pay button carrying the amount, sticky order summary ≥900px
- Stripe Payment Intents; the amount is **always** server-computed
- Order creation in a single Mongo transaction: reserve → intent → order → ledger `SHIP`-pending
- **Line items snapshot price, title, and options at order time** — later product edits never alter history
- `Idempotency-Key` required on order creation
- Stripe webhook: signature-verified, idempotent by `event.id`, reconciling payment → order status
- Order confirmation page with its own entry choreography
- Transactional email via React Email + Resend, queued on BullMQ

**Exit:** double-submitting checkout creates one order. A replayed webhook changes nothing. Payment failure releases the reservation and returns a specific, actionable message. Full E2E purchase passes on mobile and desktop, in both themes, and keyboard-only.

---

## Stage 11 — Account

**Goal:** the post-purchase surface.

Order history with cursor pagination and status timeline · order detail reusing the summary component · address book · profile and password · session management from Stage 7 · re-order action. Every screen animated per `docs/MOTION.md`.

**Exit:** a customer cannot read another customer's order — verified by a test calling the endpoint directly with a valid foreign token.

---

## Stage 12 — Admin

**Goal:** the store is operable without a database client.

Product and variant CRUD with media upload · **stock ledger view showing every movement with its reason and actor** · order queue with status transitions · low-stock and revenue panels in Recharts using the accent ramp only · admin action audit log.

Admin is a lazy-loaded route group, gated in the service layer.

**Exit:** the full seed catalogue can be created, edited, stocked, and fulfilled entirely through the UI. Every stock number in admin traces back to ledger entries.

---

## Stage 13 — Performance, accessibility, SEO

Route-based code splitting and bundle analysis to the Article X budget · Redis caching for catalog reads with tag invalidation · SSR + streaming for catalog and product · `Product` and `BreadcrumbList` JSON-LD, canonicals, OG images, sitemap, robots · full axe sweep on every route in both themes · keyboard-only pass of the whole journey · screen reader pass on checkout · Sentry + OpenTelemetry traces.

**Exit:** every Article X gate is met and measured in CI, not asserted in prose.

---

## Stage 14 — Hardening and release

Load test the checkout path · chaos: kill Redis, kill Mongo, fail Stripe — verify graceful degradation and honest error copy · dependency and secret audit · backup and restore rehearsal, timed · staging and production deploy pipelines · runbook for the five most likely incidents · `CHANGELOG.md` and a tagged `v1.0.0`.

**Exit:** a restore-from-backup drill completes within the documented RTO. The runbook has been followed once, by someone who did not write it.

---

## Session opening protocol

At the start of every Claude Code session in this repo:

1. Read `CLAUDE.md`, this file, and the current stage's section.
2. Run `git status` and `pnpm verify`.
3. State: the stage, what is done, what remains, and what you intend to do next.
4. Wait for confirmation before writing code.

# CartFlow

A direct-to-consumer store for well-made everyday objects. MERN, TypeScript end to end, built as a sellable commercial product.

The law of this repository is [`CLAUDE.md`](./CLAUDE.md). The staged build order is [`docs/PLAN.md`](./docs/PLAN.md). Read both before contributing.

## Stack

- **Web** (`apps/web`): Vite 6 · React 19 · TypeScript strict · React Router 7 · TanStack Query · Tailwind v4 · Motion · React Three Fiber (lazy)
- **API** (`apps/api`): Node 22 (ESM) · Express 5 · Mongoose 8 (MongoDB 7 replica set) · Redis 7 + BullMQ · Zod · Pino · Stripe
- **Shared**: `packages/contracts` (Zod schemas + types, imported by both apps) · `packages/config` (cross-app constants)
- **Tooling**: pnpm workspaces · Vitest · Playwright · ESLint (flat) + Prettier · Husky + lint-staged · Docker Compose · GitHub Actions

## Prerequisites

- **Node 22 LTS or newer** (`node --version`)
- **pnpm 11+** — `npm i -g pnpm` or `corepack enable`
- **Docker + Docker Compose** — for MongoDB, Redis, and Mailpit

## Getting started (from a fresh clone)

```bash
pnpm install            # install the whole workspace
cp .env.example .env     # then edit values as needed
docker compose up -d     # MongoDB (replica set), Redis, Mailpit
pnpm verify              # typecheck → lint → test → build, across all packages
```

That is the entire setup path — no manual steps. If `pnpm verify` is green, the foundation is healthy.

### Everyday commands

| Command                       | What it does                                                    |
| ----------------------------- | --------------------------------------------------------------- |
| `pnpm dev`                    | Run every app's dev server in parallel                          |
| `pnpm verify`                 | `typecheck && lint && test && build` — the gate for every stage |
| `pnpm typecheck`              | TypeScript, all packages                                        |
| `pnpm lint` / `pnpm lint:fix` | ESLint across the repo                                          |
| `pnpm test`                   | Vitest, all packages                                            |
| `pnpm build`                  | Build all packages (topological order)                          |
| `pnpm format`                 | Prettier write                                                  |

### Local services

| Service | URL / port            | Notes                            |
| ------- | --------------------- | -------------------------------- |
| MongoDB | `localhost:27017`     | Replica set `rs0` (transactions) |
| Redis   | `localhost:6379`      | Cache · rate limit · BullMQ      |
| Mailpit | http://localhost:8025 | Captured dev mail (SMTP `:1025`) |

### API (Stage 6 — foundation)

The Express spine is up. It boots only on a valid environment (parsed by Zod), and
serves two probes:

| Endpoint  | Purpose   | Response                                                  |
| --------- | --------- | --------------------------------------------------------- |
| `/health` | Liveness  | `200` while the process is up; never touches dependencies |
| `/ready`  | Readiness | `200` when Mongo **and** Redis are reachable, else `503`  |

Run pending database migrations (idempotent) from the API workspace:

```bash
pnpm --filter @cartflow/api migrate
```

### Identity (Stage 7)

`/api/auth` — argon2id passwords, 15-minute access JWT (Bearer) + 30-day rotating
refresh cookie (httpOnly · Secure · SameSite=Strict), with refresh-reuse detection
that burns the whole token family, progressive login lockout, session management, and
per-resource authorisation enforced in the service layer.

| Route                          | Purpose                                      |
| ------------------------------ | -------------------------------------------- |
| `POST /register` · `/login`    | Create an account / sign in                  |
| `POST /refresh` · `/logout`    | Rotate the session / end it                  |
| `POST /password/forgot`        | Request a reset (always 202, no enumeration) |
| `POST /password/reset`         | Set a new password (revokes all sessions)    |
| `POST /email/verify`           | Confirm an email address                     |
| `GET /me`                      | The current user                             |
| `GET`/`DELETE /sessions[/:id]` | List / revoke sessions                       |

Auth email delivery (verification / reset) is stubbed with a no-op mailer; order
confirmation mail is wired in Stage 10 (React Email + Resend, on a BullMQ queue) and
sends only when `RESEND_API_KEY` + `MAIL_FROM` are set, otherwise no-op.

### Checkout, payments & orders (Stage 10)

`/api/orders` — server-authoritative checkout for guests and signed-in customers. Order
creation runs in one Mongo transaction: totals are recomputed from product records (a
client price is never trusted), each line is snapshotted (immutable orders), the cart's
stock hold is re-keyed to the order, and a Stripe PaymentIntent is created for the server
total. `Idempotency-Key` is required, so a double-submit yields one order.

| Route                      | Purpose                                         |
| -------------------------- | ----------------------------------------------- |
| `GET /delivery-options`    | Delivery methods (Standard / Express)           |
| `POST /` (Idempotency-Key) | Create the pending order + PaymentIntent        |
| `GET /:id`                 | Read an order (owner-only, enforced in service) |
| `POST /webhook`            | Stripe webhook — signature-verified, idempotent |

The webhook reconciles payment → order: success ships the hold and queues the confirmation
email; failure releases the hold. Configure `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
(both required for a live checkout — otherwise checkout returns 503), `TAX_RATE_BPS`, and
the web client's `VITE_PUBLIC_STRIPE_PUBLISHABLE_KEY`. The checkout **UI** (address →
delivery → payment with the embedded Stripe Payment Element, and the order-confirmation
page) ships in the same stage.

## Repository layout

```
cartflow/
├── apps/
│   ├── api/            # Express 5 API (Stage 6+)
│   └── web/            # React 19 web client (Stage 1+)
├── packages/
│   ├── contracts/      # Zod schemas + inferred types (the wire contract)
│   └── config/         # cross-app constants
├── docs/
│   ├── PLAN.md         # staged build order
│   ├── MOTION.md       # motion & depth spec
│   └── design/         # design system brief
├── docker-compose.yml  # Mongo · Redis · Mailpit
└── CLAUDE.md           # the engineering constitution (law)
```

## Build order

Development proceeds one stage at a time per [`docs/PLAN.md`](./docs/PLAN.md). The API spine (**Stage 6** — config, error handling, logging, security, Mongo/Redis, idempotency, BullMQ, migrations, health probes) is in place. Domain features (catalog, cart, checkout, orders, account, admin) are built API-first from Stage 8 on.

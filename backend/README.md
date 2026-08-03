# E-Comerce-premium — Backend API

Node.js + Express + MongoDB REST API for the E-Comerce-premium store.

## Features

- **Auth & Users** — JWT auth (header or httpOnly cookie), register/login/logout, roles (`customer` / `admin`), profile & multiple shipping addresses, admin user management.
- **Products & Categories** — full CRUD (admin), keyword search, category / brand / price filters, sorting, pagination, product reviews & ratings.
- **Cart** — per-user cart, add/update/remove items, stock validation, live subtotal.
- **Orders** — checkout from cart, atomic stock decrement, order history, admin status management, restock on cancel.
- **Payments** — Stripe PaymentIntent + webhook (env-gated; falls back to Cash-on-Delivery when unconfigured).
- **Uploads** — local image uploads via multer, served from `/uploads`.
- Security: helmet, CORS allow-list, rate limiting, centralized error handling.

## Getting started

```bash
cd backend
npm install
cp .env.example .env      # then edit values
npm run seed              # create admin + sample data (optional)
npm run dev               # start with nodemon
```

Requires a running MongoDB (local `mongodb://127.0.0.1:27017` or Atlas URI in `MONGO_URI`).

Default admin from `.env`: `admin@example.com` / `admin12345`.

## Environment variables

See `.env.example`. Key ones: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and optional `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET`.

## API overview

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Register |
| POST | `/auth/login` | Public | Login |
| POST | `/auth/logout` | Private | Logout |
| GET | `/auth/me` | Private | Current user |
| PUT | `/users/profile` | Private | Update own profile |
| POST/PUT/DELETE | `/users/addresses[/:id]` | Private | Manage addresses |
| GET/PUT/DELETE | `/users[/:id]` | Admin | Manage users |
| GET | `/categories` | Public | List categories |
| GET | `/categories/:idOrSlug` | Public | Category detail |
| POST/PUT/DELETE | `/categories[/:id]` | Admin | Manage categories |
| GET | `/products` | Public | List/search products |
| GET | `/products/:idOrSlug` | Public | Product detail |
| POST/PUT/DELETE | `/products[/:id]` | Admin | Manage products |
| POST | `/products/:id/reviews` | Private | Add/update review |
| DELETE | `/products/:id/reviews/:reviewId` | Private | Delete review |
| GET | `/cart` | Private | Get cart |
| POST | `/cart/items` | Private | Add to cart |
| PUT | `/cart/items/:productId` | Private | Set quantity |
| DELETE | `/cart/items/:productId` | Private | Remove item |
| DELETE | `/cart` | Private | Clear cart |
| POST | `/orders` | Private | Create order from cart |
| GET | `/orders/my` | Private | My orders |
| GET | `/orders/:id` | Private | Order detail (owner/admin) |
| GET | `/orders` | Admin | All orders |
| PUT | `/orders/:id/status` | Admin | Update status |
| PUT | `/orders/:id/pay` | Admin | Mark paid |
| POST | `/payments/create-intent` | Private | Stripe PaymentIntent |
| POST | `/payments/confirm` | Private | Confirm payment |
| POST | `/payments/webhook` | Stripe | Webhook (raw body) |
| POST | `/uploads` | Admin | Upload images |

### Auth usage

Send the JWT as `Authorization: Bearer <token>` or rely on the `token` httpOnly cookie set on login/register.

## Project structure

```
backend/
├── server.js              # entry point
├── src/
│   ├── app.js             # express app + middleware wiring
│   ├── config/db.js       # mongo connection
│   ├── models/            # User, Category, Product, Cart, Order
│   ├── controllers/       # route handlers
│   ├── routes/            # express routers
│   ├── middleware/        # auth, upload, validate, errorHandler
│   └── utils/             # tokens, ApiError, seeder
└── uploads/               # uploaded images (git-ignored)
```

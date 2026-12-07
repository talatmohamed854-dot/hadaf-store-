# HADAF Digital Store — starter implementation

A responsive bilingual storefront and initial full-stack foundation for HADAF. This is **a development build, not production-ready**. The storefront now reads its purchasable catalog from the database; the seed contains only the owner-provided Freelancer Business Manager product to avoid presenting invented demo products as real items.

## Included
- Responsive HADAF storefront (desktop + mobile)
- English/Arabic display toggle (storefront copy; product translations modeled in DB)
- Product categories and client-side search
- Cart uses real database product IDs and persists grouped quantities in browser local storage
- Product, customer, order, order item, coupon and protected-download data models
- PostgreSQL + Prisma schema and seed script for the verified Freelancer Business Manager product
- Product list API: `GET /api/products`
- Health check: `GET /api/health`
- Environment template and deployment checklist

## Added in the next development milestone
- Shared Prisma client for server routes
- Admin product create/update/soft-disable API protected by a server-only admin key
- Admin orders listing API
- Server-side checkout draft endpoint that reloads product prices from the database and creates a **pending** order
- Input validation, bounded quantities, currency consistency checks and generated order reference
- API notes in `docs/API.md`

## Still not connected (required before selling)
- Production customer authentication and full admin dashboard
- Payment provider and signed, idempotent webhook verification
- Secure private object storage and expiring download-token endpoint
- Transactional email, support tickets and coupon validation
- Distributed rate limits, automated tests, load tests and production observability

The payment choice is intentionally not wired. Checkout only creates a pending order; it never marks an order paid. Choose a payment provider that explicitly supports your seller country, business status, product type and payout route. Never mark an order paid from a browser callback; only a verified server-to-server webhook should do that.

## Run locally

1. Install Node.js 20+ and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a strong `AUTH_SECRET`.
3. Install dependencies:

   ```bash
   npm install
   ```
4. Generate Prisma client and create tables:

   ```bash
   npx prisma generate
   npm run db:push
   npm run db:seed
   ```
5. Start development server:

   ```bash
   npm run dev
   ```
6. Open `http://localhost:3000`.

## Production architecture for 1,500+ concurrent visitors

A 1,500-user concurrency target is an **engineering and load-test target**, not a guarantee from source code alone. Capacity depends on request rate, database queries, checkout activity, file delivery and hosting limits. Recommended production setup:

- Deploy the Next.js app on a platform supporting autoscaling or multiple app instances.
- Managed PostgreSQL with connection pooling (e.g. PgBouncer/provider pool); set conservative Prisma connection limits.
- Redis/Upstash for distributed rate limits, idempotency and short-lived state.
- CDN for static assets and cached product catalog.
- S3-compatible private object storage; deliver files through short-lived signed URLs.
- Payment webhook endpoint with signature validation, idempotency key, event replay protection and atomic order state transitions.
- Queue for email, receipts and download notifications; don't block checkout on email delivery.
- Monitoring for errors, latency, database pool saturation and payment webhook failures.
- Run staged load tests (e.g. 100, 500, 1,000, 1,500 concurrent virtual users) and tune from observed p95 latency and error rate before launch.

## Security checklist
- Enforce server-side price/product lookup; never trust prices sent by the client.
- Verify provider webhook signatures and reconcile payment amounts/currencies.
- Use secure, httpOnly, sameSite cookies for sessions; hash passwords with a modern password hash.
- Apply distributed rate limiting to auth, checkout, download and support endpoints.
- Validate all inputs with schemas and use CSRF protection where applicable.
- Keep digital files private; never expose permanent storage URLs.
- Admin routes require server-side role checks and MFA.
- Keep secrets in deployment environment variables, never in git.
- Configure backups, retention and tested restore procedures.
- Add Terms, Privacy, Refund/Digital Delivery policy and contact details before launch.

## Project layout

- `app/page.tsx` — storefront UI
- `app/globals.css` — responsive design system
- `app/api/products/route.ts` — cached product catalog API
- `app/api/health/route.ts` — basic liveness endpoint
- `app/api/checkout/route.ts` — pending order creation (no payment)
- `app/api/admin/` — secret-protected product and order APIs
- `lib/db.ts` — shared Prisma client
- `lib/admin-auth.ts` — temporary admin API key guard
- `prisma/schema.prisma` — database schema
- `prisma/seed.ts` — sample product seed
- `.env.example` — environment variables

## Important
The storefront displays only products returned by `GET /api/products`; the seed script currently creates only the verified Freelancer Business Manager listing (USD 12.00 initial price, editable in the database/admin API). The product access HTML is stored privately and points buyers to the supplied Google Sheets `/copy` URL. The cart is stored in local storage and checkout creates a pending order only. The store still requires a real payment provider adapter and production deployment before accepting real orders.

## New milestone: owner dashboard and order lookup

- Owner dashboard at `/admin` loads the latest product and order records through protected admin endpoints.
- `GET /api/admin/products` lists up to 200 products; it requires `x-admin-key`.
- `POST /api/orders/lookup` lets a buyer check an order using both order reference and checkout email. It deliberately does not expose file links.

The dashboard currently uses a server-configured admin API key for development. Before public production launch, replace it with secure administrator authentication (MFA, server sessions and role checks), add CSRF protection, and use distributed rate limiting. Payment confirmation, secure downloads and production deployment are still outstanding.
- Buyer-facing order lookup page at `/orders` with a form that checks reference + email and displays order status and purchased items.


## Latest development increment: payment confirmation + protected downloads

- Added a generic HMAC-SHA256 payment webhook contract at `POST /api/payments/webhook`. It checks a server signature, matches order amount/currency, and atomically transitions pending orders to paid.
- Added per-product hashed download tokens, 30-day expiry and a five-download allowance.
- Added `GET /api/download/{token}` which only serves files for paid orders and prevents path traversal.
- Added optional Resend delivery of download links.
- Added product-to-download relation in Prisma. Run `npx prisma db push` after setting `DATABASE_URL`.

**Important:** This is a generic adapter contract, not a connected payment processor. A provider-specific webhook adapter and sandbox verification are still required. Private files must be stored outside `public` and configured through `PRIVATE_FILES_DIR`. Email delivery is best-effort here; production should use a durable queue and retries.


## Latest increment: connected cart, pending checkout, signed payment confirmation

- Storefront add-to-cart now uses real product IDs returned by the product API and stores grouped quantities in local storage.
- Added `/checkout` to submit email and cart contents to the server-side checkout endpoint and display the generated order reference. It explicitly states that this creates a pending order and does not charge the buyer.
- Added optional Upstash distributed rate limiting with a bounded local-development fallback for checkout and order lookup.
- Added a generic signed payment webhook and protected per-product download endpoint.
- Added `docs/LAUNCH_CHECKLIST.md` for provider setup, security hardening, and staged load tests.

The generic webhook is not yet a payment-provider integration. Do not launch until a provider-specific signature/event adapter is implemented and tested in sandbox. Local private-file delivery is suitable only for a persistent private server volume; production object storage should use private S3-compatible storage and short-lived signed delivery. Dependencies could not be installed in this environment, so a full build/typecheck and live tests have not been completed.

## Product asset added: Freelancer Business Manager

The owner-provided `Freelancer-Business-Manager-Access-v2.html` was inspected and added to `private-files/freelancer-business-manager-access.html`. It is a **digital product access/delivery page**, not the underlying spreadsheet file: it directs the buyer to make their own Google Sheets copy and includes bilingual instructions and support contact links. The product seed now assigns this private HTML asset to the `freelancer-business-manager` product via `fileKey`.

Run `npm run db:seed` to update the product record after applying the Prisma schema. The download endpoint serves this HTML only after a paid order has a valid download token. Check the Google Sheets copy link and seller support contact details before launch.


## Latest increment: live database catalog

- Replaced hard-coded demo product cards with catalog-driven cards, categories, search, localized product names/descriptions, and database prices.
- Cart now adds only products that exist in the active database catalog and persists quantities.
- Updated seed data to publish only the owner-provided Freelancer Business Manager product; placeholder invoice/onboarding items are no longer seeded as purchasable products.
- Added the supplied bilingual product access page as the private delivery asset.
- Checkout remains pending-only; no payment is taken or falsely confirmed.

## Security hardening increment (Dec 6)

- Webhook request body is limited to 16 KiB before JSON parsing.
- Added a `PaymentEvent` table with a unique provider event ID so provider retries cannot create duplicate paid-order download tokens across app instances.
- Payment event insertion, pending-to-paid state transition, and download-token creation now run in one database transaction.
- Admin API key comparison uses constant-time comparison after checking equal byte lengths.
- Apply the updated schema with `npx prisma db push` before running the app.

These changes improve the generic webhook contract but do not make it a connected payment processor. Production activation still requires the owner's provider account, provider-specific signature verification and event mapping, a deployed database/storage/email configuration, and successful sandbox and build tests.


## Product gallery added (Dec 6, 2026)

The Freelancer Business Manager listing now includes a five-image gallery in the product card. Buyers can tap a thumbnail to switch the main preview. Assets are stored under `public/images/products/freelancer-business-manager/`:
- Feature overview
- Workflow illustration
- Arabic promotional graphic
- Dashboard promotional graphic
- HADAF logo


## Completed: manual USDT (TRC20) checkout, order confirmation, policies

- Checkout now returns USDT payment instructions (address from `CRYPTO_WALLET_ADDRESS`) and the customer submits the transaction hash via `POST /api/orders/payment` (never marks paid).
- `/admin` can **Confirm paid**, **Reject**, and **New links**. Confirming runs the same atomic fulfilment as the webhook (`lib/fulfill.ts`), creates 30-day/5-download links, and emails them if Resend is configured; otherwise the links appear once in the dashboard to send via Telegram/WhatsApp.
- A TXID can confirm only one order (unique `paymentRef`).
- Checkout, order tracking and storefront share the Arabic/English choice; added `/legal/terms`, `/legal/privacy`, `/legal/refund` and footer links.
- Run `npx prisma db push` again (new `txId`, `txSubmittedAt` columns).
- Not yet built/tested here (no network to install dependencies): run `npm install && npm run typecheck && npm run build` locally before deploying.

## Accounts, admin login, settings, products, hosting (latest)
- Customer accounts (email + password, bcrypt, signed httpOnly session cookie, same-origin checks, rate limits): `/login`, `/account`. Orders made while signed in are linked to the account; signed-in customers can fetch fresh download links for their own paid orders.
- Admin login at `/admin` (role ADMIN). Create the first admin with `npm run admin:create`. The `x-admin-key` header remains for scripts.
- Admin tabs: orders (confirm/reject/new links), products (create/edit, private file upload), settings (contacts, announcement bar, link validity, max downloads). The wallet address stays in the server environment only.
- `Dockerfile` + security headers included; see `docs/DEPLOY_AR.md`.
- Run `npx prisma db push` (new `Setting` table). Dependencies could not be installed here, so run `npm install && npm run typecheck && npm run build` first.
- Not implemented: password reset by email, BlockPN automatic payments (needs BlockPN API docs).

## Hardening & operations (latest)
Password reset by email (`/forgot`, `/reset`, one-hour single-use tokens), order-created and delivery emails (Resend), product image upload served from `/api/media`, SEO (`robots`, `sitemap`, metadata, noindex for admin/account), error/404 pages, `/api/health` with a DB check, vitest tests (`npm test`), smoke test (`npm run smoke`), k6 load test, backup script. Run `npx prisma db push` again (new `PasswordReset` table). See `docs/REMAINING_STEPS_AR.md` for what only the owner can complete.

## Free hosting mode
`render.yaml` (Render free web service) + Neon free Postgres. Uploaded files/images are stored in the database (`StoredFile`), `prisma/bootstrap.ts` creates the first admin/product on start, and admins can generate password-reset links for customers without email. See `docs/FREE_PHONE_DEPLOY_AR.md`. Run `npx prisma db push` (new `StoredFile` table).

# HADAF API — development milestone

All monetary values are integer minor units (e.g. USD cents). Never send or trust a price from the browser.

## Public

- `GET /api/products` — active product catalog; cached at the edge where supported.
- `GET /api/health` — basic liveness check only (does not prove database/payment health).
- `POST /api/checkout` — creates a pending order from product IDs and quantities. The server reloads active product prices and calculates the total. This endpoint does **not** collect payment or mark an order paid.

Checkout JSON:

```json
{
  "email": "customer@example.com",
  "items": [{ "productId": "database-product-id", "quantity": 1 }]
}
```

## Admin (server-to-server/manual testing only)

Send `x-admin-key: <ADMIN_API_KEY>` for these endpoints. Keep this key private; never place it in frontend code, a public repository, or a browser app. This temporary shared-secret guard is not a replacement for a proper admin login, MFA, audit logs, and role-based session authorization before public production use.

- `POST /api/admin/products` — create product.
- `PATCH /api/admin/products/:id` — update supported fields.
- `DELETE /api/admin/products/:id` — soft-disable product (not a destructive delete).
- `GET /api/admin/orders` — latest 100 orders; optional `?status=PENDING|PAID|FAILED|REFUNDED`.

## Still required before accepting real orders

Payment provider onboarding compatible with the seller's jurisdiction, signed webhook and idempotency, payment reconciliation, customer auth, admin UI, private object storage/signed downloads, transactional email, distributed rate limits, automated tests, privacy/terms/refund pages, monitoring, backup/restore, and load tests.

## Order status lookup

`POST /api/orders/lookup` accepts `{ "reference": "HDF-...", "email": "buyer@example.com" }` and returns only the matching order's reference, status, currency, total, date and purchased item names/quantities. The reference and email must both match. This endpoint does not provide download links; private file delivery must be implemented separately.

## Admin dashboard

Visit `/admin` and provide the `ADMIN_API_KEY` configured on the server. The dashboard reads protected endpoints:

- `GET /api/admin/products` — latest 200 products
- `GET /api/admin/orders` — latest 100 orders

Admin API requests use the `x-admin-key` header. This is a temporary owner-only management mechanism, not a substitute for a production admin account, MFA, session cookies and role-based authorization. Avoid using the dashboard on shared devices and rotate the key if exposed.

## Verified payment webhook and downloads

`POST /api/payments/webhook` accepts a provider-adapter JSON event with fields:

```json
{"eventId":"provider-event-id","type":"payment.succeeded","orderRef":"HDF-...","amountCents":1200,"currency":"USD"}
```

The provider adapter must map its verified payment event to this shape. Sign the exact raw JSON body with HMAC-SHA256 using `PAYMENT_WEBHOOK_SECRET`, and send the lowercase hex digest in `x-hadaf-signature` (optionally prefixed with `sha256=`). The handler checks the signature, order amount/currency, and pending state; it marks an order paid atomically and creates per-product download tokens. Duplicate paid notifications are safe at the order-state level. Configure provider-side event retries and reconciliation.

`GET /api/download/{token}` serves one purchased product only when its order is paid. Tokens are stored as SHA-256 hashes, expire after 30 days, and allow at most five downloads. Set `PRIVATE_FILES_DIR` to a directory outside the web root; set each product's `fileKey` to a relative filename inside that directory. Path traversal is rejected. Optional Resend variables deliver links by email.

**Provider integration remains an adapter task:** do not point an actual payment provider at this endpoint until its webhook signature format and event fields are mapped and tested in a provider-specific adapter. This generic endpoint's signature header is HADAF's internal contract, not a claim that a provider uses it natively.

## Manual USDT flow
- `POST /api/orders/payment` `{reference,email,txId}` — stores the customer's 64-hex TXID on a PENDING order.
- `POST /api/admin/orders/:ref/confirm` — marks paid (owner verified deposit), returns download links once.
- `POST /api/admin/orders/:ref/reject` — PENDING → FAILED.
- `POST /api/admin/orders/:ref/reissue` — new links for a PAID order.
All admin routes need `x-admin-key`.

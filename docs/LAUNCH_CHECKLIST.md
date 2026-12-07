# HADAF production launch checklist

## Manual USDT (TRC20) payment mode — current default
- [ ] Set `CRYPTO_WALLET_ADDRESS` to your Binance USDT deposit address for the **TRC20** network (copy it twice and send a tiny test first).
- [ ] Place a test order end to end: checkout → send small USDT → submit TXID → `/admin` → Confirm paid → open the download link.
- [ ] Check the deposit in Binance (amount, network, TXID) before every confirmation.
- [ ] Review `/legal/terms`, `/legal/privacy`, `/legal/refund` (3-day fix/refund window) and edit `components/LegalContent.ts` if anything differs from your real policy.


This checklist is required before accepting real payments.

## Configure
- [ ] Provision managed PostgreSQL and a pooled connection URL.
- [ ] Set `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_API_KEY` (32+ random characters), and `PAYMENT_WEBHOOK_SECRET` (32+ random characters).
- [ ] Configure Upstash Redis for cross-instance rate limiting.
- [ ] Set `PRIVATE_FILES_DIR` to a persistent private volume, or replace the local file handler with an S3-compatible private-object adapter.
- [ ] Upload product files to private storage and set `Product.fileKey` to a relative storage key.
- [ ] Configure `RESEND_API_KEY`, verified `STORE_EMAIL_FROM`, and `NEXT_PUBLIC_STORE_URL`.
- [ ] Select a payment provider that confirms eligibility for the seller's country, legal status, digital products and payout route.

## Provider adapter
- [ ] Implement provider-specific webhook signature verification before mapping events to HADAF's internal webhook format.
- [ ] Verify the paid amount and currency from the provider's server-side event/API, not browser query parameters.
- [ ] Record the provider transaction reference and event ID for reconciliation.
- [ ] Test duplicate, delayed, invalid-signature, underpaid, overpaid, wrong-currency and refunded events in sandbox.
- [ ] Configure provider retries and a reconciliation process for payments whose webhook delivery fails.

## Security and reliability
- [ ] Replace the temporary admin API key pattern with admin login, secure httpOnly sessions, MFA and role-based authorization.
- [ ] Add durable email queue and retry handling; do not rely on a single inline email request.
- [ ] Add customer authentication only if needed; order lookup currently uses reference + email.
- [ ] Add terms, privacy, refund/digital delivery policy, support contact and tax disclosures as applicable.
- [ ] Configure database backups and test restoration.
- [ ] Configure monitoring, alerting, error reporting and uptime checks.
- [ ] Review security headers, CSP, CSRF protections and origin restrictions.

## Load and acceptance tests
- [ ] Run API integration tests against a staging database.
- [ ] Load-test product browsing at 100, 500, 1,000 and 1,500 concurrent virtual users.
- [ ] Separately load-test checkout and order lookup; do not generate real payments in load tests.
- [ ] Test simultaneous download requests against the per-token download limit.
- [ ] Confirm p95 latency, error rate, DB pool usage and memory remain within chosen service objectives.
- [ ] Test failover/restart and verify paid orders remain recoverable.
- [ ] Launch only after all critical checks pass.
- [ ] Apply the latest schema containing `PaymentEvent` (`npx prisma db push`) and verify unique event IDs prevent duplicate fulfillment.

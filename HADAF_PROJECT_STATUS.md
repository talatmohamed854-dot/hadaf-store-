# HADAF — Project Status

**Status snapshot:** 2027-01-01 (post-merge checkpoint)  
**Repository:** `talatmohamed854-dot/hadaf-store-`  
**Staging branch:** `hadaf-staging-security`  
**Latest staging feature merge commit:** `92bb6557ec6356a1d640f933af0f87f524c48935`  
**Staging service:** https://hadaf-staging-security.onrender.com  
**Production boundary:** Production storefront, production database, production payment settings, and live orders were not changed in this work.

## 1. Canonical product model

| Product | SKU | Current staging state | Intended role |
|---|---|---|---|
| Free workbook | `freelancer-business-manager-free` | Active, USD 0, private DB file linked | Free Excel trial/acquisition product |
| HADAF Business Manager | `hadaf-business-manager` | Inactive, USD 14.99, no file key | Paid web application; keep inactive until QA and explicit launch approval |
| Historical paid workbook | `freelancer-business-manager` | Inactive, USD 12.00, private DB file linked | Historical order delivery only; must not grant web-app entitlement |

The workbook products use database-backed `StoredFile(kind="file")` storage. The paid web app is a separate licence and must not be treated as a downloadable workbook. Do not delete the historical product row while historical order items may reference it.

## 2. Runtime and staging evidence

The latest observed Render deployment is **Live** at commit `99b1208864c9ad8f6a5199f5af0ce45d26df9e0b`. Render AutoDeploy is disabled. The latest repository-only changes in PRs #36–#39 did not change the running application routes; do not assume the Render container runs the latest Git commit unless a deployment confirms it.

GitHub Actions workflow `.github/workflows/staging-smoke.yml` now executes staging HTTP smoke checks against the live staging URL. Latest run:
- Run #3, ID `53092517422`, commit `520e9956cdc392d4b16675a486f1f143726ae7e7`
- Result: **success**
- Backup regression tests: all three passed.
- HTTP checks: all nine passed — health, product list, security headers, anonymous admin rejection, invalid checkout rejection, unsigned webhook rejection, unknown download-token rejection, unknown media-ID rejection, robots and sitemap.

Earlier runs #1 and #2 also succeeded, with seven and nine HTTP checks respectively. The successful invalid-checkout and unknown-token checks are rejection tests only; they did not create orders or prove a successful customer checkout.

PR #41 adds a combined free-checkout-to-private-download route test with mocked Prisma. Its full workspace validation run #180 (ID `53092800337`) completed successfully: Prisma validation, TypeScript, lint, unit tests, and production build all passed. PR #41 was squash-merged into `hadaf-staging-security` (merge commit `7bef5ba93d9c792808ec03d1197486f68cdbbe6f`). The test is isolated; it does not create a staging order.

PR #42 adds a true PostgreSQL backup/restore test against GitHub Actions' disposable PostgreSQL service. Its latest run #185 (ID `53093586872`) completed successfully: the actual backup script created a compressed dump, a second empty PostgreSQL 16 database restored the full HADAF schema, and the synthetic `Product.fileKey` still resolved to the exact `StoredFile` bytes. The same run passed Prisma, schema introspection, additive migration compatibility, TypeScript, Lint, 84 unit tests across 19 files, and the production build. PR #42 was squash-merged into `hadaf-staging-security` (merge commit `92bb6557ec6356a1d640f933af0f87f524c48935`).

## 3. Completed staging work

- PR #40: updated status/handoff and added the legacy delivery exposure and remediation report; squash-merged as `646867356be7a3b8bc6b02737b3256f282bcb8ea`.
- PR #41: added the isolated free-workbook checkout-to-private-download route test; squash-merged as `7bef5ba93d9c792808ec03d1197486f68cdbbe6f`.
- PR #42: added the real PostgreSQL 16 CI backup/restore test, including binary `StoredFile` pointer verification; squash-merged as `92bb6557ec6356a1d640f933af0f87f524c48935`.
- All three merges were explicitly approved for the staging branch only. No production branch, production data or payments were changed.

- PRs #31–#35: atomic workspace/client/audit operations and finance/team/invitation regression coverage; all merged, CI passed. PRs #31 and #33 were deployed to staging.
- PR #36: added the staging-only HTTP smoke workflow; merged.
- PR #37: removed the obsolete, unreferenced legacy delivery HTML from the current staging tree; merged. The `/private-files/` ignore rule remains.
- PR #38: added negative smoke checks for unknown download tokens and unknown public-media IDs; merged.
- PR #39: hardened `scripts/backup.sh`, added `scripts/test-backup.sh`, and wired the isolated tests into the staging workflow; merged.

Latest staging branch head: `520e9956cdc392d4b16675a486f1f143726ae7e7`.

## 4. Backup status and limitations

The backup script now:
- Requires `DATABASE_URL`.
- Writes the database dump to a temporary file and rejects an empty or failed dump.
- Verifies gzip output before publishing the database archive.
- Archives local file directories only when present and verifies tar output before publishing it.
- Cleans incomplete temporary artifacts and retains the existing 14-day local retention rule.
- Reminds operators to copy backups off-host.

The regression test uses a mocked pg_dump and temporary test directories. It verified the success path, surfaced a simulated database-dump failure without publishing a partial dump, and rejected a simulated invalid tar archive. **No real staging or production database backup was run.** The real PostgreSQL dump/restore test passed only against GitHub Actions' disposable PostgreSQL 16 service using synthetic data.

A staging-only off-host backup implementation is prepared on branch `backup/offsite-r2-staging-2027-01-01` and review PR #43:
- `scripts/google_drive_backup.py` creates a PostgreSQL 18 custom-format dump only after confirming the exact approved staging database name and Neon endpoint, checks it with `pg_restore --list`, encrypts it with age, uploads it to a private Google Drive folder using OAuth and a resumable upload session, validates Google's upload-session host before sending the bearer token, then verifies the remote size and MD5 checksum.
- The OAuth grant requests only the non-sensitive `drive.file` scope; it is limited to files created by this integration. The integration creates and manages its own `HADAF Backups` folder.
- `.github/workflows/offsite-backup.yml` is manual-dispatch only and runs only on `hadaf-staging-security` after an explicit staging-only confirmation.
- The workflow creates a daily backup and one monthly recovery point on the first UTC day of each month. It prunes only its own daily objects older than 35 days and monthly objects older than 400 days.
- `scripts/test_google_drive_backup.py` tests OAuth refresh, folder creation, resumable upload, and remote checksum verification against a local HTTP mock; it has been added to workspace-validation CI.
- `scripts/google_drive_oauth_setup.py` runs the one-time loopback OAuth authorization locally; it requests only `drive.file`, disables inherited-scope expansion, validates the exact granted scope, prints the refresh token to the local terminal only and never stores it.
- Documentation: `docs/OFFSITE_BACKUP.md`.

Google's Standard Tier for Drive APIs is free within its published quotas, and personal Google Accounts include up to 15 GB shared across Drive, Gmail and Photos. This does not add a paid storage plan or Scaled API Tier. The account's remaining shared quota must be checked before activation. An OAuth app in External Testing issues refresh tokens that expire after 7 days; unattended backup requires a suitable Production publishing/consent setup. See the setup guide before creating credentials.

This is implementation code only. No OAuth credentials or refresh token have been created or stored, no Google Drive folder/file has been created, and no real HADAF database has been uploaded. The workflow cannot run until the owner completes the one-time OAuth setup and adds the documented GitHub secrets. It remains manual; no production database or Render service has been touched.

## 5. Delivery security status

Source review confirmed:
- Download tokens are hashed before lookup.
- Download requires a PAID order, an unexpired token, and remaining download allowance.
- Database-backed product files are resolved only from `StoredFile(kind="file")`.
- The download counter is incremented with a conditional database update before streaming.
- Public media reads only `StoredFile(kind="image")`; product files are not served from that route.
- The checkout guard validates DB-backed file references before creating an order.

The current staging tree no longer contains the old private delivery HTML, and no current staging product row points to that path. The separate metadata review found that the same path remains in the current `main` tree of this public repository. GitHub path history identifies its original addition in commit `6ac227af8daa30db345eabc8c2358b1d4fbe23cb` on 2026-12-07. Main's seed still points the historical workbook SKU at the legacy filename, and the main download route still supports filesystem fallback. The production database's current product pointer is unknown, so deleting the file from `main` before a verified private-file cutover could break downloads. **The file also remains in Git history, forks, clones, and caches unless separately remediated. No Git-history rewrite has been performed.** See `docs/SECURITY_HISTORY_REMEDIATION.md` for evidence and the safe sequence. Do not treat staging deletion as history sanitization or as revocation of the external document destination.

A valid end-to-end customer download has not yet been exercised in this stage. No paid test order was created, no order was marked paid, and no real payment was made. The free checkout/download flow, token expiry, max-download behavior, and a successful paid-order delivery flow remain separate validation tasks. Do not create or alter paid orders.

## 6. Open work and blockers

- A small number of duplicate `StoredFile` records exist from earlier uploads. Their metadata was inspected, but no duplicate cleanup or file-byte inspection was performed. Do not delete them without a separate retention/reference analysis and approval.
- Git history still contains the historical delivery HTML. Prepare a reviewed backup and coordinated history-remediation plan before any history rewrite; rewriting history can affect collaborators, forks, and existing clones.
- Main-branch PRs #3, #5, #6, #7, and #19 remain open separately from staging. Do not merge them to main or deploy to production as part of staging maintenance.
- Main-branch presentation PRs #8, #14, and #16 and draft CI PR #15 remain unreviewed/unfinished. Dependabot PRs #9–#13 remain open.
- The application is not declared production-ready. Payment-provider suitability/integration, successful order-to-delivery tests, restore verification, off-host backups, schedule/monitoring, legal/support readiness, and release approval remain outstanding.

## 7. Safety and operating boundaries

- Keep routine development on isolated branches and staging.
- Do not touch the production service, production database, payment configuration, live order/payment status, or launch flags without the owner's explicit approval.
- Keep `hadaf-business-manager` inactive at USD 14.99 until the owner explicitly approves launch.
- Never expose product files, private URLs, credentials, or customer information in Git, logs, PR descriptions, or this status document.
- Distinguish source/CI validation from deployed runtime validation. Do not claim a successful checkout or file download based only on rejection smoke tests.

## 8. Next task

1. PRs #40–#42 are now merged into `hadaf-staging-security`. Render AutoDeploy is disabled; the staging service has not been redeployed and still runs commit `99b1208864c9ad8f6a5199f5af0ce45d26df9e0b`.
2. Review PR #43 for the Google Drive staging backup. Complete OAuth consent setup with only the `drive.file` scope, publish the OAuth app appropriately so its refresh token does not expire after seven days, add the documented GitHub Actions secrets, and keep the age private identity offline. Run one manual staging backup and complete a separate restore drill. No backup artifact has been copied off-host and no schedule has been configured.
3. Complete any production private-file cutover only through a separately authorized process. Do not delete the legacy file from `main`, deploy PR #19, or rewrite Git history while the production product pointer is unknown.
4. Obtain explicit approval before any force-push/history rewrite, after a verified repository mirror and coordinated collaborator plan exist.


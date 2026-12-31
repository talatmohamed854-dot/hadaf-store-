# HADAF — Project Status

**Status snapshot:** 2026-12-27 (security review update)  
**Repository:** `talatmohamed854-dot/hadaf-store-`  
**Default branch reviewed:** `main`  
**Latest observed main commit:** `723515bb9167bde6a946426ac08e5214b3ba2047` — merged documentation-only PR #17 (2026-12-27).  
**Evidence limitation:** This snapshot was assembled from GitHub repository files, commit/PR metadata, and documentation. No local checkout or production runtime was available for this installation. Uncommitted local changes, deployed database state, live payment configuration, and actual production behavior are therefore **not verified**.

## 1. Project purpose

HADAF is a bilingual Arabic/English digital-products store. Its current seeded/catalog product is HADAF Freelancer Business Manager. The longer-term direction is to integrate the Freelancer Business Manager workspace into the same store while preserving store accounts, orders, payment controls, and secure digital delivery.

Do not create a replacement project. Continue the existing repository and preserve its current product and customer data model.

## 2. Technology and architecture observed

- Next.js 15 App Router.
- React 19 and TypeScript 5.8.
- Prisma 6 with PostgreSQL.
- Node.js 20+ is specified in the README local setup.
- Vitest tests; ESLint; TypeScript typecheck; Next.js production build.
- Dockerfile and Render configuration are present.
- README describes Render free web service + Neon PostgreSQL mode, including database-backed uploaded files.
- Optional Upstash Redis rate limiting and Resend transactional email are documented.
- Main application areas include `app/`, `components/`, `lib/`, `prisma/`, `modules/freelancer-manager/`, `docs/`, `scripts/`, and `load/`.

Observed package scripts: `dev`, `build`, `start`, `lint`, `db:push`, `db:seed`, `bootstrap`, `admin:create`, `typecheck`, `test`, `smoke`, and `backup`.

## 3. Product and business context

- The verified catalog/seed product is Freelancer Business Manager; README states the initial seed price is USD 12.00. This is repository documentation, not confirmation of the live production price.
- Product gallery assets are documented under `public/images/products/freelancer-business-manager/`.
- The private delivery asset is described as an HTML access/instructions page that directs the buyer to create a Google Sheets copy; it is not the spreadsheet itself.
- Never copy private delivery contents or access links into public docs, code, logs, or PR descriptions.
- Storefront language and product text are intended to support Arabic and English.

## 4. Functionality described as implemented in repository documentation — runtime not independently verified

- Database-backed product catalog and product API.
- Responsive bilingual storefront, product categories, search, product detail page, and image gallery.
- Cart stored in browser local storage and linked to real database product IDs.
- Checkout creates pending orders using server-side product prices; it does not itself collect or confirm payment.
- Manual USDT TRC20 flow is described: customer submits TXID; owner verifies deposit and confirms order from admin.
- Generic signed HMAC-SHA256 webhook contract, atomic payment-event/order handling, and protected download-token logic are described. This is an internal adapter contract, not an integrated payment provider.
- Customer login/account, admin login/dashboard, product upload, order management, settings, order lookup, password reset, and optional Resend emails are described in README.
- Private download tokens are documented with 30-day expiry and a five-download limit.
- Health endpoint, Vitest tests, smoke script, load-test script, and backup script are documented.
- Freelancer Manager integration paths such as `/workspace` are present in the repository documentation/package lint scope, but access control and end-to-end workspace isolation still require validation.

These items must not be called production-verified until tested against the relevant environment.

## 5. Confirmed documentation and readiness gaps

- README explicitly describes the repository as a development build, not production-ready.
- `docs/API.md` still describes the admin API key as a temporary guard and lists multiple launch-critical requirements.
- `docs/LAUNCH_CHECKLIST.md` leaves provider integration, admin hardening, storage, backups, monitoring, load testing, and release checks unchecked.
- `docs/REMAINING_STEPS_AR.md` contains an older owner-action list and says a full local build/test run is required; reconcile it with newer README changes rather than following it blindly.
- Some documentation is inconsistent about admin authentication and delivery implementation. Inspect the actual current code before changing or asserting those behaviors.
- The original main snapshot lacked root `CLAUDE.md` and HADAF master/status/handoff files; these were installed by PR #17, which is now merged into main.
- No production deployment, live payment provider, live database, or live customer order was tested in this status snapshot.

## 6. Open pull requests observed on 2026-12-27

Current states were rechecked after the protocol installation; see the corrected PR entries below.

| PR | Topic | State / key note |
|---|---|---|
| #16 | Product detail gallery accessibility and bilingual descriptions | Draft; separate workstream; validation pending. |
| #8 | Blue motion storefront design | Open; visual/browser validation and CI pending. |
| #14 | Navy storefront theme/navigation | Draft; review branch freshness before proceeding. |
| #15 | CI workflow addition | Draft; review for overlap with existing CodeQL/workspace validation workflows. |
| #3 | Remove exposed digital product file | Draft; deleting current-tree copy does not remove Git history exposure. Coordinate verified backup/history remediation and private delivery migration. |
| #5 | Keep product delivery keys stable during bootstrap | Open; superseded in part by PR #19; review before any merge. |
| #6 | Backup integrity | Open; requires staging validation. |
| #7 | Validate private delivery files before checkout | Open; fail-closed implementation is in PR #19; staging validation remains. |
| #9–#13 | Dependabot dependency/action updates | Open; review compatibility and CI before merging. |

PR #17 was merged after explicit owner authorization; PR #18 was closed as superseded by PR #19. Re-check current PR state before acting; this table is a dated snapshot.

## 7. Verified tasks during protocol installation

- Inspected the root tree and existing instruction/documentation files.
- Confirmed there was no root Claude instruction file or existing HADAF master protocol/status/handoff file on main.
- Read README, API notes, launch checklist, remaining-steps guide, deployment guide, Freelancer Manager integration plan, package scripts, and .gitignore.
- Reviewed recent main commits and selected open PR metadata.
- Created a dedicated documentation branch: `docs/hadaf-master-operating-system-2026-12-27`.
- Merged documentation PR #17 into `main` after its CodeQL and workspace validation checks completed successfully.
- Added this protocol, status, handoff, and a root Claude instruction pointer on that branch.
- No storefront, business logic, payment code, database schema, product assets, production settings, or live data were changed by protocol installation.
- No test/build command was run: this was a GitHub documentation-only operation and no local runtime/dependency environment was available. File persistence was verified by reading the updated files back from GitHub.

## 8. Prior-session code work kept separate

PR #16 contains earlier work on product-detail gallery accessibility, bilingual image alt descriptions, keyboard navigation, and language synchronization. It is isolated on `work/continue-product-gallery-2026-12-27`, not part of main and not part of this documentation-only installation. Keep it separate; inspect its CI and visual behavior before any merge proposal.

## 9. Prioritized remaining work

### P0 — Protect product delivery and production data
1. Resolve private product asset exposure and Git-history risk with a verified backup and owner-approved remediation plan.
2. Confirm where the real product access asset is stored in the deployed environment; migrate to private database/object storage as intended.
3. Verify paid-order download authorization, token limits/expiry, and no public/permanent asset URL exposure.

### P1 — Establish a verified, secure launch baseline
4. Reconcile documentation with current implementation, especially admin authentication, file delivery, payment confirmation, and free-hosting behavior.
5. Run install, typecheck, lint, tests, production build, and focused smoke tests in a reproducible local/staging environment.
6. Test the complete manual USDT order lifecycle in staging without using real funds; keep payment confirmation owner-controlled.
7. Replace temporary admin access patterns if still present; verify secure sessions, roles, MFA plan, CSRF/origin checks, and rate limiting.
8. Verify backup and restore, database migrations, monitoring, and persistent file behavior on the selected host.

### P2 — Complete the integrated business workspace
9. Continue the documented Freelancer Business Manager integration only after reviewing schema/auth boundaries and test coverage.
10. Verify workspace membership isolation, role permissions, customer/account mapping, and store purchase entitlement checks.

### P3 — Storefront quality and scale
11. Review PR #8 blue motion design and align it with the approved HADAF blue/navy identity; test mobile, keyboard, and reduced-motion behavior.
12. Review gallery PR #16 independently.
13. Validate performance and staged load targets; do not claim a concurrency target without load-test evidence.
14. Finish legal/support content, email deliverability, SEO, and launch operations.

## 10. Next task

The focused security review is complete. The immediate next task is to review the final CI results for PR #19, then arrange a private replacement upload and staging end-to-end delivery test before removing the legacy tracked asset or planning any history rewrite.


## 11. Focused private-delivery security review — 2026-12-27

**Reviewed on current `main` commit:** `0f0959e32ae703cf9e7a865d0f9f7adf80ac72f7`.

### Confirmed implementation facts
- `Product.fileKey` is the delivery pointer. The download handler supports both `db:<StoredFile id>` and a private filesystem path rooted at `PRIVATE_FILES_DIR` (default `private-files`).
- The admin upload route requires `requireAdmin`; uploaded product files are stored as `StoredFile(kind="file")` and return a `db:<id>` key. The public media route selects only `kind="image"`.
- Download requests hash the presented token, require a matching token whose order is `PAID`, enforce expiry and download count, resolve only a `kind="file"` database record for DB keys, and atomically increment the token count before returning the file.
- The current seed points the product at a legacy filesystem filename. More importantly, `prisma/seed.ts` previously included `fileKey` in its upsert update data, so a later seed could overwrite a newly uploaded `db:<id>` key. The current bootstrap also created a new product with the legacy filename.
- Checkout previously checked only that `fileKey` was non-empty. A stale or missing `db:<id>` could therefore accept an order that would later fail at download time.
- The legacy private delivery file is tracked in the public repository tree. Git history shows it was introduced in commit `6ac227af8daa30db345eabc8c2358b1d4fbe23cb` on 2026-12-07. Its content was not opened for this review. Removing it from the current tree alone will not erase historical copies.

### Changes prepared on the security branch
- Tracked in [PR #19](https://github.com/talatmohamed854-dot/hadaf-store-/pull/19), based directly on `main` after PR #17 was merged.
- Added `/private-files/` to `.gitignore` to prevent future untracked private assets from being added accidentally. This does not untrack or erase the existing committed file.
- Changed seed behavior so re-seeding preserves an existing uploaded delivery key; newly seeded products have no delivery key until an admin uploads one.
- Changed bootstrap so a newly created product has no delivery key until private upload.
- Added checkout validation that verifies every `db:<id>` reference exists as a `StoredFile(kind="file")` before accepting an order.
- Added focused unit coverage for parsing database-backed delivery keys.

### Open risks and required operational work
- The tracked legacy asset remains in the repository/history on `main`. Do not remove it or rewrite history until the private replacement is uploaded and verified; history rewriting also needs an explicit owner-approved plan because forks/caches may retain copies.
- Treat any external access destination embedded in the legacy asset as disclosed; revoke or replace that destination before relying on the private replacement.
- The production database's current `Product.fileKey`, `StoredFile` rows, and actual deployed download behavior were not accessible and remain unverified.
- Download code retains legacy filesystem compatibility, but checkout now rejects all non-`db:<id>` keys. Staging must verify the private DB file and paid-order delivery before sales are re-enabled.
- No production record, payment setting, live order, or deployment was changed.

### Validation status
- The new PR #19 head is awaiting CodeQL and workspace validation CI. Local checkout/runtime and staging checkout/paid-order delivery tests have not been run in this environment.
- Existing PRs #3, #5, and #7 remain separate and unmerged; this branch implements the relevant safe portions without deleting the current delivery asset.


### Delivery security phase — execution blocker (2026-12-27)
The code-level remediation is prepared in PR #19, but this phase is **not complete** and the next phase must not begin yet.

The remaining cutover requires all of the following:
1. A staging environment with its own database and admin session; production is not a safe substitute for first-time migration validation.
2. The owner-controlled original delivery artifact (or an owner-approved replacement). Do not retrieve or print the legacy committed asset's contents in chat or PRs.
3. Upload the artifact through the existing authenticated admin product upload control. The admin UI already supports upload and returns a `db:<StoredFile id>` key; save that key to the product only after verifying the upload.
4. Verify staging checkout rejects missing/invalid delivery keys, then verify a paid test order can download the correct private file, expiry and download limits work, and no public media route serves the private file.
5. After successful staging verification, remove the legacy file from the current repository tree and create a separate, carefully reviewed Git-history remediation plan. Rotate/revoke any external access destination previously embedded in the legacy asset.

**Access limitation:** No staging database/admin session or authorized file upload channel is connected to this GitHub session. GitHub repository access cannot read or modify Render environment variables, database rows, or authenticated admin sessions. No deployment or production mutation was attempted.

**Validation limitation:** PR #18 was closed as superseded. PR #19 triggered CodeQL and workspace validation after targeting main; final outcomes are pending. The local clone attempt failed because this execution environment could not resolve github.com. Vitest, typecheck, lint, build, and end-to-end tests remain unexecuted.

### Fail-closed checkout correction — 2026-12-27
- Re-reviewed the checkout guard in the initial PR #18 implementation and corrected it in PR #19 and found that the initial helper ignored legacy filesystem keys; that allowed a product with a legacy path to pass the new database-file check.
- Updated `lib/product-delivery.ts` in PR #19 so checkout validation returns `null` unless every selected product has a well-formed `db:<id>` key. Empty and whitespace-padded IDs are rejected; duplicate IDs are deduplicated.
- Expanded `tests/product-delivery.test.ts` to cover legacy path rejection, missing keys, empty IDs, whitespace-padded IDs, and valid duplicate IDs.
- The existing checkout route already returns HTTP 409 when the helper returns `null`, so legacy-file products now fail closed before an order is created. Valid DB keys are still checked against `StoredFile(kind="file")`.
- These are source changes only. PR #19's CodeQL and workspace validation workflows were triggered after the final status update; review their latest outcomes before merge.
- This does not migrate the real product file or validate the deployed database. The private upload and staging fulfillment checks remain mandatory.

### CI validation and delivery artifact preparation — 2026-12-27
- PR #19 head `ede2e87bb163de99f38f22cd2497e302db167b51` completed the repository validation workflow successfully: Prisma schema validation, client generation, disposable PostgreSQL schema application, migration compatibility check, TypeScript typecheck, lint, Vitest, and production build all passed.
- CodeQL security analysis also completed successfully on the same head.
- Located the owner-provided `Freelancer-Business-Manager-Access-v2.html` in the Library. Prepared a private local replacement artifact that updates its Google Sheets copy destination to the current product sheet reference. The original file contents and access URL were not copied into repository source, PR text, or status documentation.
- Prepared artifact path: `/mnt/data/files/HADAF-Freelancer-Business-Manager-Access.html`. It has not been uploaded to any admin environment.
- Delivery-security phase remains blocked on a real staging environment with a separate database and authenticated admin upload session. No Render or production database access is connected to this session. Do not merge/deploy the fail-closed checkout change until the operational impact and staging migration are confirmed.


### Latest verified CI recheck — 2026-12-27
- Re-fetched PR #19 directly from GitHub. It remains open, not merged, based on `main`, and currently mergeable; current head is `2487708a482f8999aac028ea5dee7eefac51c3fb`.
- Re-fetched workflow runs for this exact head: **CodeQL security analysis = success** and **Workspace integration validation = success**.
- This supersedes earlier pending/running CI statements and the older `ede2e87...` checkpoint above. The successful workflow includes the repository's configured Prisma, PostgreSQL schema/migration, TypeScript, lint, Vitest, and production-build checks as recorded by the workflow/status evidence.
- CI success closes the automated code-validation subtask only. It does not close the delivery-security phase: there is still no connected isolated staging database/admin session, no verified staging upload, and no end-to-end checkout/paid-download/expiry/limit/public-media test. Production `Product.fileKey` and deployment state remain unknown.
- PR #19 remains unmerged. Do not merge/deploy the fail-closed checkout change until the staging cutover is verified and its production impact is understood. The legacy tracked asset and its Git history also remain unresolved.


## Neon and Render staging setup — 2026-12-27 (latest)
- Neon connection is active. Read-only inspection identified the existing Neon project `summer-hill-35794710`, region `aws-us-east-2`, with a default branch named `production`. Its `neondb` database contains the HADAF application tables (`Product`, `StoredFile`, `Order`, `DownloadToken`, `PaymentEvent`, `User`, and related tables). No production rows were modified.
- Render connection is active. Workspace `Talat's workspace` contains web services `hadaf-store` and `hadaf-shop`; both deploy from `main` in Ohio. The account has no Render-managed Postgres instances. The Render service environment-variable name inventory confirms both services have `DATABASE_URL`; values were not read or exposed.
- Created a separate, empty Neon project `hadaf-staging` (project id `twilight-shape-09755650`) in `aws-us-east-2`, with a separate default branch `staging` and database `hadaf_staging`. This is not a clone of production and contains no production customer/order rows. Compute is configured at 0.25 CU maximum. The account rejected a custom suspend timeout and a 24-hour history window; project creation succeeded after using the account's permitted 6-hour history window.
- Attempted to provision a separate Render staging web service from PR #19 with only staging-specific database/auth credentials and no production payment secrets. The create-service action was blocked by the platform security gate; no Render staging service or deployment was created. Do not claim staging web deployment is ready.
- Current PR #19 was re-fetched: open, unmerged, mergeable, head `7a25b9bf2cdd43f436e67c41624db3f881dadf02`. CodeQL and Workspace integration validation both passed for that exact head.
- Security phase remains open. Next: establish the staging Render service using a secure approved flow, initialize its schema on the isolated staging DB, create staging-only admin access, upload the owner-approved private delivery artifact, then run checkout/paid-download/expiry/download-limit/public-media isolation tests. Do not merge PR #19, change production, or start storefront UI work before these checks pass.


## Superseding live staging checkpoint — 2026-12-27 16:28 UTC
This section supersedes the older staging statements above that said no Render staging service existed or that the Neon staging database might contain production data.

### Verified infrastructure
- Neon staging project: `hadaf-staging` (`twilight-shape-09755650`), default branch `staging` (`br-sweet-heart-bogmpmqi`), database `hadaf_staging`.
- Before deployment, the staging database had **zero application tables**. It is a separate Neon project, not a production clone.
- Render staging service: `hadaf-staging-security` (`srv-dcojnkvb9u1s73f58iag`), URL: https://hadaf-staging-security.onrender.com
- Service deploys from branch `hadaf-staging-security`, commit `85199bbdc98350b42b90391d58b0d36f78f9fd28` (the current PR #19 head at deployment time), using the repository Dockerfile. Auto-deploy is disabled.
- The Docker build succeeded. Render reports the deployment as `live`; Next.js reported `Ready`.
- The startup migration script safely initialized the empty staging schema, marked the legacy baseline and workspace migration as applied, and reported no pending migrations.
- Bootstrap created the initial catalog product with `fileKey = null`, explicitly requiring a private delivery upload before sales.
- Post-deployment read-only database checks found 20 expected application/migration tables, one initial product, zero admin users, and zero StoredFile rows.
- Staging service environment-variable names were verified as `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_API_KEY`, and `NODE_ENV`. Secret values were not read back or exposed.
- Production services `hadaf-store` and `hadaf-shop`, their environment variables, and the production database were not modified.

### Remaining blockers — security phase stays open
1. Create staging-only admin credentials by setting `ADMIN_EMAIL` and `ADMIN_PASSWORD` directly in the Render service environment (never paste them into chat). The current staging database has no admin user.
2. Verify the staging admin login, then upload the owner-approved private delivery artifact through the authenticated admin upload interface.
3. Verify the product is linked to a valid `db:<StoredFile id>` key.
4. Run staging end-to-end tests: checkout fail-closed behavior, paid-order download authorization, token expiry, download limits, and public-media isolation.
5. Resolve the legacy tracked delivery asset and Git-history exposure in a separately planned remediation. Do not rewrite Git history without a separate explicit decision.
6. Do not merge PR #19, change production, or begin storefront UI work until the staging delivery tests and production cutover impact are reviewed.

### Notes
- The external health endpoint could not be independently fetched from this execution environment. Render's own deployment state and startup logs are the evidence for service readiness; treat HTTP health verification as still pending.
- Build output contained non-blocking Autoprefixer warnings in `app/workspace/workspace.css` and an npm deprecation notice for ESLint 8.57.1. Do not confuse these warnings with a failed build.


## Verified staging continuation — 2026-12-29

This section supersedes earlier statements in this file that said the staging database had no admin/product file upload or that the owner upload was still pending.

### Current staging evidence
- Render service `hadaf-staging-security` is configured on branch `hadaf-staging-security`; auto-deploy is disabled. The latest observed deployment is **Live** at commit `897c00936fb20b4ca1425effe0cefc3165f06f56`.
- Render startup logs on 2026-12-29 show the staging database probe completed, Prisma found no pending migrations, and Next.js reached `Ready`.
- The isolated Neon staging branch `br-sweet-heart-bogmpmqi` and database `hadaf_staging` are reachable. Read-only inspection confirms the active `freelancer-business-manager` product has a non-null `db:<StoredFile id>` key that resolves to a `StoredFile` row with `kind='file'`.
- The linked workbook record is `HADAF Freelancer Business Manager.xlsx`, 165,566 bytes. The staging database currently contains four private-file records with the same filename and size; only one is linked to the active product. Do not delete the other records until references and upload history are reconciled.
- Staging currently has zero orders. No paid test order or live order was created.
- The deployed staging checkout source contains fail-closed validation: it rejects missing or malformed delivery keys, checks that each referenced database file exists with `kind='file'`, and rejects invalid products before creating an order.
- PR #19 remains open and unmerged. Its CodeQL and Workspace integration validation workflows completed successfully; the workspace job included Prisma validation, disposable PostgreSQL migration compatibility, TypeScript, lint, unit tests, and production build.
- Comparing staging and the PR branch shows they have diverged in their documentation/migration-diagnostics commits, although the relevant checkout and delivery helper source files match. Do not merge or retarget branches until the commit histories and deployment impact are reconciled.
- The staging service is the only environment inspected for these changes. Production services, production database, payment settings, and live orders were not modified.

### Remaining security verification
1. Exercise checkout rejection paths in staging without creating a payable order.
2. Complete a controlled staging-only paid-order/download flow, then verify token expiry, download limits, and that public media cannot serve private files. Keep all tests isolated from production and real payments.
3. Reconcile the three unlinked duplicate private-file records before any cleanup.
4. Resolve the legacy tracked delivery artifact and its Git-history exposure through a separate reviewed remediation plan; do not rewrite history as part of routine deployment.
5. Do not merge PR #19, deploy to production, or start storefront redesign until the end-to-end security checks pass.

### Evidence limitation
The external health endpoint could not be reached from this execution environment. Render deployment state and startup logs establish that the service started, but an independent HTTP health response and the complete end-to-end fulfillment flow remain unverified.


## Free-product launch preparation — 2026-12-29 (supersedes earlier status where conflicting)

### Store changes implemented on staging
- Checkout now validates that every product has a valid database-backed private file before creating an order.
- A cart containing only zero-price products is fulfilled without payment configuration. It creates a FREE-provider order, hashed download tokens, expiry and download limits, and returns the download URL directly on the confirmation page.
- Paid carts continue to require payment instructions; the free path does not bypass paid-order payment checks.
- Storefront cards and product details label zero-price items as free. Order lookup distinguishes FREE orders from paid orders, and delivery instructions explain the different flows.
- Delivery email wording is neutral and accurate for both free and paid fulfilment.
- Public media lookup is restricted to StoredFile(kind=image); private product files remain behind token-based download.
- Docker build now runs Prisma generation, TypeScript checking, unit tests, and the Next.js production build.
- Latest verified test run: 31 tests passed across 9 test files, including free checkout, download-token enforcement, public-media isolation, and delivery-email wording.
- Latest build completed successfully. The corresponding Render staging deployment was still in update_in_progress at the time of this status update; do not treat it as Live until Render confirms.

### Free workbook prepared
- Created a separate bilingual Excel free edition; the existing paid workbook was not modified.
- Sheets: Start Here, Dashboard, Clients, Projects, Invoices, Settings.
- Limits: 25 clients, 25 projects, 50 invoices.
- Dashboard covers invoiced, collected, outstanding, overdue invoices, active projects, and client count.
- Formula cells are protected; input cells are unlocked. Sample data is clearly identified for replacement.
- Workbook recalculation and sample formulas were checked in LibreOffice.

### Staging product record
- Draft product slug: freelancer-business-manager-free.
- Price: 0 USD; active=false.
- fileKey is currently NULL. The draft is not publishable until the workbook is uploaded through the authenticated admin upload flow and linked as a private StoredFile(kind=file).
- No test orders or download tokens were created. Production store, production database, and live orders remain untouched.

### Remaining before launch
1. Upload the prepared free workbook to the staging draft product using the admin upload flow; keep the product inactive until the file reference is verified.
2. Verify the linked StoredFile record and run a real staging-only free checkout/download test.
3. Verify the order lookup/reissue flow for a free order.
4. Review product page copy and cover image, then confirm the free listing.
5. Only after staging verification, plan the production listing. Do not change the paid product price or production data as part of this work.

## Superseding product identity update — 2026-12-31

This section supersedes older status text that described the paid workbook SKU as the Business Manager application.

### Canonical product separation
- Free Excel trial: `freelancer-business-manager-free`, USD 0. It is the workbook trial only.
- Paid web application: `hadaf-business-manager`, target one-time price USD 14.99. It is the actual HADAF Business Manager product.
- Historical paid workbook record: `freelancer-business-manager`. It is not the web application and must not grant application access. Keep it inactive so historical OrderItem records remain referentially intact; do not seed or reactivate it.

### Implementation in progress
- Feature branch: `feature/hadaf-business-manager-web-license-2026-12-31`, based on `hadaf-staging-security`.
- Added a shared product-slug module and changed the access check to require a PAID order tied to the dedicated web-app SKU and signed-in user ID.
- Checkout recognizes the web app as a non-downloadable product, requires a signed-in account, uses the account email, and leaves the paid order pending until payment verification.
- Fulfilment creates download tokens only for file products; the web app grants access through the paid order entitlement.
- Bootstrap now creates the web-app catalogue record at USD 14.99 as inactive. It does not create/re-activate the historical paid workbook.
- The normal seed now targets only the free Excel trial and preserves its private file pointer.
- Product details, checkout/login return path, account orders, and order lookup distinguish an app licence from downloadable Excel files.
- Added tests for dedicated SKU entitlement and rejection of the historical workbook SKU as an app licence.

### Safety and verification state
- The staging database currently has an inactive historical paid workbook row and an active free workbook row; no web-app SKU row existed at the last read-only check. The next staging bootstrap will insert the app SKU as inactive.
- Existing staging order history is not deleted or rewritten.
- Production database, production catalog, production service, payment settings, and customer records were not changed.
- CI and staging runtime verification for this feature branch are pending. The app listing remains inactive until the product QA and launch decision are complete.


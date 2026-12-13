# HADAF Freelancer Manager — staged integration

The separate Freelancer Manager project is being rebuilt inside HADAF Digital Store. The store remains the single application and owns authentication, customer accounts, orders, payments and downloads.

## Imported reference source

The `legacy/` folder preserves the original dashboard, client/project and finance panels, team/settings/subscription panels, overview logic, tenant helper, stylesheet and original Prisma schema. These files are reference-only and are not imported into the active runtime.

## Implemented in the store branch

- Added workspace, membership, client and project models to the store's active `prisma/schema.prisma`.
- Added authenticated workspace listing and creation at `/api/workspaces`.
- Added membership-checked client/project list and create endpoints, plus client archival.
- Added a live clients/projects dashboard at `/workspace`, using the store's `getSessionUser()` session.
- Added workspace invoice, payment and expense models.
- Added membership-checked APIs to create and list invoices, record payments, list expenses and calculate currency-separated reports.
- Invoice payments are checked against the invoice currency and outstanding balance; linked invoice status is updated to partial or paid.
- Added an interactive finance dashboard for invoice, payment, expense and report records.
- Added workspace team management with email-bound invitations, invitation acceptance and revocation, role changes, member removal, and an audit trail for team actions.
- Added workspace settings for the workspace name and default currency, with owner/admin-only updates and audit records containing before/after values.
- Expanded audit coverage to workspace creation and settings updates, client creation and archival, project creation, invoice creation, payment recording, expense creation, and team invitation/member changes.
- Audit entries identify the acting account by user ID and email; event details are limited to operational context rather than secrets or invitation tokens.
- Invitations are stored as token hashes, expire after seven days, and can only be accepted by a signed-in account whose email matches the invited address. The invitation link is shown for manual sharing because no email provider is configured.
- Team role rules prevent admins from changing administrator roles or removing the workspace owner; only the owner can grant administrator access.
- Reports do not perform foreign-exchange conversion; figures remain grouped by currency.
- The API derives the user from the store session and checks workspace membership for every workspace-scoped operation.

## Required before runtime use

The Prisma schema has been updated in Git, but no database schema change has been applied. After reviewing and backing up a configured test database, a maintainer must run the project's Prisma schema deployment procedure, regenerate Prisma Client, and run typecheck, lint, tests and production build. Do not apply this to a production database before review and backup.

## Remaining integration stages

1. Verify all workspace, team, settings and finance operations against a test database.
2. Add edit/cancel/export flows for invoices and expenses, with matching audit events.
3. Add project status management and richer workspace reports.
4. Review audit-log access, retention and pagination before production use.

The finance records are bookkeeping records only. No payment gateway, money transfer, paid subscription or production deployment is enabled by this integration.


## Technical validation and safety hardening

- Added a GitHub Actions workflow that runs Prisma schema validation, Prisma Client generation, TypeScript checks, scoped ESLint checks, unit tests, and a production build using CI-only environment values.
- Excluded `modules/freelancer-manager/legacy/` from TypeScript compilation. These files remain preserved as reference material and are not imported by the active workspace module.
- Changed invoice-linked payment recording to a serializable database transaction. The invoice balance is re-read inside the transaction, the payment and invoice status update are atomic, and the audit event is committed in the same transaction. Concurrent serialization conflicts return a retryable conflict response.
- The repository currently has no `package-lock.json` and no Prisma migrations directory. CI therefore installs from `package.json`; before production schema rollout, establish a reviewed migration baseline and validate it against a disposable copy of the existing database. Do not run `prisma db push` against production as a substitute for this review.
- The initial full-project lint exposed existing navigation-rule violations in unrelated storefront pages. The CI lint command is scoped to the changed workspace integration surface; the storefront-wide lint backlog remains separate.

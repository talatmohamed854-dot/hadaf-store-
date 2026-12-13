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

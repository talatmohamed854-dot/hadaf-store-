# HADAF Freelancer Manager — staged integration

The separate Freelancer Manager project is being rebuilt inside HADAF Digital Store. The store remains the single application and owns authentication, customer accounts, orders, payments and downloads.

## Imported reference source

The `legacy/` folder preserves the original dashboard, client/project and finance panels, team/settings/subscription panels, overview logic, tenant helper, stylesheet and original Prisma schema. These files are reference-only and are not imported into the active runtime.

## Implemented in the store branch

- Added workspace, membership, client and project models to the store's active `prisma/schema.prisma`.
- Added authenticated workspace listing and creation at `/api/workspaces`.
- Added membership-checked client/project list and create endpoints.
- Added client archival scoped to both workspace and client IDs.
- Added a live clients/projects dashboard at `/workspace`, using the store's `getSessionUser()` session.
- The API never trusts a browser-supplied user ID. It resolves the current user from the signed store session and verifies workspace membership for each workspace-scoped request.
- The original store schema and authentication implementation remain in place.

## Required before runtime use

The schema has been updated in Git, but no database schema change has been applied. After reviewing and backing up the target database, a maintainer must run the project's Prisma schema deployment procedure (currently `npx prisma db push`) against a configured PostgreSQL database, then regenerate Prisma Client and run typecheck, lint, tests and production build. Do not apply this to a production database before review and backup.

## Remaining integration stages

1. Verify workspace/client/project persistence against a test database.
2. Add project editing, status transitions and due-date editing.
3. Rebuild invoices, recorded payments, expenses and financial reports.
4. Add team invitations, roles and audit log.
5. Add workspace settings and any subscription presentation only if needed.

The legacy subscription component is reference material only. No billing provider, paid subscription, external payment action or production deployment is enabled by this integration.

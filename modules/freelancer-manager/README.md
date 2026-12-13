# HADAF Freelancer Manager — staged integration

This folder contains the imported source material from the separate HADAF Freelancer Business Manager project.

## Imported source

- Dashboard shell and navigation
- Client and project management panel
- Invoice, payment, expense and reporting panel
- Team management interface and audit-log presentation
- Workspace settings and subscription presentation components
- Workspace overview calculations and tenant-access helper
- Original Prisma schema, retained as a migration reference only
- Original dashboard stylesheet

## Important boundary

These files are preserved under `legacy/` as source material. They are **not wired into the store runtime yet**. Do not import the legacy Prisma schema into the active store schema and do not restore its NextAuth configuration. The store continues to own authentication, customer accounts, orders, payments and downloads.

## Fresh implementation direction

The new application should be rebuilt under `app/workspace` and `lib/workspace`, using the store's verified `getSessionUser()` identity. Add workspace tables to the store Prisma schema through a reviewed migration, preserving all existing store models. Every workspace API must derive the user ID from the server session and verify membership before reading or writing tenant data.

## Staged feature order

1. Workspace creation, membership and server-side access checks.
2. Clients and projects.
3. Invoices, recorded payments and expenses.
4. Reports and dashboard overview.
5. Team invitations, roles and audit log.
6. Settings and optional subscription UI only; no billing provider or paid activation.

The legacy subscription component is reference material only. No paid service, subscription, payment integration or production deployment is enabled by this import.

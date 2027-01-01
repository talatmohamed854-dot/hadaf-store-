# HADAF — Session Handoff

**Updated:** 2027-01-01 (post-merge checkpoint)  
**Repository:** `talatmohamed854-dot/hadaf-store-`  
**Staging branch:** `hadaf-staging-security`  
**Latest staging feature merge:** `92bb6557ec6356a1d640f933af0f87f524c48935` (followed by two documentation checkpoint commits)  
**Staging URL:** https://hadaf-staging-security.onrender.com

## Verified

- PRs #31–#39 are merged to the staging branch. Latest staging HTTP smoke run #3 (`53092517422`) passed all nine HTTP checks and three isolated backup failure/verification checks.
- PR #41's free-workbook checkout-to-download test passed validation run #180 (`53092800337`): 20 test files, 85 tests, TypeScript, Lint and production build all succeeded. PR #41 was squash-merged into `hadaf-staging-security` (merge commit `7bef5ba93d9c792808ec03d1197486f68cdbbe6f`).
- PR #42's actual PostgreSQL backup/restore test passed validation run #185 (`53093586872`):
  - Real gzip PostgreSQL backup produced by `scripts/backup.sh`.
  - Restored the full schema into a second, empty PostgreSQL 16 database.
  - Confirmed the synthetic Product file pointer still resolves to the exact StoredFile binary bytes.
  - Prisma validation/schema generation, schema apply/introspection, additive migration compatibility, TypeScript, Lint, 19 test files/84 tests, and production build all passed.
- Both new tests use CI-only synthetic data. They do not create staging orders, connect to Neon, or access production.
- PR #40, #41 and #42 were squash-merged into `hadaf-staging-security` on 2027-01-01. Merge commits: #40 `646867356be7a3b8bc6b02737b3256f282bcb8ea`; #41 `7bef5ba93d9c792808ec03d1197486f68cdbbe6f`; #42 `92bb6557ec6356a1d640f933af0f87f524c48935`. Their changes are on the staging source branch but have not been deployed to Render.

## Legacy asset review

- This is a public repository.
- The legacy delivery HTML is absent from the staging tree after PR #37, but remains in the current `main` tree and Git history. Original addition: commit `6ac227af8daa30db345eabc8c2358b1d4fbe23cb` (2026-12-07).
- It is also absent from the draft PR #3 branch tree, but remains present at PR #19's branch tip. A deletion proposal alone does not erase history.
- Main's seed still points the historical paid workbook SKU at the legacy filename, and main's download route supports filesystem fallback. Production's current DB pointer was not inspected.
- Do not delete the file from main, merge/deploy PR #19, or rewrite history until the replacement is privately uploaded and the production pointer is verified through an owner-approved cutover.
- History rewrite/force-push requires explicit separate approval, a verified repository mirror, and a collaborator/fork coordination plan. Public forks/caches may retain copies.
- Evidence and sequence: `docs/SECURITY_HISTORY_REMEDIATION.md`.

## Backup boundaries

- The actual restore test ran in GitHub Actions against a disposable PostgreSQL 16 database and synthetic rows only.
- No real staging/production database backup or restore was run. PR #43 prepares a staging-only manual Google Drive workflow on branch `backup/offsite-r2-staging-2027-01-01`; it is not merged or configured, no OAuth secrets exist, and no real database backup was uploaded. It uses only the non-sensitive drive.file scope, rejects any database URL that does not exactly match the approved staging database and Neon endpoint, encrypts a PostgreSQL 18 dump with age, validates Google's upload-session host, and verifies remote size and MD5.
- Do not declare production backup readiness based on CI. A real backup/restore drill and off-host storage remain separate operational tasks.

## Boundaries

- Production service, database, payment settings and orders are unchanged.
- Do not create or mark a paid order as PAID; do not perform a real payment.
- Keep `hadaf-business-manager` inactive at USD 14.99 until explicit launch approval.
- Do not clean up duplicate StoredFile rows without reference analysis and approval.

## Next action

1. PRs #40–#42 are merged to `hadaf-staging-security`; do not merge them again. Render AutoDeploy remains off, so the service still runs its previously deployed commit.
2. Review PR #43 for Google Drive backup. Complete the documented OAuth consent/client/refresh-token setup with only drive.file scope; keep the app out of Testing status for unattended use because Testing refresh tokens expire after seven days. Add the GitHub Actions secrets, generate an age identity offline, then manually run one staging backup and complete a restore drill. The script retains 35 days of daily and 400 days of monthly objects in its app-owned folder.
3. Keep the main-branch delivery file in place until production's actual file pointer is verified and migrated.
4. Treat Git history rewrite as a separate owner-approved operation.
5. The backup workflow is manual-dispatch only. GitHub schedule events run from the default branch, so automated scheduling needs a separate explicitly approved default-branch PR.

## Links

- [PR #40 — status/handoff/history review](https://github.com/talatmohamed854-dot/hadaf-store-/pull/40)
- [PR #41 — free checkout-to-download test](https://github.com/talatmohamed854-dot/hadaf-store-/pull/41)
- [PR #42 — PostgreSQL backup restore test](https://github.com/talatmohamed854-dot/hadaf-store-/pull/42)
- [PR #43 — encrypted staging off-host backup](https://github.com/talatmohamed854-dot/hadaf-store-/pull/43)
- [PR #37 — staging legacy file removal](https://github.com/talatmohamed854-dot/hadaf-store-/pull/37)
- [PR #39 — backup integrity hardening](https://github.com/talatmohamed854-dot/hadaf-store-/pull/39)
- [PR #41 validation run](https://github.com/talatmohamed854-dot/hadaf-store-/actions/runs/53092800337)
- [PR #42 validation run](https://github.com/talatmohamed854-dot/hadaf-store-/actions/runs/53093586872)

Before continuing, read `HADAF_MASTER_PROTOCOL.md`, this handoff, and `HADAF_PROJECT_STATUS.md`. Re-check the PR states and do not repeat completed checks without a reason.

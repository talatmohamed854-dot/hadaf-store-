# HADAF — Session Handoff

**Updated:** 2027-01-01  
**Repository:** `talatmohamed854-dot/hadaf-store-`  
**Staging branch:** `hadaf-staging-security`  
**Latest staging source head:** `520e9956cdc392d4b16675a486f1f143726ae7e7`  
**Staging URL:** https://hadaf-staging-security.onrender.com

## Verified

- PRs #31–#39 are merged to the staging branch. Latest staging HTTP smoke workflow run #3 (`53092517422`) passed all nine HTTP checks and three mocked backup failure/verification checks.
- PR #41's isolated route-level free-checkout-to-download test passed its complete validation run #180 (`53092800337`): Prisma, typecheck, lint, unit tests, and production build. PR #41 remains open/unmerged; it does not create real orders.
- PR #42 adds an actual PostgreSQL dump/restore test against the disposable GitHub Actions PostgreSQL service. At the last check, its workflow run `53093279717` was still in progress. Check this run and inspect restore-step logs before declaring success.
- The test restore fixture is synthetic and proves that the restored Product file pointer still resolves to the exact StoredFile binary bytes. It must never run against Neon staging or production.

## Legacy asset review

- This is a public repository.
- The legacy delivery HTML is absent from the staging tree after PR #37, but it remains in the current `main` tree and in Git history. Its original path addition is commit `6ac227af8daa30db345eabc8c2358b1d4fbe23cb` (2026-12-07).
- Main's seed still points the historical paid workbook SKU at the legacy filename, and main's download route supports filesystem fallback. Production's current DB pointer was not inspected.
- Do not delete the file from main, merge/deploy PR #19, or rewrite history until the replacement is privately uploaded and the production pointer is verified through an owner-approved cutover.
- History rewrite/force-push requires explicit separate approval, a verified repository mirror, and a collaborator/fork coordination plan. Public forks/caches may retain copies.
- Evidence and remediation sequence: `docs/SECURITY_HISTORY_REMEDIATION.md`.

## Boundaries

- Production service, database, payment settings and orders are unchanged.
- Do not create or mark a paid order as PAID; do not perform a real payment.
- Keep `hadaf-business-manager` inactive at USD 14.99 until explicit launch approval.
- Do not clean up duplicate StoredFile rows without reference analysis and approval.
- No real staging/production backup or restore has been run; the current restore test is CI-only. No off-host backup or scheduled job is verified.

## Next action

1. Check PR #42 run `53093279717` until the restore step and full validation complete. Correct any failure and re-run CI.
2. Review the results; keep PR #41/#42 as unmerged PRs pending owner approval.
3. Maintain the safe main-branch file hold until the production private-file pointer is migrated and verified. History rewrite remains a separate owner-approved action.

## Links

- [PR #41 — free checkout-to-download test](https://github.com/talatmohamed854-dot/hadaf-store-/pull/41)
- [PR #42 — PostgreSQL backup restore test](https://github.com/talatmohamed854-dot/hadaf-store-/pull/42)
- [PR #40 — status/handoff/history review](https://github.com/talatmohamed854-dot/hadaf-store-/pull/40)
- [PR #37 — staging legacy file removal](https://github.com/talatmohamed854-dot/hadaf-store-/pull/37)
- [PR #39 — backup integrity hardening](https://github.com/talatmohamed854-dot/hadaf-store-/pull/39)
- [PR #41 validation run](https://github.com/talatmohamed854-dot/hadaf-store-/actions/runs/53092800337)
- [PR #42 validation run](https://github.com/talatmohamed854-dot/hadaf-store-/actions/runs/53093279717)

Before continuing, read `HADAF_MASTER_PROTOCOL.md`, this handoff, and `HADAF_PROJECT_STATUS.md`; then check PR #42's actual CI conclusion. Do not repeat already completed checks without a reason.

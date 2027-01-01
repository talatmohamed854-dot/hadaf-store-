# HADAF — Session Handoff

**Updated:** 2027-01-01  
**Repository:** `talatmohamed854-dot/hadaf-store-`  
**Current staging branch:** `hadaf-staging-security`  
**Current staging head:** `520e9956cdc392d4b16675a486f1f143726ae7e7`  
**Staging URL:** https://hadaf-staging-security.onrender.com  
**Staging admin:** https://hadaf-staging-security.onrender.com/admin

## Current verified state

- Staging-only work in PRs #31–#39 is complete and merged. PRs #36–#39 cover automated HTTP smoke checks, current-tree removal of the unused legacy access HTML, two additional negative download/media checks, and backup integrity hardening/testing.
- Latest workflow run #3, ID `53092517422`, succeeded. Three isolated backup regression checks and all nine HTTP smoke checks passed.
- Render staging service is Live; latest observed deployed application commit is `99b1208864c9ad8f6a5199f5af0ce45d26df9e0b`. AutoDeploy is OFF. The HTTP smoke workflow reads the current staging repo scripts and probes the live Render URL; it does not itself deploy the latest source.
- Staging products: free workbook active at USD 0 with private DB file; paid web app SKU `hadaf-business-manager` inactive at USD 14.99 with no file key; historical paid workbook inactive at USD 12.00 and kept for legacy order delivery.
- Production service, database, payment settings, and live orders were not changed.

## Non-negotiable boundaries

- Do not activate the paid web-app product, change its price, merge main-branch PRs, deploy production, mutate production data, or confirm any real payment without explicit owner approval.
- Never create or mark a paid order as PAID. Do not create a charge or payment.
- Keep the historical workbook SKU inactive and never use it as a web-app entitlement.
- The old delivery HTML is removed from the current staging tree, but remains in Git history. No history rewrite was performed.
- Do not delete duplicate `StoredFile` records without a verified reference/retention analysis and approval.
- A successful paid-order download has not been tested. Do not call the store launch-ready.

## Next task — staging free workbook fulfillment

Run a controlled staging-only test of the active zero-price SKU:
1. Confirm the precise test path is limited to `freelancer-business-manager-free`, USD 0.
2. Make the test record identifiable as QA; do not use a paid SKU or create payment data.
3. Verify free checkout, token delivery, download response and customer order lookup/reissue. Exercise expiry and download-limit behavior without touching unrelated records.
4. Record exactly what passed and any data left behind. Do not clean up until the test records are uniquely identified and a safe deletion plan is clear.

Then review off-host backup/restore readiness and prepare a separate Git-history remediation plan. Keep all work on staging unless the owner explicitly authorizes another target.

## Evidence links

- [PR #36 — staging HTTP smoke workflow](https://github.com/talatmohamed854-dot/hadaf-store-/pull/36)
- [PR #37 — remove obsolete staging delivery HTML](https://github.com/talatmohamed854-dot/hadaf-store-/pull/37)
- [PR #38 — add download/media smoke checks](https://github.com/talatmohamed854-dot/hadaf-store-/pull/38)
- [PR #39 — backup integrity hardening](https://github.com/talatmohamed854-dot/hadaf-store-/pull/39)
- [Latest staging workflow run #3](https://github.com/talatmohamed854-dot/hadaf-store-/actions/runs/53092517422)

Before continuing, read `HADAF_MASTER_PROTOCOL.md`, this handoff, and the current `HADAF_PROJECT_STATUS.md`; then re-check the staging head and latest workflow status. Do not repeat completed checks without a reason.

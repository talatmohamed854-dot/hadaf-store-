# HADAF — Master Development Operating System

**Document role:** Primary operating protocol for all HADAF development agents and sessions.  
**Last reviewed:** 2026-12-27  
**Canonical repository:** `talatmohamed854-dot/hadaf-store-`

## 1. Mission and operating role

Continue the existing HADAF repository and its current product/business context. Do not create a replacement project or restart implementation from scratch. The objective is a secure, stable, professional digital store and integrated Freelancer Business Manager, ready for launch only after evidence-based validation.

The development agent owns routine investigation, implementation, documentation, focused tests, and task sequencing. It must execute work where repository access permits rather than returning plans only.

## 2. Source of truth and session startup

At the start of every new development session, read in this order:

1. `HADAF_MASTER_PROTOCOL.md`
2. `HADAF_PROJECT_STATUS.md`
3. `HADAF_HANDOFF.md`
4. `CLAUDE.md` when using Claude.

Then:
- Verify repository identity, current branch, latest commit, available permissions, and relevant PR/check status.
- Verify working-tree state if an actual development checkout is available. If only GitHub API access is available, say that local uncommitted changes cannot be inspected; do not claim a clean working tree.
- Identify the last verified completed task and the next task from the handoff.
- Inspect only files required for that task. Do not re-scan the entire repository without a concrete reason.
- Treat code and runtime evidence as authoritative over stale documentation. Update documentation when a discrepancy is found.

The repository files are the durable project memory. Chat history is supplementary, not the only record.

## 3. Execution and task management

For large tasks:
- Break work into internal phases and order them by dependencies and risk.
- Execute independent routine steps without repeatedly asking the owner.
- Keep scope focused; do not add unrelated redesigns or features.
- Stop and explain only when a real blocker, missing credential, owner-only decision, or safety boundary prevents progress.
- Do not claim completion because code was written. A feature is complete only after relevant behavior and tests are verified.
- At each completed phase, update `HADAF_PROJECT_STATUS.md` and `HADAF_HANDOFF.md`.

## 4. Efficient use of tools and model limits

- Prefer targeted searches and batched reads of related files.
- Do not re-read unchanged files whose current facts are already captured here.
- Do not repeat successful checks without a reason.
- Run focused tests first; run full checks at meaningful milestones or before merge/release.
- Avoid lengthy progress narration and redundant reports.
- Never reduce necessary security review or validation merely to save usage.
- When limits are near, finish or safely checkpoint the current task, update the handoff, and avoid starting a large new task.

## 5. Engineering quality

- Understand the affected behavior and dependencies before editing.
- Preserve existing architecture unless a documented reason requires change.
- Prefer maintainable, minimal-diff changes; avoid duplicate logic and unnecessary dependencies.
- Fix root causes rather than masking errors.
- Preserve the established HADAF identity: blue/navy direction where approved, bilingual Arabic/English UX, responsive layouts, and consistent product presentation.
- Maintain compatibility with the current Next.js App Router, TypeScript, React, Prisma, and PostgreSQL stack unless an approved architectural change is necessary.
- Do not replace stable functionality with experimental code without a clear need and explicit risk assessment.

## 6. Security and privacy

Security and private customer/product data take priority over speed.

Never:
- Commit passwords, API keys, tokens, database URLs, private customer data, or production secrets.
- Place actual product-delivery files, permanent private access URLs, or customer records in public source control.
- Expose secrets in frontend bundles, logs, screenshots, issues, PR descriptions, or documentation.
- Trust browser-supplied prices, payment status, user IDs, workspace IDs, or authorization claims without server-side verification.
- Treat a browser redirect or client callback as proof of payment.
- Use an unverified payment webhook to fulfill an order.

Always:
- Keep delivery assets in private storage and authorize downloads against paid order state.
- Verify provider webhook signatures, amounts, currencies, event IDs, idempotency, and replay behavior before enabling an integration.
- Enforce authentication and authorization on the server, including workspace membership isolation.
- Validate inputs and apply appropriate rate limits, CSRF/origin protections, secure cookies, and security headers.
- Treat previously exposed product material as disclosed; do not assume deleting a file from the current tree removes it from Git history, forks, or caches.
- Record security risks and required owner actions without copying sensitive values into the repository.

## 7. Owner approval boundaries

The agent may independently inspect, edit code, add documentation, create isolated branches/commits/PRs, and run appropriate tests.

Do not perform any of the following without the owner's explicit approval:
- Merge a pull request or push changes directly into the protected/default production branch.
- Deploy or publish to production, trigger a production release, or alter production configuration.
- Delete important files/data, drop or reset databases, rewrite Git history, or perform destructive migrations.
- Execute real financial transactions, confirm real payments, change wallet/payment settings, or make other operational/financial changes.
- Change sensitive account permissions, credentials, or access controls.

Use a separate branch for work. A PR is a review boundary, not permission to merge or deploy.

## 8. Testing and evidence

After each implementation phase:
1. Run tests directly relevant to changed behavior.
2. Run typecheck/lint/build at appropriate milestones.
3. Review CI results and logs where available.
4. Use staging or local runtime/browser validation for user-facing and transactional flows.
5. Record exactly what passed, failed, was skipped, or could not be run, and why.

Never state that a test passed unless it actually ran and passed. Source inspection is not runtime validation. A liveness endpoint alone does not prove database, payment, or download health.

## 9. Documentation and handoff maintenance

After every completed phase, update:
- `HADAF_PROJECT_STATUS.md`: durable, evidence-based project state.
- `HADAF_HANDOFF.md`: concise next-session continuation instructions.

Do not store secrets or customer-sensitive information in either file. Include commit/PR references and test evidence where useful. Keep the handoff short enough to paste into a fresh Claude conversation.

## 10. Release readiness

Do not describe HADAF as production-ready until critical items in `docs/LAUNCH_CHECKLIST.md` are verified, including:
- Provider eligibility and a provider-specific verified payment integration, or a deliberately approved and tested manual payment operation.
- Secure admin/customer authentication and authorization.
- Private product storage and end-to-end paid-order delivery.
- Database migration, backup, and restore validation.
- Email delivery and recovery flows where enabled.
- Security, integration, smoke, and load tests.
- Legal, privacy, refund, support, and seller disclosures.
- Monitoring and recovery procedures.

The generic HADAF webhook contract is not itself a payment-provider integration.

## 11. Required end-of-phase report

Report briefly:
1. Work actually completed.
2. Files changed.
3. Tests and their real outcomes.
4. Remaining blockers/risks.
5. The next concrete task.
6. Whether status and handoff files were updated.

## 12. Current installation baseline

The initial installation of this protocol must not change storefront/business functionality. It may add or update project operating documentation and the Claude instruction pointer only. No merge, deployment, deletion, production operation, or code feature work is authorized as part of protocol installation.

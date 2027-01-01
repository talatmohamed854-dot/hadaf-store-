# HADAF — Legacy Delivery Asset Exposure Review

**Review date:** 2027-01-01  
**Repository:** `talatmohamed854-dot/hadaf-store-`  
**Default branch visibility:** Public  
**Scope:** Metadata and source-code review only. The legacy HTML body and its embedded document destination were not opened, copied, or reproduced.

## Findings

1. The repository is public. The path `private-files/freelancer-business-manager-access.html` is still present in the current `main` tree.
2. The same path is absent from the current `hadaf-staging-security` tree after PR #37 and is also absent from the working tree at the draft PR #3 branch tip. It remains present at the current `main` tip and at PR #19's hardening branch tip. These are branch-tip checks only; they do not sanitize any Git commit.
3. GitHub's path history identifies the original addition in commit `6ac227af8daa30db345eabc8c2358b1d4fbe23cb`, dated 2026-12-07. No content was read from that commit.
4. The current `main` seed still defines the historical paid workbook SKU `freelancer-business-manager` as active at USD 12.00 and assigns its `fileKey` to the legacy filename. The upsert update includes that value.
5. The current `main` download route continues to resolve non-`db:` file keys beneath `PRIVATE_FILES_DIR`. Therefore, deleting the current-tree file from `main` without first verifying/migrating the production product pointer could break downloads.
6. PR #3 is still a draft deletion proposal. Its branch removes the file from that branch's current tree, but its diff is a deletion only; it does not remove the file from Git history or update the legacy seed pointer. It is therefore not a complete or safe production cutover by itself.
7. PR #19 is still open against `main`. It contains private-delivery/SKU changes, but the production database's current `Product.fileKey`, production upload state, and live delivery behavior were not inspected. It must not be treated as a completed production cutover.
8. The staging database uses database-backed `StoredFile(kind="file")` records for workbook SKUs, and the web-app SKU is separate and inactive. This is evidence for staging only; it is not evidence about production.

## Risk assessment

- **Confirmed exposure:** A delivery/access HTML file is committed in the current tree of a public repository and is also present in repository history.
- **Possible operational dependency:** Main's seed and download fallback still refer to the legacy filename. The production database may or may not already use a database-backed file key; that value was not queried.
- **Persistence of copies:** Removing a path from the current tree does not remove old commits, existing clones, forks, or third-party caches.
- **External document access:** Any document destination embedded in the historical file must be treated as disclosed until the owner replaces or revokes the old destination. The destination itself was intentionally not inspected or copied.

## Remediation completed safely

- PR #37 removed the unreferenced legacy HTML from the current staging tree.
- The `/private-files/` ignore rule remains in place to reduce accidental future commits.
- Staging workbook records already point to database-backed private files.
- No production data, deployment, product pointer, order, payment setting, or Google document permission was changed.

## Required remediation sequence

1. **Replace/revoke the external destination:** The owner should replace the old workbook/access destination with the current owner-controlled artifact and disable or restrict the previously embedded destination. This must be done at the document provider; Git deletion cannot revoke it.
2. **Verify production delivery before changing production code:** Through an authorized production admin process, inspect the current product's delivery pointer and confirm the correct replacement file is uploaded to private DB-backed storage. Update the product pointer to `db:<StoredFile id>` only as part of an owner-approved cutover. Do not paste the actual document URL or credentials into chat or Git.
3. **Deploy the fail-closed code only after the pointer is valid:** Review PR #19 and ensure the production product is already on a valid DB-backed delivery key before enabling code that rejects legacy filesystem keys. Keep the old SKU/history treatment separate from the new paid web-app SKU.
4. **Remove the current-tree copy on main:** Only after the production pointer no longer depends on that file, merge a narrowly scoped deletion PR and verify a production deployment/checkout path under a separate explicit production approval.
5. **Plan history remediation separately:** Create a verified repository mirror/backup, freeze writes, enumerate all branches and tags that contain the path, remove the path from every relevant ref using a history-rewrite tool, and force-update the repository only after explicit owner approval. Coordinate collaborator reclones and explain that public forks and caches may retain historical copies.

## Actions intentionally not taken

- No Git history rewrite, force-push, branch/tag deletion, or repository visibility change.
- No deletion from `main`, because the current seed and download fallback still reference the legacy filename and production's current pointer is unknown.
- No production database or admin access, deployment, upload, order, payment, or document-permission change.
- No reading or disclosure of the legacy HTML body or its embedded external destination.

## Decision required before destructive remediation

A history rewrite and force-push are separate destructive repository operations and can disrupt existing clones, forks, automation, and collaborators. Obtain explicit approval for that exact operation after the replacement and repository backup are ready. The repository owner must also perform or authorize the external document-link revocation.


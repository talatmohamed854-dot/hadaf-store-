# HADAF — Off-host database backup

## Scope and safety

This workflow is deliberately limited to the **staging** Neon database and the **hadaf-staging-security** Git branch. It is manual-dispatch only. It does not read the production database, create production backups, change Render, or alter payment/order data.

The workflow runs on an ephemeral GitHub-hosted runner using PostgreSQL 18 client tools, matching the current staging Neon PostgreSQL major version. It creates a custom-format pg_dump, checks that pg_restore --list can read it, encrypts it with age, uploads it to a private Cloudflare R2 bucket, then downloads the remote object and compares SHA-256 hashes. The monthly recovery point is an additional copy of the first UTC day's backup.

StoredFile records and their database binary data are included in the PostgreSQL dump. This workflow does not archive arbitrary files on a Render filesystem; it is intended for the current database-backed staging delivery assets.

## Cloudflare R2 setup

1. Create a **private** Standard R2 bucket dedicated to HADAF backups, for example **hadaf-backups**. Do not enable public access or a public custom domain.
2. In R2, create an API token with **Object Read & Write** access restricted to this bucket only. The workflow needs read access because it downloads the uploaded object for checksum verification.
3. Keep the key pair private. Add these GitHub **Actions secrets** to the repository:
   - **HADAF_STAGING_DATABASE_URL** — direct PostgreSQL connection URL for the staging branch, not a production URL.
   - **HADAF_R2_ACCESS_KEY_ID**
   - **HADAF_R2_SECRET_ACCESS_KEY**
4. Add these GitHub **Actions variables**:
   - **HADAF_R2_ACCOUNT_ID** — Cloudflare account ID.
   - **HADAF_R2_BUCKET** — exact private bucket name.
   - **HADAF_BACKUP_AGE_RECIPIENT** — public age1 recipient only.
5. Generate an age identity on a trusted device kept separate from GitHub:
   - Run: age-keygen -o hadaf-backup-identity.txt
   - Obtain its public recipient with: age-keygen -y hadaf-backup-identity.txt
   - Put only the public recipient in HADAF_BACKUP_AGE_RECIPIENT.
   - Keep hadaf-backup-identity.txt offline in a protected location. Never commit it or add it to GitHub Actions. A restore requires this private identity.
6. Run the workflow from the **hadaf-staging-security** branch using **Actions → Staging off-host encrypted database backup → Run workflow** and set **confirm_staging_only** to true. The job intentionally skips if launched from any other branch or without this confirmation.

The S3 endpoint used by the workflow is https://<ACCOUNT_ID>.r2.cloudflarestorage.com, with region auto and path-style addressing.

## Recommended retention policy

Configure these lifecycle rules under the bucket's **Settings → Object Lifecycle Rules**:

| Object prefix | Expiration | Purpose |
|---|---:|---|
| staging/daily/ | 35 days | Daily recovery points with a short safety buffer |
| staging/monthly/ | 400 days | Monthly recovery points for approximately 13 months |

Keep the default rule that aborts incomplete multipart uploads after 7 days. Do not use Infrequent Access for this small backup set unless retrieval costs and minimum storage duration have been reviewed.

The workflow creates one daily backup per manual run. It creates a second monthly copy only when the run occurs on the first UTC day of the month. A daily schedule is not enabled by this staging-only PR: GitHub scheduled workflows run only from the repository's default branch. Enabling a schedule requires a separately reviewed change to the default branch and an owner-approved decision about whether it should back up staging, production, or both.

## Restore procedure — never overwrite a live database

1. Download both the .dump.age object and its .sha256 sidecar from R2.
2. Verify the downloaded encrypted file with: sha256sum -c <backup-file>.age.sha256
3. Decrypt on the trusted device holding the offline identity: age --decrypt --identity hadaf-backup-identity.txt --output hadaf-restore.dump <backup-file>.age
4. Inspect the archive: pg_restore --list hadaf-restore.dump
5. Restore only into a new, empty Neon branch/database created for the drill. Do not point pg_restore at the live production database or overwrite the staging source.
6. Verify core tables, product references, and StoredFile bytes. Record the restored database, test results, and any discrepancy.

A successful upload and checksum verification proves that the object was transferred intact; it does not prove decryptability or a successful database restore. A separate restore drill using the offline identity is still required.

## Cost and provider notes

Cloudflare R2 Standard currently includes 10 GB-month of storage, 1 million Class A operations, 10 million Class B operations, and free egress each month. For new pay-as-you-go subscriptions on or after 2027-01-01, Standard storage above the included allowance is USD 0.0185 per GB-month; operations beyond included allowances are billed separately. Monitor actual stored size and account-level usage.

Official references:
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- R2 S3 API compatibility: https://developers.cloudflare.com/r2/api/s3/api/
- R2 lifecycle rules: https://developers.cloudflare.com/r2/buckets/object-lifecycles/
- GitHub scheduled workflow behavior: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

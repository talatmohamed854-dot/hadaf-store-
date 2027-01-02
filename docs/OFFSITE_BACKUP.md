# HADAF — Google Drive off-host database backup

## Scope and safety

This backup target is the owner's existing Google Drive account. The workflow is restricted to the **hadaf-staging-security** branch and requires a manual dispatch plus an explicit staging-only confirmation. It never selects or reads the production database, changes Render, or alters payment/order data.

The job runs PostgreSQL 18 client tools, matching the current staging Neon PostgreSQL major version. Before connecting, the script fails closed unless the database name and Neon endpoint exactly match the approved staging target: hadaf_staging at ep-lingering-poetry-bonhqy9x.c-11.us-east-2.aws.neon.tech. If that endpoint is replaced, update and review the guard before running backups. It creates a custom-format PostgreSQL dump, validates the archive with pg_restore, encrypts it with age before leaving the ephemeral runner, uploads the encrypted file to a private folder named **HADAF Backups** in Google Drive, and verifies the remote file size and MD5 checksum using Drive metadata. The upload session URL is checked against Google's Drive upload host before the OAuth bearer token is sent.

The app requests only the non-sensitive **drive.file** OAuth scope. That scope is limited to files created by this app; it does not grant general access to the account's other Drive documents. The folder and backup objects are created by the same app and remain private unless the owner changes sharing settings.

## Free-tier assumptions and limits

- A personal Google Account includes up to 15 GB of total storage shared across Drive, Gmail and Google Photos. Existing use by those services reduces the space available for backups.
- Google Workspace APIs' Standard Tier is available at no cost with published quotas. Do not enroll the Cloud project in the Scaled Tier for this backup.
- This workflow makes only a small number of Drive REST API requests per run. It does not call the Google Drive MCP server.
- This design does not add a Google One subscription, paid storage, paid API tier, or billing account requirement intentionally. If Google prompts for a payment method or paid enrollment, stop and do not proceed.

Official references:
- Google Account storage: https://support.google.com/drive/answer/9312312
- Drive API usage quotas and Standard Tier: https://developers.google.com/workspace/drive/api/guides/quotas
- OAuth 2.0 for server-side applications: https://developers.google.com/identity/protocols/oauth2/web-server
- Drive API scopes: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Resumable uploads: https://developers.google.com/workspace/drive/api/guides/manage-uploads

## One-time owner setup

The GitHub repository is public. **Never put OAuth credentials, refresh tokens, age private keys, or database URLs into the repository or a chat message.** Add OAuth values only through GitHub Actions Secrets.

1. In Google Cloud Console, create a project for the backup integration (or use an existing project controlled by the owner).
2. Enable **Google Drive API** for that project. Keep the project on Google's **Standard Tier**; do not opt into Scaled Tier billing.
3. Configure the OAuth consent screen:
   - User type: External (for a personal Google account).
   - App name: HADAF Backup.
   - Add the scope https://www.googleapis.com/auth/drive.file only.
   - Add the account that owns the Drive as a test user while setting up.
   - For a persistent unattended refresh token, the app must not remain in the OAuth **Testing** publishing status: Google says refresh tokens for External apps in Testing expire after 7 days. Publish the app to Production after setup. drive.file is non-sensitive and uses basic app verification, but Google may display an unverified-app warning until any required verification is completed. Review the publisher and requested scope before granting consent.
4. Create an OAuth Client ID for a **Desktop app** (used only for the one-time local authorization-code flow). Desktop clients are public clients and must use PKCE. Google's desktop-flow documentation describes `client_secret` as optional, but this project's actual token endpoint returned `invalid_request: client_secret is missing`; the helper therefore collects the generated secret through a hidden local prompt and never prints or saves it.
5. On a trusted device with Python 3 installed, download or check out this branch and run the local helper:
   - Run: python3 scripts/google_drive_oauth_setup.py
   - Enter the OAuth Client ID, then the Client Secret when prompted. Secret input is hidden. If the original secret was not saved, the project owner can open Google Auth Platform > Clients, select the existing client, and use **Add Secret** to create another enabled secret; keep the old one enabled until the replacement is tested.
   - Open the authorization URL printed by the helper in the same device's browser, then authorize HADAF Backup.
   - The helper listens only on 127.0.0.1, uses PKCE S256, and prints the refresh token once in the terminal. Copy it directly into the GitHub Actions Secret named HADAF_GOOGLE_REFRESH_TOKEN. Do not send it to ChatGPT or write it into a file in the repository.
   - The helper requests only drive.file and access_type=offline, disables inherited-scope expansion, and rejects a token response unless the granted scope is exactly drive.file. Keep the refresh token private.
6. Generate an age identity on a trusted device kept separately from GitHub:
   - Run: age-keygen -o hadaf-backup-identity.txt.
   - Obtain its public recipient using: age-keygen -y hadaf-backup-identity.txt.
   - Add only the public recipient to GitHub Actions Variables as HADAF_BACKUP_AGE_RECIPIENT.
   - Keep hadaf-backup-identity.txt offline in a protected location. Never add the private identity to GitHub, Drive, source control or chat.
7. Add these **GitHub Actions Secrets** to the repository:
   - HADAF_STAGING_DATABASE_URL — direct PostgreSQL connection URL for the staging Neon branch only.
   - HADAF_GOOGLE_CLIENT_ID
   - HADAF_GOOGLE_CLIENT_SECRET — the OAuth client secret, stored only as a GitHub Actions Secret.
   - HADAF_GOOGLE_REFRESH_TOKEN
8. Add this **GitHub Actions Variable**:
   - HADAF_BACKUP_AGE_RECIPIENT — public age1... recipient only.
9. Do not run the workflow yet. First verify the OAuth consent screen is Production, the client is for the owner's account, and the target account has sufficient free Drive storage.

Do not send any of the above secrets to ChatGPT or put them in a GitHub issue, pull request, commit, or workflow log. The workflow reads `HADAF_GOOGLE_CLIENT_SECRET` only from GitHub Actions Secrets and includes it in refresh requests when configured.

## Workflow operation

The manual workflow is .github/workflows/offsite-backup.yml. It runs only when dispatched from hadaf-staging-security and the operator confirms confirm_staging_only=true. It creates:
- A daily object named HADAF-Staging-Daily-YYYY-MM-DD-HHMMSS.dump.age.
- On the first UTC day of a month, one monthly object named HADAF-Staging-Monthly-YYYY-MM.dump.age. Re-running in the same month does not create a duplicate monthly point.

The script creates the HADAF Backups folder automatically. It accepts upload sessions only from https://www.googleapis.com (the local HTTP mock is allowed only when the API base is explicitly loopback for tests). It uses a resumable Drive upload, then reads the uploaded object's metadata and compares its size and MD5 checksum to the local encrypted artifact.

## Retention

The script prunes only files with the two exact HADAF backup prefixes inside its own backup folder:
- Daily files older than 35 days.
- Monthly files older than 400 days.

It does not delete unrelated Drive content. Retention cleanup runs only after a successful new backup and remote verification.

## Restore procedure — never overwrite a live database

1. Download the .dump.age file from the private HADAF Backups folder.
2. Decrypt on the trusted device holding the offline identity: age --decrypt --identity hadaf-backup-identity.txt --output hadaf-restore.dump <backup-file>.dump.age.
3. Inspect the archive: pg_restore --list hadaf-restore.dump.
4. Restore only into a newly created, empty Neon branch/database created for the drill. Do not point pg_restore at the live production database or overwrite the staging source.
5. Verify core tables, product references, and StoredFile bytes.
6. Record the restored database, test results, and any discrepancy.

A successful upload and metadata checksum check proves that the remote object matches the uploaded encrypted bytes. It does not prove decryptability or a successful PostgreSQL restore. A separate restore drill using the offline identity is mandatory before declaring off-host backup readiness.

## Scheduling boundary

This workflow is intentionally **manual-dispatch only**. GitHub scheduled workflows run from the repository's default branch. Adding an automatic daily schedule would therefore require a separately reviewed change to the default branch, and explicit owner approval of the exact database target. Do not add a schedule to the production default branch as part of this staging-only task.

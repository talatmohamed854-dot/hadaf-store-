import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASELINE_MIGRATION = "20261213000000_legacy_baseline";
const WORKSPACE_MIGRATION = "20261213000100_workspace_integration";

function run(args) {
  execFileSync("npx", ["prisma", ...args], { stdio: "inherit", env: process.env });
}

try {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      to_regclass('"User"') IS NOT NULL AS has_user_table,
      to_regclass('"public"."_prisma_migrations"') IS NOT NULL AS has_migrations_table,
      (
        SELECT COUNT(*)::int
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ) AS table_count
  `);
  const hasExistingStore = Boolean(rows[0]?.has_user_table);
  const hasMigrationsTable = Boolean(rows[0]?.has_migrations_table);
  const tableCount = Number(rows[0]?.table_count ?? 0);

  let baselineAlreadyApplied = false;
  if (hasMigrationsTable) {
    const baselineRows = await prisma.$queryRawUnsafe(`
      SELECT EXISTS (
        SELECT 1
        FROM "_prisma_migrations"
        WHERE migration_name = '${BASELINE_MIGRATION}'
          AND finished_at IS NOT NULL
          AND rolled_back_at IS NULL
      ) AS is_applied
    `);
    baselineAlreadyApplied = Boolean(baselineRows[0]?.is_applied);
  }

  if (hasExistingStore) {
    // The legacy store schema predates Prisma Migrate. Baseline it once only;
    // repeated service starts must not try to resolve an already-applied row.
    if (!baselineAlreadyApplied) {
      run(["migrate", "resolve", "--applied", BASELINE_MIGRATION]);
    }
  } else if (tableCount === 0) {
    // First boot on a truly empty database. Never db-push over an unknown schema.
    run(["db", "push"]);
    run(["migrate", "resolve", "--applied", BASELINE_MIGRATION]);
    run(["migrate", "resolve", "--applied", WORKSPACE_MIGRATION]);
  } else {
    throw new Error(
      "Database contains tables but the expected User table is missing; refusing automatic schema changes."
    );
  }
} finally {
  await prisma.$disconnect();
}

run(["migrate", "deploy"]);

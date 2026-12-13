import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function run(args) {
  execFileSync("npx", ["prisma", ...args], { stdio: "inherit", env: process.env });
}

try {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      to_regclass('"User"') IS NOT NULL AS has_user_table,
      (
        SELECT COUNT(*)::int
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ) AS table_count
  `);
  const hasExistingStore = Boolean(rows[0]?.has_user_table);
  const tableCount = Number(rows[0]?.table_count ?? 0);

  if (hasExistingStore) {
    // The store schema predates Prisma Migrate. Baseline it without changing
    // existing tables, then apply only the additive workspace migration.
    run(["migrate", "resolve", "--applied", "20261213000000_legacy_baseline"]);
  } else if (tableCount === 0) {
    // First boot on a truly empty database. Never db-push over an unknown schema.
    run(["db", "push"]);
    run(["migrate", "resolve", "--applied", "20261213000000_legacy_baseline"]);
    run(["migrate", "resolve", "--applied", "20261213000100_workspace_integration"]);
  } else {
    throw new Error(
      "Database contains tables but the expected User table is missing; refusing automatic schema changes."
    );
  }
} finally {
  await prisma.$disconnect();
}

run(["migrate", "deploy"]);

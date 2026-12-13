import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function run(args) {
  execFileSync("npx", ["prisma", ...args], { stdio: "inherit", env: process.env });
}

try {
  const rows = await prisma.$queryRawUnsafe(
    'SELECT to_regclass(\'"User"\') IS NOT NULL AS has_user_table'
  );
  const hasExistingStore = Boolean(rows[0]?.has_user_table);

  if (hasExistingStore) {
    // The store schema predates Prisma Migrate. Baseline it without changing
    // existing tables, then apply only the additive workspace migration.
    run(["migrate", "resolve", "--applied", "20261213000000_legacy_baseline"]);
  } else {
    // First boot on an empty database: initialize the complete current schema,
    // then record both migrations so later deploys are migration-driven.
    run(["db", "push", "--accept-data-loss"]);
    run(["migrate", "resolve", "--applied", "20261213000000_legacy_baseline"]);
    run(["migrate", "resolve", "--applied", "20261213000100_workspace_integration"]);
  }
} finally {
  await prisma.$disconnect();
}

run(["migrate", "deploy"]);

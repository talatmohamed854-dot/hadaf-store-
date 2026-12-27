import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASELINE_MIGRATION = "20261213000000_legacy_baseline";
const WORKSPACE_MIGRATION = "20261213000100_workspace_integration";

function run(args) {
  try {
    const output = execFileSync("npx", ["prisma", ...args], {
      encoding: "utf8",
      env: process.env,
    });
    if (output) process.stdout.write(output);
  } catch (error) {
    if (error?.stdout) process.stdout.write(error.stdout.toString());
    if (error?.stderr) process.stderr.write(error.stderr.toString());
    throw error;
  }
}

function resolveAppliedOnce(migrationName) {
  try {
    run(["migrate", "resolve", "--applied", migrationName]);
  } catch (error) {
    const output = [
      error?.message,
      error?.stderr?.toString?.(),
      error?.stdout?.toString?.(),
    ].filter(Boolean).join("\n");
    if (!output.includes("P3008") && !/already recorded as applied/i.test(output)) {
      throw error;
    }
    console.log(`Migration ${migrationName} is already applied; skipping baseline registration.`);
  }
}

console.log("HADAF: checking database schema before migrations.");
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
  console.log(`HADAF: schema probe complete (existingStore=${hasExistingStore}, tableCount=${tableCount}).`);

  if (hasExistingStore) {
    resolveAppliedOnce(BASELINE_MIGRATION);
  } else if (tableCount === 0) {
    run(["db", "push"]);
    resolveAppliedOnce(BASELINE_MIGRATION);
    resolveAppliedOnce(WORKSPACE_MIGRATION);
  } else {
    throw new Error(
      "Database contains tables but the expected User table is missing; refusing automatic schema changes."
    );
  }
} finally {
  await prisma.$disconnect();
  console.log("HADAF: database probe disconnected.");
}

console.log("HADAF: applying pending Prisma migrations.");
run(["migrate", "deploy"]);
console.log("HADAF: migration deployment completed.");

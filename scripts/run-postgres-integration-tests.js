#!/usr/bin/env node
"use strict";

const { spawnSync } = require("node:child_process");

const EXPECTED_DATABASE = "treinador_ruan_test";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  process.stderr.write(
    "DATABASE_URL must point to the isolated PostgreSQL integration database.\n",
  );
  process.exit(1);
}

let database;
try {
  database = new URL(databaseUrl);
} catch {
  process.stderr.write("DATABASE_URL is not a valid URL.\n");
  process.exit(1);
}

const databaseName = database.pathname.replace(/^\//, "");
if (
  !["localhost", "127.0.0.1"].includes(database.hostname) ||
  database.port !== "5432" ||
  databaseName !== EXPECTED_DATABASE
) {
  process.stderr.write(
    "Refusing integration tests outside localhost:5432/treinador_ruan_test.\n",
  );
  process.exit(1);
}

process.env.RUN_DB_INTEGRATION_TESTS = "true";
process.env.REQUIRE_DB_INTEGRATION_TESTS = "true";

let jestBin;
try {
  jestBin = require.resolve("jest/bin/jest");
} catch {
  process.stderr.write("Jest executable could not be resolved. Run npm ci.\n");
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  [
    jestBin,
    "--runInBand",
    "--runTestsByPath",
    "src/modules/stripe-webhooks/application/stripe-webhook.postgres.integration.spec.ts",
    "src/shared/presentation/guards/distributed-rate-limit.postgres.integration.spec.ts",
    "src/modules/whatsapp-access/application/whatsapp-commercial-concurrency.postgres.integration.spec.ts",
    "src/modules/leads/application/lead-follow-up.postgres.integration.spec.ts",
    "src/modules/leads/application/lead-submission.postgres.integration.spec.ts",
  ],
  {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
  },
);

if (result.error) {
  process.stderr.write("Unable to start PostgreSQL integration tests.\n");
  process.exit(1);
}

process.exit(result.status ?? 1);

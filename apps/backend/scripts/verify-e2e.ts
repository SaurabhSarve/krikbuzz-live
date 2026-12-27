import EmbeddedPostgres from "embedded-postgres";
import { execSync, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(backendDir, "../..");
const dataDir = path.resolve(repoRoot, ".pgdata-verify");
const PG_PORT = 5441;
const API_PORT = 4201;
const DB_URL = `postgresql://krikbuzz:krikbuzz_dev_password@127.0.0.1:${PG_PORT}/krikbuzz_live?schema=public`;

const baseEnv = {
  ...process.env,
  DATABASE_URL: DB_URL,
  REDIS_URL: "",
  GEMINI_API_KEY: "",
  NODE_ENV: "test",
  PORT: String(API_PORT),
  JWT_SECRET: "e2e-verification-secret-key-minimum-32-chars",
  SIMULATOR_ENABLED: "true",
  SIMULATOR_INTERVAL_MS: "700",
  RUN_INTEGRATION_TESTS: "true",
};

async function run() {
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "krikbuzz",
    password: "krikbuzz_dev_password",
    port: PG_PORT,
    persistent: false,
  });

  console.log("1. Starting real embedded PostgreSQL 16...");
  const fs = await import("node:fs");
  fs.rmSync(dataDir, { recursive: true, force: true });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("krikbuzz_live");

  try {
    console.log("2. Pushing Prisma schema...");
    execSync("npx prisma db push --schema=prisma/schema.prisma --skip-generate --accept-data-loss", {
      cwd: backendDir,
      env: baseEnv,
      stdio: "inherit",
    });

    console.log("3. Seeding database (including 'demo' match)...");
    execSync("npx tsx prisma/seed.ts", {
      cwd: backendDir,
      env: baseEnv,
      stdio: "inherit",
    });

    console.log("4. Running full PostgreSQL + Supertest + WebSocket integration suite...");
    execSync("npx vitest run src/integration.test.ts", {
      cwd: backendDir,
      env: baseEnv,
      stdio: "inherit",
    });

    console.log("5. Launching live backend + always-live demo simulator for 50-client load test...");
    const serverProc = spawn("node", ["dist/server.js"], {
      cwd: backendDir,
      env: { ...baseEnv, NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "pipe"],
    });

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Server startup timed out")), 15000);
      serverProc.stdout.on("data", (chunk) => {
        const text = chunk.toString();
        if (text.includes("Krikbuzz Live server started")) {
          clearTimeout(timer);
          resolve();
        }
      });
      serverProc.stderr.on("data", (chunk) => process.stderr.write(chunk));
      serverProc.on("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Server exited early with code ${code}`));
      });
    });

    // Give simulator 1s to start ticking
    await new Promise((r) => setTimeout(r, 1000));

    try {
      console.log("6. Executing 50-client simultaneous WebSocket load & reconnect replay test...");
      execSync("npx tsx scripts/load-test.ts", {
        cwd: backendDir,
        env: {
          ...baseEnv,
          WS_URL: `ws://127.0.0.1:${API_PORT}/ws`,
          MATCH_ID: "demo",
          CLIENT_COUNT: "50",
          DURATION_MS: "9000",
          SINCE_SEQ: "0",
        },
        stdio: "inherit",
      });
    } finally {
      serverProc.kill("SIGTERM");
      await new Promise((r) => setTimeout(r, 500));
    }

    console.log("\nALL E2E + POSTGRESQL + 50-CLIENT LOAD CHECKS PASSED!");
  } finally {
    await Promise.race([
      pg.stop().catch(() => {}),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error("E2E verification failed:", err);
  process.exit(1);
});

import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../../../.pgdata");
const PORT = Number.parseInt(process.env.LOCAL_PG_PORT || "5433", 10);

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "krikbuzz",
    password: "krikbuzz_dev_password",
    port: PORT,
    persistent: true,
  });

  try {
    await pg.initialise();
  } catch {
    // Already initialised on disk
  }

  await pg.start();

  try {
    await pg.createDatabase("krikbuzz_live");
  } catch {
    // Already exists
  }

  console.log(
    `Embedded PostgreSQL running at postgresql://krikbuzz:krikbuzz_dev_password@127.0.0.1:${PORT}/krikbuzz_live?schema=public`
  );

  const shutdown = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("Failed to start embedded PostgreSQL:", err);
  process.exit(1);
});

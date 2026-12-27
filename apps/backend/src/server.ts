import http from "node:http";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { disconnectPrisma, prisma } from "./db/prisma.js";
import { closeEventBus, initializeEventBus } from "./services/eventBus.js";
import { closeRedisClient, initializeRedisClient } from "./services/redisClient.js";
import { wsHub } from "./services/wsHub.js";
import { demoSimulator } from "./services/simulatorService.js";
import { logger } from "./utils/logger.js";

async function bootstrap() {
  // Initialize event bus (Redis Pub/Sub when REDIS_URL is configured, else in-memory)
  await initializeEventBus();
  // Initialize shared Redis client for cross-instance rate limiting
  await initializeRedisClient();

  const app = createApp();
  const server = http.createServer(app);

  // Attach race-free WebSocket Hub at exact path /ws
  wsHub.attach(server);

  server.listen(env.PORT, env.HOST, () => {
    logger.info("Krikbuzz Live server started", {
      host: env.HOST,
      port: env.PORT,
      env: env.NODE_ENV,
      wsPath: "/ws",
    });
  });

  // Verify database readiness & start always-live demo simulator
  try {
    await prisma.$queryRaw`SELECT 1`;
    demoSimulator.start();
  } catch (err) {
    logger.warn("Database not ready yet; starting simulator retry loop", {
      error: err instanceof Error ? err.message : String(err),
    });
    demoSimulator.start();
  }

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}; shutting down gracefully...`);

    demoSimulator.stop();
    await wsHub.close();
    await closeEventBus();
    await closeRedisClient();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectPrisma();

    logger.info("Graceful shutdown complete");
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  logger.error("Fatal server startup error", {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});

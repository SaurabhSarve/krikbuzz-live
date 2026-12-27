import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

let client: Redis | null = null;
let lastErrorLoggedAt = 0;

function logRedisError(context: string, err: unknown): void {
  const now = Date.now();
  if (now - lastErrorLoggedAt < 15_000) return;
  lastErrorLoggedAt = now;
  logger.warn(context, {
    error: err instanceof Error ? err.message : String(err),
  });
}

export async function initializeRedisClient(): Promise<Redis | null> {
  if (!env.REDIS_URL) {
    client = null;
    return null;
  }

  try {
    const next = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 5000,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 10_000),
    });

    next.on("error", (err) => {
      logRedisError("Shared Redis client error (using safe fallback)", err);
    });

    await next.connect();
    await next.ping();
    client = next;
    logger.info("Connected shared Redis client");
    return client;
  } catch (err) {
    logRedisError("Shared Redis unavailable at startup; using in-memory fallbacks", err);
    client = null;
    return null;
  }
}

export function getRedisClient(): Redis | null {
  if (!client || client.status !== "ready") return null;
  return client;
}

export function getRedisStatus(): "connected" | "degraded" | "disabled" {
  if (!env.REDIS_URL) return "disabled";
  if (client && client.status === "ready") return "connected";
  return "degraded";
}

export async function closeRedisClient(): Promise<void> {
  if (!client) return;
  const toClose = client;
  client = null;
  await Promise.allSettled([toClose.quit()]);
}

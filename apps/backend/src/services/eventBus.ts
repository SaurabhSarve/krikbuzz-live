import { EventEmitter } from "node:events";
import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export interface MatchEventEnvelope {
  matchId: string;
  payload: Record<string, unknown>;
}

export interface EventBus {
  publish(matchId: string, payload: Record<string, unknown>): Promise<void>;
  subscribe(handler: (event: MatchEventEnvelope) => void): () => void;
  close(): Promise<void>;
  readonly mode: "memory" | "redis";
}

const CHANNEL = "krikbuzz:match-events";

class InMemoryEventBus implements EventBus {
  public readonly mode = "memory" as const;
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  async publish(matchId: string, payload: Record<string, unknown>): Promise<void> {
    this.emitter.emit("event", { matchId, payload } satisfies MatchEventEnvelope);
  }

  subscribe(handler: (event: MatchEventEnvelope) => void): () => void {
    this.emitter.on("event", handler);
    return () => this.emitter.off("event", handler);
  }

  async close(): Promise<void> {
    this.emitter.removeAllListeners();
  }
}

class RedisEventBus implements EventBus {
  public readonly mode = "redis" as const;
  private pub: Redis;
  private sub: Redis;
  private emitter = new EventEmitter();

  constructor(redisUrl: string) {
    this.pub = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      connectTimeout: 5000,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 10_000),
    });
    this.sub = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      connectTimeout: 5000,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 10_000),
    });
    this.emitter.setMaxListeners(100);

    this.pub.on("error", (err) => {
      logger.warn("Redis Pub client error", {
        error: err instanceof Error ? err.message : String(err),
      });
    });
    this.sub.on("error", (err) => {
      logger.warn("Redis Sub client error", {
        error: err instanceof Error ? err.message : String(err),
      });
    });

    this.sub.on("message", (channel, message) => {
      if (channel !== CHANNEL) return;
      try {
        const parsed = JSON.parse(message) as MatchEventEnvelope;
        if (parsed && parsed.matchId && parsed.payload) {
          this.emitter.emit("event", parsed);
        }
      } catch (err) {
        logger.warn("Failed to parse Redis event message", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    });
  }

  async connect(): Promise<void> {
    await this.pub.connect();
    await this.sub.connect();
    await this.sub.subscribe(CHANNEL);
    logger.info("Connected Redis Pub/Sub event bus");
  }

  async publish(matchId: string, payload: Record<string, unknown>): Promise<void> {
    const envelope: MatchEventEnvelope = { matchId, payload };
    await this.pub.publish(CHANNEL, JSON.stringify(envelope));
  }

  subscribe(handler: (event: MatchEventEnvelope) => void): () => void {
    this.emitter.on("event", handler);
    return () => this.emitter.off("event", handler);
  }

  async close(): Promise<void> {
    this.emitter.removeAllListeners();
    await Promise.allSettled([this.pub.quit(), this.sub.quit()]);
  }
}

let activeBus: EventBus = new InMemoryEventBus();

export async function initializeEventBus(): Promise<EventBus> {
  if (!env.REDIS_URL) {
    activeBus = new InMemoryEventBus();
    return activeBus;
  }

  try {
    const redisBus = new RedisEventBus(env.REDIS_URL);
    await redisBus.connect();
    activeBus = redisBus;
    return activeBus;
  } catch (err) {
    logger.warn("Redis unavailable, falling back to in-memory event bus", {
      error: err instanceof Error ? err.message : String(err),
    });
    activeBus = new InMemoryEventBus();
    return activeBus;
  }
}

export function getEventBus(): EventBus {
  return activeBus;
}

export async function closeEventBus(): Promise<void> {
  await activeBus.close();
}

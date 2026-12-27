import { randomUUID } from "node:crypto";
import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { getRedisClient } from "./redisClient.js";
import { logger } from "../utils/logger.js";

// Atomic fixed-window counter: increments key and guarantees TTL is set on creation
const FIXED_WINDOW_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local pttl = redis.call("PTTL", KEYS[1])
if pttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
  pttl = tonumber(ARGV[1])
end
return {current, pttl}
`;

// Atomic sliding-window limiter using a sorted set (ZSET)
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])
local maxCount = tonumber(ARGV[3])
local member = ARGV[4]
local cutoff = now - windowMs

redis.call("ZREMRANGEBYSCORE", key, "-inf", cutoff)
local count = redis.call("ZCARD", key)

if count >= maxCount then
  local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
  local retryAfterMs = 250
  if oldest[2] then
    retryAfterMs = math.max(250, math.floor(tonumber(oldest[2]) + windowMs - now))
  end
  redis.call("PEXPIRE", key, windowMs)
  return {0, retryAfterMs}
end

redis.call("ZADD", key, now, member)
redis.call("PEXPIRE", key, windowMs)
return {1, 0}
`;

interface MemoryCounter {
  hits: number;
  resetTime: number;
}

const MAX_MEMORY_KEYS = 20_000;

/**
 * express-rate-limit Store backed by shared Redis when available,
 * transparently falling back to bounded process-local memory if Redis drops.
 * Never disables rate limiting on Redis outage.
 */
export class HybridRateLimitStore implements Store {
  public localKeys = false;
  public readonly prefix: string;
  private windowMs = 60_000;
  private memory = new Map<string, MemoryCounter>();
  private lastWarnAt = 0;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  public init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  public async increment(key: string): Promise<ClientRateLimitInfo> {
    const redis = getRedisClient();
    const namespaced = `${this.prefix}${key}`;

    if (redis) {
      try {
        const result = (await redis.eval(
          FIXED_WINDOW_LUA,
          1,
          namespaced,
          String(this.windowMs)
        )) as [number | string, number | string];
        const totalHits = Number(result[0]);
        const pttl = Math.max(0, Number(result[1]));
        return {
          totalHits,
          resetTime: new Date(Date.now() + pttl),
        };
      } catch (err) {
        this.warnFallback("Redis rate-limit increment failed; using in-memory fallback", err);
      }
    }

    return this.incrementMemory(key);
  }

  public async decrement(key: string): Promise<void> {
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.decr(`${this.prefix}${key}`);
        return;
      } catch {
        // Fall through to memory decrement
      }
    }
    const existing = this.memory.get(key);
    if (existing && existing.hits > 0) {
      existing.hits -= 1;
    }
  }

  public async resetKey(key: string): Promise<void> {
    this.memory.delete(key);
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.del(`${this.prefix}${key}`);
      } catch {
        // ignore
      }
    }
  }

  public resetAll(): void {
    this.memory.clear();
  }

  private incrementMemory(key: string): ClientRateLimitInfo {
    const now = Date.now();
    this.pruneIfNeeded(now);

    const existing = this.memory.get(key);
    if (!existing || existing.resetTime <= now) {
      const entry: MemoryCounter = { hits: 1, resetTime: now + this.windowMs };
      this.memory.set(key, entry);
      return { totalHits: 1, resetTime: new Date(entry.resetTime) };
    }

    existing.hits += 1;
    return { totalHits: existing.hits, resetTime: new Date(existing.resetTime) };
  }

  private pruneIfNeeded(now: number): void {
    if (this.memory.size < MAX_MEMORY_KEYS) return;
    for (const [k, v] of this.memory.entries()) {
      if (v.resetTime <= now) this.memory.delete(k);
    }
  }

  private warnFallback(msg: string, err: unknown): void {
    const now = Date.now();
    if (now - this.lastWarnAt < 15_000) return;
    this.lastWarnAt = now;
    logger.warn(msg, { error: err instanceof Error ? err.message : String(err) });
  }
}

export interface SlidingWindowResult {
  allowed: boolean;
  retryAfterMs: number;
  backend: "redis" | "memory";
}

/**
 * Shared sliding-window limiter (e.g., 5 chat messages per 10 seconds per user).
 * Uses atomic Redis ZSET Lua script when Redis is ready; falls back to bounded
 * in-memory timestamps when Redis is unavailable.
 */
export class HybridSlidingWindowLimiter {
  private memory = new Map<string, number[]>();
  private lastWarnAt = 0;

  constructor(
    private readonly prefix: string,
    private readonly windowMs: number,
    private readonly maxCount: number
  ) {}

  public async check(id: string, now: number = Date.now()): Promise<SlidingWindowResult> {
    const redis = getRedisClient();
    if (redis) {
      try {
        const key = `${this.prefix}${id}`;
        const member = `${now}-${randomUUID().slice(0, 8)}`;
        const result = (await redis.eval(
          SLIDING_WINDOW_LUA,
          1,
          key,
          String(now),
          String(this.windowMs),
          String(this.maxCount),
          member
        )) as [number | string, number | string];
        return {
          allowed: Number(result[0]) === 1,
          retryAfterMs: Number(result[1]) || 0,
          backend: "redis",
        };
      } catch (err) {
        const ts = Date.now();
        if (ts - this.lastWarnAt >= 15_000) {
          this.lastWarnAt = ts;
          logger.warn("Redis chat rate limit failed; using in-memory fallback", {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }

    const mem = this.checkMemory(id, now);
    return { ...mem, backend: "memory" };
  }

  public checkMemory(id: string, now: number = Date.now()): {
    allowed: boolean;
    retryAfterMs: number;
  } {
    const cutoff = now - this.windowMs;
    if (this.memory.size > MAX_MEMORY_KEYS) {
      for (const [k, list] of this.memory.entries()) {
        const filtered = list.filter((t) => t > cutoff);
        if (filtered.length === 0) this.memory.delete(k);
        else this.memory.set(k, filtered);
      }
    }

    const history = (this.memory.get(id) ?? []).filter((t) => t > cutoff);
    if (history.length >= this.maxCount) {
      const oldest = history[0];
      const retryAfterMs = Math.max(250, oldest + this.windowMs - now);
      this.memory.set(id, history);
      return { allowed: false, retryAfterMs };
    }

    history.push(now);
    this.memory.set(id, history);
    return { allowed: true, retryAfterMs: 0 };
  }

  public reset(): void {
    this.memory.clear();
  }
}

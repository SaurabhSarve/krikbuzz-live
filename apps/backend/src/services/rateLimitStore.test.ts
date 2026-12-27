import { describe, expect, it, vi, beforeEach } from "vitest";
import { HybridRateLimitStore, HybridSlidingWindowLimiter } from "./rateLimitStore.js";

const mockEval = vi.fn();
const mockDecr = vi.fn();
const mockDel = vi.fn();
let mockRedisAvailable = false;

vi.mock("./redisClient.js", () => ({
  getRedisClient: () =>
    mockRedisAvailable
      ? { eval: mockEval, decr: mockDecr, del: mockDel }
      : null,
}));

describe("HybridRateLimitStore", () => {
  beforeEach(() => {
    mockRedisAvailable = false;
    mockEval.mockReset();
    mockDecr.mockReset();
    mockDel.mockReset();
  });

  it("enforces fixed window counters in memory when Redis is unavailable", async () => {
    const store = new HybridRateLimitStore("test:rl:");
    store.init({ windowMs: 1000 } as never);

    const a = await store.increment("1.2.3.4");
    const b = await store.increment("1.2.3.4");
    const c = await store.increment("5.6.7.8");

    expect(a.totalHits).toBe(1);
    expect(b.totalHits).toBe(2);
    expect(c.totalHits).toBe(1);

    await store.resetKey("1.2.3.4");
    const afterReset = await store.increment("1.2.3.4");
    expect(afterReset.totalHits).toBe(1);
  });

  it("uses Redis Lua script when Redis is ready", async () => {
    mockRedisAvailable = true;
    mockEval.mockResolvedValueOnce([3, 45_000]);

    const store = new HybridRateLimitStore("test:rl:");
    store.init({ windowMs: 60_000 } as never);

    const res = await store.increment("client-ip");
    expect(res.totalHits).toBe(3);
    expect(mockEval).toHaveBeenCalledTimes(1);
  });

  it("falls back safely to memory if Redis eval throws", async () => {
    mockRedisAvailable = true;
    mockEval.mockRejectedValueOnce(new Error("Connection lost"));

    const store = new HybridRateLimitStore("test:rl:");
    store.init({ windowMs: 60_000 } as never);

    const res = await store.increment("fallback-ip");
    expect(res.totalHits).toBe(1);
  });
});

describe("HybridSlidingWindowLimiter", () => {
  beforeEach(() => {
    mockRedisAvailable = false;
    mockEval.mockReset();
  });

  it("allows 5 messages within 10s, blocks the 6th, and allows after window expires", async () => {
    const limiter = new HybridSlidingWindowLimiter("test:chat:", 10_000, 5);
    const t0 = 1_000_000;

    for (let i = 0; i < 5; i++) {
      const r = await limiter.check("user-1", t0 + i * 500);
      expect(r.allowed).toBe(true);
      expect(r.backend).toBe("memory");
    }

    const blocked = await limiter.check("user-1", t0 + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThanOrEqual(250);

    // Other user is unaffected
    const other = await limiter.check("user-2", t0 + 3000);
    expect(other.allowed).toBe(true);

    // After oldest expires (>10s after t0)
    const allowedAgain = await limiter.check("user-1", t0 + 10_001);
    expect(allowedAgain.allowed).toBe(true);
  });

  it("uses Redis sorted-set Lua script when Redis is connected", async () => {
    mockRedisAvailable = true;
    mockEval.mockResolvedValueOnce([0, 4200]);

    const limiter = new HybridSlidingWindowLimiter("test:chat:", 10_000, 5);
    const res = await limiter.check("user-redis", 2_000_000);

    expect(res.allowed).toBe(false);
    expect(res.retryAfterMs).toBe(4200);
    expect(res.backend).toBe("redis");
    expect(mockEval).toHaveBeenCalledTimes(1);
  });
});

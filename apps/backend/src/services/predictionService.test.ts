import { describe, expect, it } from "vitest";
import { compareLeaderboardEntries } from "./predictionService.js";
import { checkChatRateLimit, resetChatRateLimits } from "./chatService.js";

describe("Leaderboard Tie-Breakers & Chat Rate Limiting", () => {
  it("sorts leaderboard deterministically by points, exact hits, accuracy, earliest timestamp, userId", () => {
    const t1 = new Date("2026-12-27T05:00:00Z");
    const t2 = new Date("2026-12-27T05:05:00Z");

    const entries = [
      { userId: "u4", totalPoints: 20, exactPredictions: 2, accuracy: 50, lastPointsAt: t2 },
      { userId: "u2", totalPoints: 20, exactPredictions: 2, accuracy: 100, lastPointsAt: t2 },
      { userId: "u1", totalPoints: 20, exactPredictions: 2, accuracy: 100, lastPointsAt: t1 },
      { userId: "u3", totalPoints: 23, exactPredictions: 2, accuracy: 80, lastPointsAt: t2 },
    ];

    const sorted = [...entries].sort(compareLeaderboardEntries);
    expect(sorted.map((e) => e.userId)).toEqual(["u3", "u1", "u2", "u4"]);
  });

  it("enforces sliding-window chat rate limit of 5 messages per 10 seconds per user", () => {
    resetChatRateLimits();
    const base = 1_000_000;
    for (let i = 0; i < 5; i++) {
      expect(checkChatRateLimit("fan-1", base + i * 500).allowed).toBe(true);
    }
    // 6th message within 10s must be blocked
    expect(checkChatRateLimit("fan-1", base + 3000).allowed).toBe(false);
    // Different user is independent
    expect(checkChatRateLimit("fan-2", base + 3000).allowed).toBe(true);
    // After 10 seconds pass, oldest slot frees up
    expect(checkChatRateLimit("fan-1", base + 10_001).allowed).toBe(true);
  });
});

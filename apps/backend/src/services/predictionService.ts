import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { AppError } from "../middleware/errorHandler.js";
import {
  bucketApiLabel,
  parseApiBucket,
  runsToBucket,
  scorePrediction,
} from "../engine/cricketEngine.js";
import { wsHub } from "./wsHub.js";

export const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0).max(50),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

export interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  totalPoints: number;
  scoredPredictions: number;
  exactPredictions: number;
  adjacentPredictions: number;
  missedPredictions: number;
  accuracy: number;
  recentOutcomes: Array<{ over: string; points: number; outcome: string }>;
  lastPointsAt: string | null;
}

/**
 * Deterministic tie-breaker comparator for leaderboard sorting:
 * 1. Higher totalPoints
 * 2. More exactPredictions
 * 3. Higher accuracy
 * 4. Earlier lastPointsAt (first to reach the score wins)
 * 5. Lexicographical userId (ultimate determinism)
 */
export function compareLeaderboardEntries(
  a: {
    userId: string;
    totalPoints: number;
    exactPredictions: number;
    accuracy: number;
    lastPointsAt: Date | null;
  },
  b: {
    userId: string;
    totalPoints: number;
    exactPredictions: number;
    accuracy: number;
    lastPointsAt: Date | null;
  }
): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
  if (b.exactPredictions !== a.exactPredictions) return b.exactPredictions - a.exactPredictions;
  if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;

  const aTime = a.lastPointsAt ? a.lastPointsAt.getTime() : Number.MAX_SAFE_INTEGER;
  const bTime = b.lastPointsAt ? b.lastPointsAt.getTime() : Number.MAX_SAFE_INTEGER;
  if (aTime !== bTime) return aTime - bTime;

  return a.userId.localeCompare(b.userId);
}

/**
 * Submit a fan prediction for an upcoming over.
 * Enforces:
 * - One prediction per user per match per innings per over (unique constraint inside tx).
 * - Server-side lock check once the over has started (even a single wide/no-ball locks it!).
 */
export async function submitPrediction(matchId: string, userId: string, rawInput: unknown) {
  const input = createPredictionSchema.parse(rawInput);
  const dbBucket = parseApiBucket(input.bucket);
  if (!dbBucket) {
    throw new AppError(400, "Invalid bucket. Allowed values: 0-5, 6-10, 11+", "INVALID_BUCKET");
  }

  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: { innings: true },
    });
    if (!match) {
      throw new AppError(404, "Match not found");
    }

    if (input.over >= match.totalOvers) {
      throw new AppError(400, `Over must be less than ${match.totalOvers}`, "INVALID_OVER");
    }

    if (match.status === "COMPLETED" || match.status === "ABANDONED") {
      throw new AppError(409, "Match has already finished; predictions are locked", "OVER_LOCKED");
    }

    if (input.innings < match.currentInnings) {
      throw new AppError(409, "This innings has already ended; predictions are locked", "OVER_LOCKED");
    }

    const inningsRow = match.innings.find((i) => i.inningsNumber === input.innings);
    if (inningsRow) {
      if (inningsRow.status === "COMPLETED") {
        throw new AppError(409, "This innings is complete; predictions are locked", "OVER_LOCKED");
      }

      // Over begins as soon as the first ball (including wides/no-balls) is bowled in that over
      // OR legalBalls has progressed past the start of the over.
      const firstBallOfOver = await tx.ball.findFirst({
        where: {
          matchId,
          inningsNumber: input.innings,
          overNumber: input.over,
          cycleNumber: match.cycleNumber,
        },
        select: { id: true },
      });

      if (firstBallOfOver || inningsRow.legalBalls > input.over * 6) {
        throw new AppError(
          409,
          `Predictions for innings ${input.innings}, over ${input.over} are locked because the over has already begun`,
          "OVER_LOCKED"
        );
      }
    }

    // Check duplicate prediction explicitly for clear 409 response
    const existing = await tx.prediction.findUnique({
      where: {
        userId_matchId_inningsNumber_overNumber: {
          userId,
          matchId,
          inningsNumber: input.innings,
          overNumber: input.over,
        },
      },
    });
    if (existing) {
      throw new AppError(
        409,
        "You have already submitted a prediction for this innings and over",
        "DUPLICATE_PREDICTION"
      );
    }

    const created = await tx.prediction.create({
      data: {
        userId,
        matchId,
        inningsNumber: input.innings,
        overNumber: input.over,
        bucket: dbBucket,
        status: "PENDING",
      },
    });

    await tx.userStatistics.upsert({
      where: { userId },
      create: { userId, totalPredictions: 1 },
      update: { totalPredictions: { increment: 1 } },
    });

    return {
      id: created.id,
      matchId: created.matchId,
      innings: created.inningsNumber,
      over: created.overNumber,
      bucket: bucketApiLabel(created.bucket),
      status: created.status,
      createdAt: created.createdAt.toISOString(),
    };
  });
}

/**
 * Score all pending predictions for a completed over inside a database transaction.
 * Updates Prediction, PredictionResult, LeaderboardEntry, and UserStatistics atomically.
 */
export async function scoreCompletedOverPredictions(
  matchId: string,
  inningsNumber: number,
  overNumber: number,
  cycleNumber: number
): Promise<{ scoredCount: number; actualRuns: number; actualBucket: "0-5" | "6-10" | "11+" }> {
  const result = await prisma.$transaction(async (tx) => {
    const ballsInOver = await tx.ball.findMany({
      where: {
        matchId,
        inningsNumber,
        overNumber,
        cycleNumber,
      },
      select: { runsTotal: true },
    });

    const actualRuns = ballsInOver.reduce((sum, b) => sum + b.runsTotal, 0);
    const actualDbBucket = runsToBucket(actualRuns);

    const pending = await tx.prediction.findMany({
      where: {
        matchId,
        inningsNumber,
        overNumber,
        status: "PENDING",
      },
    });

    const now = new Date();
    for (const pred of pending) {
      const { points, outcome } = scorePrediction(pred.bucket, actualDbBucket);

      await tx.prediction.update({
        where: { id: pred.id },
        data: { status: "SCORED", lockedAt: pred.lockedAt ?? now },
      });

      await tx.predictionResult.upsert({
        where: { predictionId: pred.id },
        create: {
          predictionId: pred.id,
          userId: pred.userId,
          matchId,
          inningsNumber,
          overNumber,
          predicted: pred.bucket,
          actual: actualDbBucket,
          actualRuns,
          points,
          outcome,
          scoredAt: now,
        },
        update: {},
      });

      const existingEntry = await tx.leaderboardEntry.findUnique({
        where: {
          matchId_userId: { matchId, userId: pred.userId },
        },
      });

      const prevRecent = Array.isArray(existingEntry?.recentOutcomesJson)
        ? (existingEntry.recentOutcomesJson as Array<{ over: string; points: number; outcome: string }>)
        : [];
      const nextRecent = [
        { over: `${inningsNumber}.${overNumber}`, points, outcome },
        ...prevRecent,
      ].slice(0, 6);

      const newTotalPoints = (existingEntry?.totalPoints ?? 0) + points;
      const newScored = (existingEntry?.scoredPredictions ?? 0) + 1;
      const newExact = (existingEntry?.exactPredictions ?? 0) + (outcome === "EXACT" ? 1 : 0);
      const newAdj = (existingEntry?.adjacentPredictions ?? 0) + (outcome === "ADJACENT" ? 1 : 0);
      const newMiss = (existingEntry?.missedPredictions ?? 0) + (outcome === "MISS" ? 1 : 0);
      const newAccuracy = newScored > 0 ? Number(((newExact / newScored) * 100).toFixed(1)) : 0;
      const newLastPointsAt = points > 0 ? now : existingEntry?.lastPointsAt ?? null;

      await tx.leaderboardEntry.upsert({
        where: { matchId_userId: { matchId, userId: pred.userId } },
        create: {
          matchId,
          userId: pred.userId,
          totalPoints: newTotalPoints,
          scoredPredictions: newScored,
          exactPredictions: newExact,
          adjacentPredictions: newAdj,
          missedPredictions: newMiss,
          accuracy: newAccuracy,
          recentOutcomesJson: nextRecent,
          lastPointsAt: newLastPointsAt,
        },
        update: {
          totalPoints: newTotalPoints,
          scoredPredictions: newScored,
          exactPredictions: newExact,
          adjacentPredictions: newAdj,
          missedPredictions: newMiss,
          accuracy: newAccuracy,
          recentOutcomesJson: nextRecent,
          lastPointsAt: newLastPointsAt,
        },
      });

      // Update global user statistics
      const stats = await tx.userStatistics.findUnique({ where: { userId: pred.userId } });
      const currentStreak = outcome === "EXACT" ? (stats?.currentStreak ?? 0) + 1 : 0;
      const bestStreak = Math.max(stats?.bestStreak ?? 0, currentStreak);
      await tx.userStatistics.upsert({
        where: { userId: pred.userId },
        create: {
          userId: pred.userId,
          totalPoints: points,
          exactPredictions: outcome === "EXACT" ? 1 : 0,
          adjacentPredictions: outcome === "ADJACENT" ? 1 : 0,
          currentStreak,
          bestStreak,
        },
        update: {
          totalPoints: { increment: points },
          exactPredictions: { increment: outcome === "EXACT" ? 1 : 0 },
          adjacentPredictions: { increment: outcome === "ADJACENT" ? 1 : 0 },
          currentStreak,
          bestStreak,
        },
      });
    }

    return {
      scoredCount: pending.length,
      actualRuns,
      actualBucket: bucketApiLabel(actualDbBucket),
    };
  });

  if (result.scoredCount > 0) {
    await wsHub.publishMatchEvent(matchId, {
      type: "predictions_scored",
      matchId,
      innings: inningsNumber,
      over: overNumber,
      actualRuns: result.actualRuns,
      actualBucket: result.actualBucket,
      scoredCount: result.scoredCount,
    });
  }

  return result;
}

export async function getUserMatchPredictions(matchId: string, userId: string) {
  const rows = await prisma.prediction.findMany({
    where: { matchId, userId },
    include: { result: true },
    orderBy: [{ inningsNumber: "desc" }, { overNumber: "desc" }],
  });

  return rows.map((p) => ({
    id: p.id,
    matchId: p.matchId,
    innings: p.inningsNumber,
    over: p.overNumber,
    bucket: bucketApiLabel(p.bucket),
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    result: p.result
      ? {
          actualRuns: p.result.actualRuns,
          actualBucket: bucketApiLabel(p.result.actual),
          points: p.result.points,
          outcome: p.result.outcome,
          scoredAt: p.result.scoredAt.toISOString(),
        }
      : null,
  }));
}

export async function getMatchLeaderboard(matchId: string): Promise<{
  matchId: string;
  tieBreakerRule: string;
  leaderboard: LeaderboardRow[];
}> {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, "Match not found");
  }

  const entries = await prisma.leaderboardEntry.findMany({
    where: { matchId },
    include: {
      user: { select: { id: true, name: true } },
    },
  });

  const sorted = [...entries].sort(compareLeaderboardEntries);

  return {
    matchId,
    tieBreakerRule: "totalPoints DESC, exactPredictions DESC, accuracy DESC, lastPointsAt ASC, userId ASC",
    leaderboard: sorted.map((entry, idx) => ({
      rank: idx + 1,
      userId: entry.userId,
      username: entry.user.name,
      totalPoints: entry.totalPoints,
      scoredPredictions: entry.scoredPredictions,
      exactPredictions: entry.exactPredictions,
      adjacentPredictions: entry.adjacentPredictions,
      missedPredictions: entry.missedPredictions,
      accuracy: entry.accuracy,
      recentOutcomes: Array.isArray(entry.recentOutcomesJson)
        ? (entry.recentOutcomesJson as Array<{ over: string; points: number; outcome: string }>)
        : [],
      lastPointsAt: entry.lastPointsAt ? entry.lastPointsAt.toISOString() : null,
    })),
  };
}

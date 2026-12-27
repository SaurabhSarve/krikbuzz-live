import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { AppError } from "../middleware/errorHandler.js";
import { moderateChatMessage } from "./ai/moderation.js";
import { sanitizePlainText } from "../utils/sanitize.js";
import { wsHub } from "./wsHub.js";
import { HybridSlidingWindowLimiter } from "./rateLimitStore.js";

export const chatMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(280, "Message must be 280 characters or fewer"),
});

// Sliding-window rate limit: 5 messages per 10 seconds per user
// Backed by shared Redis ZSET Lua script when available, with safe in-memory fallback
const WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 5;
const chatLimiter = new HybridSlidingWindowLimiter(
  "krikbuzz:rl:chat:",
  WINDOW_MS,
  MAX_MESSAGES_PER_WINDOW
);

export function resetChatRateLimits(): void {
  chatLimiter.reset();
}

export function checkChatRateLimit(userId: string, now: number = Date.now()): {
  allowed: boolean;
  retryAfterMs: number;
} {
  return chatLimiter.checkMemory(userId, now);
}

export async function checkChatRateLimitAsync(userId: string, now: number = Date.now()) {
  return chatLimiter.check(userId, now);
}

export async function getOrCreateChatRoom(matchId: string) {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true, title: true } });
  if (!match) {
    throw new AppError(404, "Match not found");
  }

  return prisma.chatRoom.upsert({
    where: { matchId },
    create: { matchId, name: `${match.title} Fan Zone` },
    update: {},
  });
}

export async function postChatMessage(matchId: string, userId: string, rawInput: unknown) {
  const input = chatMessageSchema.parse(rawInput);
  const text = sanitizePlainText(input.text, 280);
  if (!text) {
    throw new AppError(400, "Message cannot be empty");
  }

  // 1. Server-side sliding-window rate limit (5 messages / 10s per user, Redis-backed when available)
  const limit = await checkChatRateLimitAsync(userId);
  if (!limit.allowed) {
    throw new AppError(
      429,
      "Rate limit exceeded: maximum 5 messages per 10 seconds",
      "CHAT_RATE_LIMITED",
      { retryAfterSeconds: Math.ceil(limit.retryAfterMs / 1000) }
    );
  }

  // Ensure match & room exist
  const room = await getOrCreateChatRoom(matchId);

  // 2. Moderate BEFORE saving or broadcasting (HTTP 422 on blocked content)
  const moderation = await moderateChatMessage(text);
  if (!moderation.allowed) {
    throw new AppError(
      422,
      moderation.reason ?? "Message blocked by moderation policy",
      "MESSAGE_BLOCKED",
      {
        category: moderation.category,
        provider: moderation.provider,
      }
    );
  }

  // 3. Persist approved message
  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.chatMessage.create({
      data: {
        roomId: room.id,
        userId,
        text,
        moderationStatus: "APPROVED",
        moderationProvider: moderation.provider,
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    });
    await tx.userStatistics.upsert({
      where: { userId },
      create: { userId, chatMessagesSent: 1 },
      update: { chatMessagesSent: { increment: 1 } },
    });
    return msg;
  });

  const payload = {
    id: created.id,
    matchId,
    userId: created.user.id,
    username: created.user.name,
    role: created.user.role,
    text: created.text,
    moderationProvider: created.moderationProvider,
    createdAt: created.createdAt.toISOString(),
  };

  // 4. Broadcast live over WebSocket
  await wsHub.publishMatchEvent(matchId, {
    type: "chat",
    message: payload,
  });

  return payload;
}

export async function getChatHistory(matchId: string, limit = 60) {
  const room = await getOrCreateChatRoom(matchId);
  const safeLimit = Math.min(Math.max(1, limit), 150);

  const rows = await prisma.chatMessage.findMany({
    where: {
      roomId: room.id,
      moderationStatus: "APPROVED",
    },
    orderBy: { createdAt: "desc" },
    take: safeLimit,
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });

  return rows.reverse().map((m) => ({
    id: m.id,
    matchId,
    userId: m.user.id,
    username: m.user.name,
    role: m.user.role,
    text: m.text,
    moderationProvider: m.moderationProvider,
    createdAt: m.createdAt.toISOString(),
  }));
}

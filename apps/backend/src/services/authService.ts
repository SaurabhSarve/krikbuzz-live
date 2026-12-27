import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import { AppError } from "../middleware/errorHandler.js";
import type { UserRole } from "../middleware/auth.js";
import { sanitizePlainText } from "../utils/sanitize.js";

const BCRYPT_ROUNDS = env.NODE_ENV === "test" ? 4 : 10;

export const signupSchema = z.object({
  email: z.string().trim().email("Valid email is required").max(160),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  name: z.string().trim().min(1, "Name is required").max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").max(160),
  password: z.string().min(1, "Password is required").max(128),
});

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
}

function toPublicUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl: string | null;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role === "admin" ? "admin" : "fan",
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  };
}

function signToken(user: PublicUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );
}

export async function signupUser(rawInput: unknown): Promise<{ token: string; user: PublicUser }> {
  const input = signupSchema.parse(rawInput);
  const email = input.email.toLowerCase();
  const name = sanitizePlainText(input.name, 80);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, "An account with this email already exists", "EMAIL_TAKEN");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  // Security: ALWAYS assign 'fan' role on public signup regardless of payload
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: "fan",
      },
    });
    await tx.userStatistics.create({
      data: { userId: user.id },
    });
    return user;
  });

  const publicUser = toPublicUser(created);
  return {
    token: signToken(publicUser),
    user: publicUser,
  };
}

export async function loginUser(rawInput: unknown): Promise<{ token: string; user: PublicUser }> {
  const input = loginSchema.parse(rawInput);
  const email = input.email.toLowerCase();

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  const publicUser = toPublicUser(user);
  return {
    token: signToken(publicUser),
    user: publicUser,
  };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      statistics: true,
    },
  });
  if (!user) {
    throw new AppError(404, "User not found");
  }

  const recentPredictions = await prisma.prediction.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { result: true },
  });

  return {
    user: toPublicUser(user),
    statistics: user.statistics ?? {
      totalPredictions: 0,
      exactPredictions: 0,
      adjacentPredictions: 0,
      totalPoints: 0,
      bestStreak: 0,
      currentStreak: 0,
      chatMessagesSent: 0,
      aiQuestionsAsked: 0,
    },
    recentPredictions: recentPredictions.map((p) => ({
      id: p.id,
      matchId: p.matchId,
      innings: p.inningsNumber,
      over: p.overNumber,
      bucket: p.bucket === "LOW" ? "0-5" : p.bucket === "MEDIUM" ? "6-10" : "11+",
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      result: p.result
        ? {
            actualRuns: p.result.actualRuns,
            actualBucket:
              p.result.actual === "LOW"
                ? "0-5"
                : p.result.actual === "MEDIUM"
                ? "6-10"
                : "11+",
            points: p.result.points,
            outcome: p.result.outcome,
            scoredAt: p.result.scoredAt.toISOString(),
          }
        : null,
    })),
  };
}

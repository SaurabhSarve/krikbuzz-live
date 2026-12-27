import { Router } from "express";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import { optionalAuth } from "../middleware/auth.js";
import { wsHub } from "../services/wsHub.js";
import { getRedisStatus } from "../services/redisClient.js";
import { demoSimulator } from "../services/simulatorService.js";
import { getAIProvider, getActiveModelName } from "../services/ai/provider.js";

export const healthRouter = Router();

// Official contract: GET /api/health -> {"status":"ok"}
healthRouter.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

// Extended diagnostics (redacts internal topology in production unless caller is admin)
healthRouter.get("/details", optionalAuth, async (req, res) => {
  let dbStatus = "ok";
  let demoSeq = 0;
  try {
    await prisma.$queryRaw`SELECT 1`;
    const demo = await prisma.match.findUnique({ where: { id: "demo" }, select: { lastSeq: true } });
    demoSeq = demo?.lastSeq ?? 0;
  } catch {
    dbStatus = "unreachable";
  }

  const wsStats = wsHub.getStats();
  const simStatus = demoSimulator.getStatus();
  const redisStatus = getRedisStatus();
  const includeInternals = env.NODE_ENV !== "production" || req.user?.role === "admin";

  const payload = includeInternals
    ? {
        status: dbStatus === "ok" ? "ok" : "degraded",
        uptimeSeconds: Math.round(process.uptime()),
        database: dbStatus,
        redis: redisStatus,
        demoLastSeq: demoSeq,
        websocket: wsStats,
        simulator: simStatus,
        ai: {
          provider: getAIProvider().isConfigured() ? "gemini" : "fallback",
          model: getActiveModelName(),
        },
        timestamp: new Date().toISOString(),
      }
    : {
        status: dbStatus === "ok" ? "ok" : "degraded",
        database: dbStatus,
        redis: redisStatus === "connected" ? "ok" : redisStatus === "disabled" ? "disabled" : "degraded",
        demoLastSeq: demoSeq,
        websocket: {
          totalClients: wsStats.totalClients,
        },
        simulator: {
          running: simStatus.running,
        },
        ai: {
          provider: getAIProvider().isConfigured() ? "gemini" : "fallback",
        },
        timestamp: new Date().toISOString(),
      };

  res.status(dbStatus === "ok" ? 200 : 503).json(payload);
});

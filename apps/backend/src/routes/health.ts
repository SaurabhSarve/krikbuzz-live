import { Router } from "express";
import { prisma } from "../db/prisma.js";
import { wsHub } from "../services/wsHub.js";
import { demoSimulator } from "../services/simulatorService.js";
import { getAIProvider, getActiveModelName } from "../services/ai/provider.js";

export const healthRouter = Router();

// Official contract: GET /api/health -> {"status":"ok"}
healthRouter.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

// Extended diagnostics for ops/deployment verification
healthRouter.get("/details", async (_req, res) => {
  let dbStatus = "ok";
  let demoSeq = 0;
  try {
    await prisma.$queryRaw`SELECT 1`;
    const demo = await prisma.match.findUnique({ where: { id: "demo" }, select: { lastSeq: true } });
    demoSeq = demo?.lastSeq ?? 0;
  } catch {
    dbStatus = "unreachable";
  }

  res.status(dbStatus === "ok" ? 200 : 503).json({
    status: dbStatus === "ok" ? "ok" : "degraded",
    uptimeSeconds: Math.round(process.uptime()),
    database: dbStatus,
    demoLastSeq: demoSeq,
    websocket: wsHub.getStats(),
    simulator: demoSimulator.getStatus(),
    ai: {
      provider: getAIProvider().isConfigured() ? "gemini" : "fallback",
      model: getActiveModelName(),
    },
    timestamp: new Date().toISOString(),
  });
});

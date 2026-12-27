import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { AppError } from "../middleware/errorHandler.js";
import { recordDelivery, restartDemoCycle } from "../services/matchService.js";
import type { DeliveryInput } from "../engine/cricketEngine.js";

export const adminRouter = Router();

const simulateBodySchema = z
  .object({
    action: z.enum(["step", "pause", "resume", "restart"]).optional().default("step"),
    count: z.number().int().min(1).max(36).optional().default(1),
    delivery: z
      .object({
        runsBat: z.number().int().min(0).max(6).default(0),
        extraType: z.enum(["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE"]).default("NONE"),
        runsExtra: z.number().int().min(0).max(6).optional(),
        isWicket: z.boolean().optional(),
        wicketType: z
          .enum(["BOWLED", "CAUGHT", "LBW", "RUN_OUT", "STUMPED", "HIT_WICKET"])
          .optional(),
        dismissedRole: z.enum(["STRIKER", "NON_STRIKER"]).optional(),
      })
      .optional(),
  })
  .optional();

// Official contract: POST /api/matches/:id/simulate (ADMIN ONLY)
adminRouter.post(
  "/:id/simulate",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const matchId = req.params.id;
      const body = simulateBodySchema.parse(req.body ?? {}) ?? { action: "step" as const, count: 1 };

      const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true, status: true } });
      if (!match) {
        throw new AppError(404, "Match not found");
      }

      if (body.action === "pause") {
        await prisma.match.update({ where: { id: matchId }, data: { simPaused: true } });
        res.json({ ok: true, matchId, simPaused: true });
        return;
      }

      if (body.action === "resume") {
        await prisma.match.update({ where: { id: matchId }, data: { simPaused: false } });
        res.json({ ok: true, matchId, simPaused: false });
        return;
      }

      if (body.action === "restart") {
        await restartDemoCycle(matchId);
        res.json({ ok: true, matchId, restarted: true });
        return;
      }

      // Default action: "step" — record 1..count deliveries synchronously
      const count = body.delivery ? 1 : body.count ?? 1;
      const delivered = [];
      for (let i = 0; i < count; i++) {
        const resBall = await recordDelivery(matchId, body.delivery as DeliveryInput | undefined);
        delivered.push(resBall.ball);
        if (resBall.matchCompleted) break;
      }

      res.status(201).json({
        ok: true,
        matchId,
        count: delivered.length,
        lastBall: delivered[delivered.length - 1] ?? null,
        balls: delivered,
      });
    } catch (err) {
      next(err);
    }
  }
);

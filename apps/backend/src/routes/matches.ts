import { Router } from "express";
import { z } from "zod";
import { getBallsSince, getMatchScorecard, listMatches } from "../services/matchService.js";
import { getMatchLeaderboard, getUserMatchPredictions, submitPrediction } from "../services/predictionService.js";
import { getChatHistory, postChatMessage } from "../services/chatService.js";
import { answerMatchQuestion } from "../services/ai/askMatch.js";
import { generateInningsSummary } from "../services/ai/inningsSummary.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { AppError } from "../middleware/errorHandler.js";

export const matchesRouter = Router();

const askSchema = z.object({
  question: z.string().trim().min(1, "Question cannot be empty").max(300, "Question too long"),
});

// GET /api/matches
matchesRouter.get("/", async (_req, res, next) => {
  try {
    const matches = await listMatches();
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id (full live scorecard & stats)
matchesRouter.get("/:id", async (req, res, next) => {
  try {
    const scorecard = await getMatchScorecard(req.params.id);
    if (!scorecard) {
      throw new AppError(404, "Match not found");
    }
    res.json(scorecard);
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/scorecard (alias for clarity)
matchesRouter.get("/:id/scorecard", async (req, res, next) => {
  try {
    const scorecard = await getMatchScorecard(req.params.id);
    if (!scorecard) {
      throw new AppError(404, "Match not found");
    }
    res.json(scorecard);
  } catch (err) {
    next(err);
  }
});

// Official contract: GET /api/matches/:id/balls?since=<seq> -> {"balls":[...]}
matchesRouter.get("/:id/balls", async (req, res, next) => {
  try {
    const rawSince = req.query.since;
    const parsedSince =
      typeof rawSince === "string" && rawSince.length > 0 ? Number.parseInt(rawSince, 10) : 0;
    const since = Number.isFinite(parsedSince) && parsedSince >= 0 ? parsedSince : 0;

    const balls = await getBallsSince(req.params.id, since);
    res.json({ balls });
  } catch (err) {
    next(err);
  }
});

// Official contract: POST /api/matches/:id/predictions
matchesRouter.post("/:id/predictions", requireAuth, async (req, res, next) => {
  try {
    const prediction = await submitPrediction(req.params.id, req.user!.userId, req.body);
    res.status(201).json(prediction);
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/predictions/me
matchesRouter.get("/:id/predictions/me", requireAuth, async (req, res, next) => {
  try {
    const predictions = await getUserMatchPredictions(req.params.id, req.user!.userId);
    res.json({ predictions });
  } catch (err) {
    next(err);
  }
});

// Official contract: GET /api/matches/:id/leaderboard
matchesRouter.get("/:id/leaderboard", async (req, res, next) => {
  try {
    const data = await getMatchLeaderboard(req.params.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/chat
matchesRouter.get("/:id/chat", async (req, res, next) => {
  try {
    const limitRaw = typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 60;
    const limit = Number.isFinite(limitRaw) ? limitRaw : 60;
    const messages = await getChatHistory(req.params.id, limit);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

// Official contract: POST /api/matches/:id/chat
matchesRouter.post("/:id/chat", requireAuth, async (req, res, next) => {
  try {
    const message = await postChatMessage(req.params.id, req.user!.userId, req.body);
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
});

// Official contract: POST /api/matches/:id/ask -> {"answer":"..."}
matchesRouter.post("/:id/ask", aiLimiter, optionalAuth, async (req, res, next) => {
  try {
    const parsed = askSchema.parse(req.body);
    const result = await answerMatchQuestion(req.params.id, parsed.question, req.user?.userId);
    res.json({
      answer: result.answer,
      intent: result.intent,
      provider: result.provider,
    });
  } catch (err) {
    next(err);
  }
});

// Bonus: AI Innings Summary (3 grounded highlights)
matchesRouter.get("/:id/summary", async (req, res, next) => {
  try {
    const innRaw = typeof req.query.innings === "string" ? Number.parseInt(req.query.innings, 10) : undefined;
    const summary = await generateInningsSummary(req.params.id, Number.isFinite(innRaw) ? innRaw : undefined);
    if (!summary) {
      throw new AppError(404, "Match not found");
    }
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

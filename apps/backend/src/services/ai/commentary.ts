import { prisma } from "../../db/prisma.js";
import { getActiveModelName, getAIProvider } from "./provider.js";
import { logger } from "../../utils/logger.js";
import { wsHub } from "../wsHub.js";

export interface CommentaryBallContext {
  ballId: string;
  matchId: string;
  seq: number;
  inningsNumber: number;
  overLabel: string;
  strikerName: string;
  bowlerName: string;
  runsBat: number;
  runsExtra: number;
  runsTotal: number;
  extraType: string;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayerName: string | null;
  scoreAfterRuns: number;
  scoreAfterWickets: number;
  battingTeamShort: string;
}

/**
 * Deterministic, fact-faithful fallback commentary.
 * Uses ONLY the supplied ball context so it never hallucinates events.
 */
export function buildFallbackCommentary(ctx: CommentaryBallContext): string {
  const score = `${ctx.battingTeamShort} ${ctx.scoreAfterRuns}/${ctx.scoreAfterWickets}`;

  if (ctx.isWicket) {
    const how = ctx.wicketType ? ctx.wicketType.toLowerCase().replace("_", " ") : "out";
    const who = ctx.dismissedPlayerName ?? ctx.strikerName;
    return `${ctx.overLabel} — WICKET! ${who} is ${how} off ${ctx.bowlerName}. ${score}.`;
  }
  if (ctx.extraType === "WIDE") {
    return `${ctx.overLabel} — Wide from ${ctx.bowlerName}, ${ctx.runsExtra} extra${ctx.runsExtra > 1 ? "s" : ""} added. ${score}.`;
  }
  if (ctx.extraType === "NO_BALL") {
    const detail = ctx.runsBat > 0 ? `plus ${ctx.runsBat} off the bat` : "free hit coming up";
    return `${ctx.overLabel} — No-ball by ${ctx.bowlerName}, ${detail}. ${score}.`;
  }
  if (ctx.extraType === "LEG_BYE") {
    return `${ctx.overLabel} — Off the pads, ${ctx.runsExtra} leg bye${ctx.runsExtra > 1 ? "s" : ""} taken by ${ctx.strikerName}. ${score}.`;
  }
  if (ctx.extraType === "BYE") {
    return `${ctx.overLabel} — Past the batter and keeper, ${ctx.runsExtra} bye${ctx.runsExtra > 1 ? "s" : ""}. ${score}.`;
  }
  if (ctx.isBoundarySix) {
    return `${ctx.overLabel} — SIX! ${ctx.strikerName} launches ${ctx.bowlerName} over the ropes! ${score}.`;
  }
  if (ctx.isBoundaryFour) {
    return `${ctx.overLabel} — FOUR! Crisp stroke from ${ctx.strikerName} off ${ctx.bowlerName}. ${score}.`;
  }
  if (ctx.runsBat === 0) {
    return `${ctx.overLabel} — Dot ball. Tight line from ${ctx.bowlerName} to ${ctx.strikerName}. ${score}.`;
  }
  if (ctx.runsBat === 1) {
    return `${ctx.overLabel} — Single taken by ${ctx.strikerName} off ${ctx.bowlerName} to rotate strike. ${score}.`;
  }
  return `${ctx.overLabel} — ${ctx.runsBat} runs! ${ctx.strikerName} works ${ctx.bowlerName} into the gap. ${score}.`;
}

/**
 * Generates ONE line of ball commentary strictly grounded in ball context.
 */
export async function generateBallCommentary(
  ctx: CommentaryBallContext
): Promise<{ text: string; source: "gemini" | "fallback"; model: string | null }> {
  const provider = getAIProvider();
  if (!provider.isConfigured()) {
    return { text: buildFallbackCommentary(ctx), source: "fallback", model: null };
  }

  const prompt = [
    "Write EXACTLY one crisp, broadcast-style cricket commentary sentence (max 22 words).",
    "Use ONLY the facts below. Do NOT invent fielding positions, speeds, or events not given.",
    `Over: ${ctx.overLabel}`,
    `Bowler: ${ctx.bowlerName}`,
    `Striker: ${ctx.strikerName}`,
    `RunsBat: ${ctx.runsBat}, RunsExtra: ${ctx.runsExtra}, ExtraType: ${ctx.extraType}`,
    `Four: ${ctx.isBoundaryFour}, Six: ${ctx.isBoundarySix}`,
    `Wicket: ${ctx.isWicket}, WicketType: ${ctx.wicketType ?? "NONE"}, Dismissed: ${ctx.dismissedPlayerName ?? "NONE"}`,
    `ScoreAfter: ${ctx.battingTeamShort} ${ctx.scoreAfterRuns}/${ctx.scoreAfterWickets}`,
  ].join("\n");

  const aiText = await provider.generateText({
    systemInstruction:
      "You are a concise, factual cricket commentator. Return only one single sentence with no quotes or markdown.",
    prompt,
    temperature: 0.4,
    maxOutputTokens: 80,
    timeoutMs: 6000,
  });

  if (!aiText) {
    return { text: buildFallbackCommentary(ctx), source: "fallback", model: null };
  }

  // Ensure strictly single line and bounded length
  const singleLine = aiText.replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim().slice(0, 220);
  return {
    text: singleLine || buildFallbackCommentary(ctx),
    source: "gemini",
    model: getActiveModelName(),
  };
}

/**
 * Asynchronous fire-and-forget commentary pipeline.
 * NEVER blocks scoreboard persistence or WebSocket ball delivery.
 */
export function enqueueBallCommentary(ctx: CommentaryBallContext): void {
  setImmediate(() => {
    void (async () => {
      try {
        const generated = await generateBallCommentary(ctx);

        await prisma.commentary.upsert({
          where: { ballId: ctx.ballId },
          create: {
            ballId: ctx.ballId,
            text: generated.text,
            source: generated.source,
            model: generated.model,
          },
          update: {
            text: generated.text,
            source: generated.source,
            model: generated.model,
          },
        });

        await wsHub.publishMatchEvent(ctx.matchId, {
          type: "commentary",
          matchId: ctx.matchId,
          ballId: ctx.ballId,
          seq: ctx.seq,
          text: generated.text,
          source: generated.source,
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        logger.warn("Async commentary task failed", {
          ballId: ctx.ballId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();
  });
}

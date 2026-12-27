import { getAIProvider } from "./provider.js";
import { getMatchScorecard } from "../matchService.js";

export interface InningsSummaryResult {
  matchId: string;
  innings: number;
  headline: string;
  highlights: string[];
  provider: "gemini" | "deterministic";
}

interface SummaryCacheEntry {
  stateKey: string;
  legalBalls: number;
  generatedAt: number;
  result: InningsSummaryResult;
}

const MIN_SUMMARY_INTERVAL_MS = 30_000;
const MIN_BALLS_BETWEEN_REGEN = 6; // regenerate AI summary at most once per over
const MAX_SUMMARY_CACHE = 100;

const summaryCache = new Map<string, SummaryCacheEntry>();

export function resetSummaryCache(): void {
  summaryCache.clear();
}

/**
 * Bonus AI feature: 3 concise highlights grounded strictly in stored innings stats.
 * Cached by match + innings state so page refreshes and polling never waste Gemini quota.
 */
export async function generateInningsSummary(
  matchId: string,
  inningsNumber?: number,
  options: { now?: number; minIntervalMs?: number } = {}
): Promise<InningsSummaryResult | null> {
  const scorecard = await getMatchScorecard(matchId);
  if (!scorecard) return null;

  const target =
    scorecard.innings.find((i) => i.inningsNumber === (inningsNumber ?? scorecard.currentInnings)) ??
    scorecard.innings[0];

  if (!target) return null;

  const cacheKey = `${matchId}:${target.inningsNumber}`;
  const stateKey = `${scorecard.cycleNumber}:${target.totalRuns}:${target.wickets}:${target.legalBalls}:${target.status}`;
  const now = options.now ?? Date.now();
  const minIntervalMs = options.minIntervalMs ?? MIN_SUMMARY_INTERVAL_MS;

  const cached = summaryCache.get(cacheKey);
  if (cached && cached.stateKey === stateKey) {
    return cached.result;
  }

  const topBat = [...target.batting].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const bestBowl = [...target.bowling].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
  const totalBoundaries = target.batting.reduce((sum, b) => sum + b.fours + b.sixes, 0);

  const deterministicHighlights = [
    `${target.battingTeam.name} posted ${target.totalRuns}/${target.wickets} in ${target.overs} overs at a run rate of ${target.runRate}.`,
    topBat
      ? `${topBat.name} led the batting with ${topBat.runs} runs off ${topBat.balls} balls (SR ${topBat.strikeRate}, ${topBat.fours} fours, ${topBat.sixes} sixes).`
      : `Opening batters are building the innings with ${totalBoundaries} boundaries so far.`,
    bestBowl
      ? `${bestBowl.name} spearheaded ${target.bowlingTeam.shortName}'s attack with ${bestBowl.wickets}/${bestBowl.runs} in ${bestBowl.overs} overs (econ ${bestBowl.economy}).`
      : `Extras contributed ${target.extras.total} runs (${target.extras.wides}w, ${target.extras.noBalls}nb, ${target.extras.byes}b, ${target.extras.legByes}lb).`,
  ];

  const headline = `${target.battingTeam.shortName} ${target.totalRuns}/${target.wickets} (${target.overs} ov)`;
  const deterministicResult: InningsSummaryResult = {
    matchId,
    innings: target.inningsNumber,
    headline,
    highlights: deterministicHighlights,
    provider: "deterministic",
  };

  const ai = getAIProvider();
  if (!ai.isConfigured() || target.legalBalls === 0) {
    setCachedSummary(cacheKey, {
      stateKey,
      legalBalls: target.legalBalls,
      generatedAt: now,
      result: deterministicResult,
    });
    return deterministicResult;
  }

  // Throttle regeneration between overs unless innings completed or cycle reset
  const cycleChanged = cached ? !cached.stateKey.startsWith(`${scorecard.cycleNumber}:`) : true;
  const enoughBallsPassed = cached
    ? target.legalBalls - cached.legalBalls >= MIN_BALLS_BETWEEN_REGEN
    : true;
  const enoughTimePassed = cached ? now - cached.generatedAt >= minIntervalMs : true;
  const shouldCallAi =
    !cached ||
    cycleChanged ||
    target.status === "COMPLETED" ||
    (enoughBallsPassed && enoughTimePassed);

  if (!shouldCallAi) {
    return deterministicResult;
  }

  const prompt = [
    "Produce EXACTLY 3 crisp cricket innings highlights as a JSON array of 3 strings.",
    "Use ONLY these facts. Keep every number identical.",
    JSON.stringify({
      team: target.battingTeam.name,
      score: `${target.totalRuns}/${target.wickets}`,
      overs: target.overs,
      runRate: target.runRate,
      topBatter: topBat ? { name: topBat.name, runs: topBat.runs, balls: topBat.balls, sr: topBat.strikeRate } : null,
      bestBowler: bestBowl ? { name: bestBowl.name, wickets: bestBowl.wickets, runs: bestBowl.runs, econ: bestBowl.economy } : null,
      extras: target.extras.total,
    }),
  ].join("\n");

  const raw = await ai.generateText({
    systemInstruction: 'Return strictly a JSON array of 3 short strings, e.g. ["...", "...", "..."]',
    prompt,
    temperature: 0.2,
    maxOutputTokens: 220,
    responseMimeType: "application/json",
    timeoutMs: 6000,
  });

  if (raw) {
    try {
      const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      const parsed = JSON.parse(cleaned) as unknown;
      if (Array.isArray(parsed) && parsed.length === 3 && parsed.every((s) => typeof s === "string")) {
        const geminiResult: InningsSummaryResult = {
          matchId,
          innings: target.inningsNumber,
          headline,
          highlights: parsed.map((s) => s.trim()),
          provider: "gemini",
        };
        setCachedSummary(cacheKey, {
          stateKey,
          legalBalls: target.legalBalls,
          generatedAt: now,
          result: geminiResult,
        });
        return geminiResult;
      }
    } catch {
      // fall through
    }
  }

  setCachedSummary(cacheKey, {
    stateKey,
    legalBalls: target.legalBalls,
    generatedAt: now,
    result: deterministicResult,
  });
  return deterministicResult;
}

function setCachedSummary(key: string, entry: SummaryCacheEntry): void {
  if (summaryCache.size >= MAX_SUMMARY_CACHE) {
    const oldest = summaryCache.keys().next().value;
    if (oldest) summaryCache.delete(oldest);
  }
  summaryCache.set(key, entry);
}

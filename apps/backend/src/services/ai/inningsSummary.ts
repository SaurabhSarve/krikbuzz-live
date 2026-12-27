import { getAIProvider } from "./provider.js";
import { getMatchScorecard } from "../matchService.js";

export interface InningsSummaryResult {
  matchId: string;
  innings: number;
  headline: string;
  highlights: string[];
  provider: "gemini" | "deterministic";
}

/**
 * Bonus AI feature: 3 concise highlights grounded strictly in stored innings stats.
 */
export async function generateInningsSummary(
  matchId: string,
  inningsNumber?: number
): Promise<InningsSummaryResult | null> {
  const scorecard = await getMatchScorecard(matchId);
  if (!scorecard) return null;

  const target =
    scorecard.innings.find((i) => i.inningsNumber === (inningsNumber ?? scorecard.currentInnings)) ??
    scorecard.innings[0];

  if (!target) return null;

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

  const ai = getAIProvider();
  if (!ai.isConfigured() || target.legalBalls === 0) {
    return {
      matchId,
      innings: target.inningsNumber,
      headline,
      highlights: deterministicHighlights,
      provider: "deterministic",
    };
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
        return {
          matchId,
          innings: target.inningsNumber,
          headline,
          highlights: parsed.map((s) => s.trim()),
          provider: "gemini",
        };
      }
    } catch {
      // fall through
    }
  }

  return {
    matchId,
    innings: target.inningsNumber,
    headline,
    highlights: deterministicHighlights,
    provider: "deterministic",
  };
}

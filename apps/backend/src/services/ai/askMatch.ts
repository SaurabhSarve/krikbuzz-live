import { prisma } from "../../db/prisma.js";
import { getAIProvider } from "./provider.js";
import { formatOvers, calculateRunRate, calculateRequiredRunRate } from "../../engine/cricketEngine.js";
import { getMatchScorecard } from "../matchService.js";
import { sanitizePlainText } from "../../utils/sanitize.js";

export type QuestionIntent =
  | "TOP_SCORER"
  | "RUNS_NEEDED"
  | "RUN_RATE"
  | "WICKETS"
  | "CURRENT_BOWLER"
  | "LAST_BALL"
  | "PARTNERSHIP"
  | "SCORE"
  | "BEST_BOWLER"
  | "EXTRAS"
  | "CURRENT_BATTERS"
  | "MATCH_STATUS"
  | "UNSUPPORTED";

export function classifyQuestion(question: string): QuestionIntent {
  const q = question.toLowerCase();

  // Explicitly refuse out-of-scope questions first
  if (
    /\b(weather|rain|temperature|forecast|stock|bitcoin|crypto|election|president|movie|recipe|who will win|predict the winner|odds|betting|next match tomorrow|salary|net worth)\b/.test(
      q
    )
  ) {
    return "UNSUPPORTED";
  }

  if (/\b(top\s*scorer|highest\s*scorer|most\s*runs|leading\s*scorer|best\s*bat|who\s*scored\s*most)\b/.test(q)) {
    return "TOP_SCORER";
  }
  if (/\b(best\s*bowler|most\s*wickets|top\s*bowler|leading\s*wicket)\b/.test(q)) {
    return "BEST_BOWLER";
  }
  if (/\b(need|needed|required|target|chase|chasing|to\s*win|how\s*many\s*more)\b/.test(q)) {
    return "RUNS_NEEDED";
  }
  if (/\b(run\s*rate|crr|rrr|scoring\s*rate)\b/.test(q)) {
    return "RUN_RATE";
  }
  if (/\b(wicket|wickets|out|fallen|dismissed|fall\s*of)\b/.test(q)) {
    return "WICKETS";
  }
  if (/\b(current\s*bowler|who\s*is\s*bowling|bowling\s*now|bowler\s*now|bowler)\b/.test(q)) {
    return "CURRENT_BOWLER";
  }
  if (/\b(last\s*ball|previous\s*ball|latest\s*ball|recent\s*ball|what\s*just\s*happened)\b/.test(q)) {
    return "LAST_BALL";
  }
  if (/\b(partnership|stand|together)\b/.test(q)) {
    return "PARTNERSHIP";
  }
  if (/\b(extra|extras|wide|wides|no[\s-]*ball|bye|leg\s*bye)\b/.test(q)) {
    return "EXTRAS";
  }
  if (/\b(batting|batters|crease|striker|non[\s-]*striker|who\s*is\s*batting)\b/.test(q)) {
    return "CURRENT_BATTERS";
  }
  if (/\b(score|summary|status|update|overs|innings|match|result|winner|won)\b/.test(q)) {
    return "SCORE";
  }

  return "UNSUPPORTED";
}

interface GroundedFacts {
  intent: QuestionIntent;
  deterministicAnswer: string;
  facts: Record<string, unknown>;
  requiredNumbers: number[];
}

function buildGroundedFacts(
  intent: QuestionIntent,
  scorecard: NonNullable<Awaited<ReturnType<typeof getMatchScorecard>>>
): GroundedFacts {
  const activeInnings =
    scorecard.innings.find((i) => i.inningsNumber === scorecard.currentInnings) ??
    scorecard.innings[scorecard.innings.length - 1];

  if (!activeInnings || activeInnings.legalBalls === 0 && scorecard.lastSeq === 0 && intent !== "MATCH_STATUS" && intent !== "SCORE") {
    return {
      intent,
      deterministicAnswer: `No deliveries have been bowled yet in ${scorecard.title}. That statistic is not available in the current match data.`,
      facts: { matchTitle: scorecard.title, status: scorecard.status, ballsBowled: 0 },
      requiredNumbers: [],
    };
  }

  if (intent === "UNSUPPORTED") {
    return {
      intent,
      deterministicAnswer:
        "I can only answer questions using the stored match data for this game (score, top scorer, current bowler, run rate, wickets, partnership, extras, target, or last ball). That information is unavailable in the current match data.",
      facts: { supported: false },
      requiredNumbers: [],
    };
  }

  const allBatters = scorecard.innings.flatMap((inn) =>
    inn.batting.map((b) => ({ ...b, teamShort: inn.battingTeam.shortName, innings: inn.inningsNumber }))
  );
  const allBowlers = scorecard.innings.flatMap((inn) =>
    inn.bowling.map((b) => ({ ...b, teamShort: inn.bowlingTeam.shortName, innings: inn.inningsNumber }))
  );

  switch (intent) {
    case "TOP_SCORER": {
      const sorted = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
      const top = sorted[0];
      if (!top) {
        return {
          intent,
          deterministicAnswer: "No batter has scored runs yet in the current match data.",
          facts: { topScorer: null },
          requiredNumbers: [],
        };
      }
      const fourWord = top.fours === 1 ? "four" : "fours";
      const sixWord = top.sixes === 1 ? "six" : "sixes";
      return {
        intent,
        deterministicAnswer: `${top.name} (${top.teamShort}) is the top scorer with ${top.runs} ${top.runs === 1 ? "run" : "runs"} off ${top.balls} ${top.balls === 1 ? "ball" : "balls"} (${top.fours} ${fourWord}, ${top.sixes} ${sixWord}, SR ${top.strikeRate}).`,
        facts: { name: top.name, team: top.teamShort, runs: top.runs, balls: top.balls, fours: top.fours, sixes: top.sixes, strikeRate: top.strikeRate },
        requiredNumbers: [top.runs, top.balls],
      };
    }

    case "BEST_BOWLER": {
      const sorted = [...allBowlers].sort(
        (a, b) => b.wickets - a.wickets || a.economy - b.economy || a.runs - b.runs
      );
      const best = sorted[0];
      if (!best) {
        return {
          intent,
          deterministicAnswer: "No bowling figures are recorded yet in the current match data.",
          facts: { bestBowler: null },
          requiredNumbers: [],
        };
      }
      return {
        intent,
        deterministicAnswer: `${best.name} (${best.teamShort}) leads the bowling with ${best.wickets}/${best.runs} in ${best.overs} overs (economy ${best.economy}).`,
        facts: { name: best.name, team: best.teamShort, wickets: best.wickets, runs: best.runs, overs: best.overs, economy: best.economy },
        requiredNumbers: [best.wickets, best.runs],
      };
    }

    case "RUNS_NEEDED": {
      if (activeInnings.targetRuns === null) {
        return {
          intent,
          deterministicAnswer: `This match is currently in innings ${activeInnings.inningsNumber} (${activeInnings.battingTeam.shortName} ${activeInnings.totalRuns}/${activeInnings.wickets} in ${activeInnings.overs} overs), so a target has not been set yet.`,
          facts: { innings: activeInnings.inningsNumber, totalRuns: activeInnings.totalRuns, targetSet: false },
          requiredNumbers: [activeInnings.totalRuns],
        };
      }
      const runsNeeded = Math.max(0, activeInnings.targetRuns - activeInnings.totalRuns);
      const ballsRemaining = Math.max(0, scorecard.totalOvers * 6 - activeInnings.legalBalls);
      const rrr = calculateRequiredRunRate(
        activeInnings.targetRuns,
        activeInnings.totalRuns,
        activeInnings.legalBalls,
        scorecard.totalOvers
      );
      if (runsNeeded === 0) {
        return {
          intent,
          deterministicAnswer: `${activeInnings.battingTeam.shortName} has already reached the target of ${activeInnings.targetRuns}. ${scorecard.resultText ?? "Match completed."}`,
          facts: { target: activeInnings.targetRuns, runsNeeded: 0 },
          requiredNumbers: [activeInnings.targetRuns],
        };
      }
      return {
        intent,
        deterministicAnswer: `${activeInnings.battingTeam.shortName} needs ${runsNeeded} runs from ${ballsRemaining} balls to chase ${activeInnings.targetRuns}${rrr !== null ? ` (required run rate ${rrr})` : ""}.`,
        facts: { team: activeInnings.battingTeam.shortName, target: activeInnings.targetRuns, runsNeeded, ballsRemaining, requiredRunRate: rrr },
        requiredNumbers: [runsNeeded, ballsRemaining],
      };
    }

    case "RUN_RATE": {
      const crr = calculateRunRate(activeInnings.totalRuns, activeInnings.legalBalls);
      const rrr = calculateRequiredRunRate(
        activeInnings.targetRuns,
        activeInnings.totalRuns,
        activeInnings.legalBalls,
        scorecard.totalOvers
      );
      const answer =
        rrr !== null
          ? `The current run rate is ${crr} (${activeInnings.battingTeam.shortName} ${activeInnings.totalRuns}/${activeInnings.wickets} in ${activeInnings.overs} overs), and the required run rate is ${rrr}.`
          : `The current run rate is ${crr} (${activeInnings.battingTeam.shortName} ${activeInnings.totalRuns}/${activeInnings.wickets} in ${activeInnings.overs} overs).`;
      return {
        intent,
        deterministicAnswer: answer,
        facts: { crr, rrr, runs: activeInnings.totalRuns, wickets: activeInnings.wickets, overs: activeInnings.overs },
        requiredNumbers: [crr],
      };
    }

    case "WICKETS": {
      const totalWickets = activeInnings.wickets;
      const lastWicket = activeInnings.fallOfWickets[activeInnings.fallOfWickets.length - 1];
      const suffix = lastWicket
        ? ` Most recent wicket: #${lastWicket.wicketNumber} fell at ${lastWicket.score} (${lastWicket.overs} ov, ${lastWicket.dismissalType.toLowerCase().replace("_", " ")}).`
        : "";
      return {
        intent,
        deterministicAnswer: `${activeInnings.battingTeam.shortName} has lost ${totalWickets} wicket${totalWickets === 1 ? "" : "s"} in innings ${activeInnings.inningsNumber} (score ${activeInnings.totalRuns}/${totalWickets}).${suffix}`,
        facts: { team: activeInnings.battingTeam.shortName, innings: activeInnings.inningsNumber, wickets: totalWickets, lastWicket: lastWicket ?? null },
        requiredNumbers: [totalWickets],
      };
    }

    case "CURRENT_BOWLER": {
      const bowler = activeInnings.currentBowler;
      if (!bowler) {
        return {
          intent,
          deterministicAnswer: "No active bowler is listed right now in the match data.",
          facts: { currentBowler: null },
          requiredNumbers: [],
        };
      }
      const figure = activeInnings.bowling.find((b) => b.playerId === bowler.id);
      const figText = figure
        ? ` with figures ${figure.wickets}/${figure.runs} in ${figure.overs} overs (economy ${figure.economy})`
        : "";
      return {
        intent,
        deterministicAnswer: `The current bowler is ${bowler.name}${figText}.`,
        facts: { name: bowler.name, figures: figure ?? null },
        requiredNumbers: figure ? [figure.wickets, figure.runs] : [],
      };
    }

    case "LAST_BALL": {
      const lastBall = scorecard.recentBalls[0];
      if (!lastBall) {
        return {
          intent,
          deterministicAnswer: "No deliveries have been recorded yet in this match.",
          facts: { lastBall: null },
          requiredNumbers: [],
        };
      }
      const desc =
        lastBall.commentary ??
        `Over ${lastBall.overLabel}: ${lastBall.bowlerName} to ${lastBall.strikerName}, outcome ${lastBall.outcomeCode} (${lastBall.runsTotal} run${lastBall.runsTotal === 1 ? "" : "s"}).`;
      return {
        intent,
        deterministicAnswer: `Last ball (seq #${lastBall.seq}, ${lastBall.overLabel}): ${desc}`,
        facts: { seq: lastBall.seq, overLabel: lastBall.overLabel, bowler: lastBall.bowlerName, striker: lastBall.strikerName, outcomeCode: lastBall.outcomeCode, runsTotal: lastBall.runsTotal },
        requiredNumbers: [lastBall.runsTotal],
      };
    }

    case "PARTNERSHIP": {
      const striker = activeInnings.striker?.name ?? "Batter 1";
      const nonStriker = activeInnings.nonStriker?.name ?? "Batter 2";
      return {
        intent,
        deterministicAnswer: `The current partnership between ${striker} and ${nonStriker} is ${activeInnings.partnershipRuns} runs off ${activeInnings.partnershipBalls} balls.`,
        facts: { striker, nonStriker, runs: activeInnings.partnershipRuns, balls: activeInnings.partnershipBalls },
        requiredNumbers: [activeInnings.partnershipRuns, activeInnings.partnershipBalls],
      };
    }

    case "EXTRAS": {
      const e = activeInnings.extras;
      return {
        intent,
        deterministicAnswer: `${activeInnings.battingTeam.shortName} has ${e.total} extras in innings ${activeInnings.inningsNumber}: ${e.wides} wides, ${e.noBalls} no-balls, ${e.byes} byes, and ${e.legByes} leg byes.`,
        facts: e,
        requiredNumbers: [e.total],
      };
    }

    case "CURRENT_BATTERS": {
      const s = activeInnings.striker
        ? activeInnings.batting.find((b) => b.playerId === activeInnings.striker!.id)
        : null;
      const ns = activeInnings.nonStriker
        ? activeInnings.batting.find((b) => b.playerId === activeInnings.nonStriker!.id)
        : null;
      const sText = activeInnings.striker
        ? `${activeInnings.striker.name}* (${s?.runs ?? 0} off ${s?.balls ?? 0})`
        : "N/A";
      const nsText = activeInnings.nonStriker
        ? `${activeInnings.nonStriker.name} (${ns?.runs ?? 0} off ${ns?.balls ?? 0})`
        : "N/A";
      return {
        intent,
        deterministicAnswer: `At the crease for ${activeInnings.battingTeam.shortName}: ${sText} and ${nsText}.`,
        facts: { striker: sText, nonStriker: nsText },
        requiredNumbers: [],
      };
    }

    case "SCORE":
    case "MATCH_STATUS":
    default: {
      const oversStr = formatOvers(activeInnings.legalBalls);
      const resultSuffix = scorecard.resultText ? ` Result: ${scorecard.resultText}` : "";
      const targetSuffix =
        activeInnings.targetRuns !== null
          ? ` Target: ${activeInnings.targetRuns}.`
          : "";
      return {
        intent,
        deterministicAnswer: `${scorecard.title} (${scorecard.status}): ${activeInnings.battingTeam.shortName} ${activeInnings.totalRuns}/${activeInnings.wickets} in ${oversStr} overs (CRR ${activeInnings.runRate}).${targetSuffix}${resultSuffix}`,
        facts: {
          title: scorecard.title,
          status: scorecard.status,
          team: activeInnings.battingTeam.shortName,
          runs: activeInnings.totalRuns,
          wickets: activeInnings.wickets,
          overs: oversStr,
          runRate: activeInnings.runRate,
          target: activeInnings.targetRuns,
          resultText: scorecard.resultText,
        },
        requiredNumbers: [activeInnings.totalRuns, activeInnings.wickets],
      };
    }
  }
}

/**
 * Fact validator: ensures every required numerical fact computed from PostgreSQL
 * appears intact in the LLM-generated text; otherwise returns the verified deterministic answer.
 */
export function validateAnswerAgainstFacts(
  llmAnswer: string,
  requiredNumbers: number[],
  fallbackDeterministic: string
): string {
  const cleaned = llmAnswer.replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.length > 500) return fallbackDeterministic;

  for (const num of requiredNumbers) {
    const token = String(num);
    if (!cleaned.includes(token)) {
      return fallbackDeterministic;
    }
  }
  return cleaned;
}

export interface AskMatchResult {
  answer: string;
  intent: QuestionIntent;
  provider: "gemini" | "deterministic";
  facts: Record<string, unknown>;
}

/**
 * Full Grounded Ask-the-Match Pipeline:
 * Question -> Intent Classification -> Structured DB Query -> Verified Facts
 * -> LLM Response Generation -> Numerical Fact Validation -> Final Answer
 */
export async function answerMatchQuestion(
  matchId: string,
  rawQuestion: string,
  userId?: string
): Promise<AskMatchResult> {
  const question = sanitizePlainText(rawQuestion, 300);
  const scorecard = await getMatchScorecard(matchId);
  if (!scorecard) {
    return {
      answer: "Match not found in the database.",
      intent: "UNSUPPORTED",
      provider: "deterministic",
      facts: {},
    };
  }

  const intent = classifyQuestion(question);
  const grounded = buildGroundedFacts(intent, scorecard);

  let finalAnswer = grounded.deterministicAnswer;
  let usedProvider: "gemini" | "deterministic" = "deterministic";

  const ai = getAIProvider();
  if (intent !== "UNSUPPORTED" && ai.isConfigured()) {
    const prompt = [
      "Answer the cricket fan's question in 1-2 concise sentences using ONLY the verified database facts JSON below.",
      "Do NOT alter any number, add external trivia, or speculate.",
      `Question: ${question}`,
      `VerifiedFacts: ${JSON.stringify(grounded.facts)}`,
      `ReferenceAnswer: ${grounded.deterministicAnswer}`,
    ].join("\n");

    const llmText = await ai.generateText({
      systemInstruction:
        "You are Krikbuzz Live Match AI. Rephrase the verified facts naturally without modifying any number or inventing details.",
      prompt,
      temperature: 0.15,
      maxOutputTokens: 160,
      timeoutMs: 6500,
    });

    if (llmText) {
      const validated = validateAnswerAgainstFacts(
        llmText,
        grounded.requiredNumbers,
        grounded.deterministicAnswer
      );
      finalAnswer = validated;
      usedProvider = validated === grounded.deterministicAnswer ? "deterministic" : "gemini";
    }
  }

  // Persist AI conversation history (best-effort, never fails response)
  try {
    const convo = await prisma.aIConversation.create({
      data: {
        matchId,
        userId: userId ?? null,
        messages: {
          create: [
            { role: "USER", content: question, intent, provider: "user" },
            {
              role: "ASSISTANT",
              content: finalAnswer,
              intent,
              provider: usedProvider,
              factsUsedJson: grounded.facts as never,
            },
          ],
        },
      },
    });
    if (userId && convo.id) {
      await prisma.userStatistics.upsert({
        where: { userId },
        create: { userId, aiQuestionsAsked: 1 },
        update: { aiQuestionsAsked: { increment: 1 } },
      });
    }
  } catch {
    // Do not fail the API contract if history logging hiccups
  }

  return {
    answer: finalAnswer,
    intent,
    provider: usedProvider,
    facts: grounded.facts,
  };
}

import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  buildFallbackCommentary,
  generateBallCommentary,
  isPriorityCommentaryEvent,
  resetCommentaryAIState,
  type CommentaryBallContext,
} from "./commentary.js";
import { deterministicModerateMessage } from "./moderation.js";
import { classifyQuestion, validateAnswerAgainstFacts } from "./askMatch.js";
import { generateInningsSummary, resetSummaryCache } from "./inningsSummary.js";
import { setAIProvider, type AIProvider } from "./provider.js";

const mockScorecard = {
  id: "demo",
  cycleNumber: 2,
  currentInnings: 1,
  innings: [
    {
      inningsNumber: 1,
      status: "LIVE",
      battingTeam: { name: "Bengaluru Blazers", shortName: "BLR" },
      bowlingTeam: { name: "Mumbai Mavericks", shortName: "MUM" },
      totalRuns: 44,
      wickets: 1,
      legalBalls: 18,
      overs: "3.0",
      runRate: 14.67,
      extras: { total: 2, wides: 2, noBalls: 0, byes: 0, legByes: 0 },
      batting: [
        { name: "Viraj Sharma", runs: 28, balls: 11, fours: 3, sixes: 2, strikeRate: 254.5 },
      ],
      bowling: [
        { name: "Arjun Rathore", wickets: 1, runs: 14, overs: "2.0", economy: 7.0 },
      ],
    },
  ],
};

vi.mock("../matchService.js", () => ({
  getMatchScorecard: vi.fn(async () => mockScorecard),
}));

const baseBall: CommentaryBallContext = {
  ballId: "b1",
  matchId: "demo",
  seq: 1,
  inningsNumber: 1,
  overLabel: "1.4",
  strikerName: "Rohan Verma",
  bowlerName: "Deepak Reddy",
  runsBat: 6,
  runsExtra: 0,
  runsTotal: 6,
  extraType: "NONE",
  isBoundaryFour: false,
  isBoundarySix: true,
  isWicket: false,
  wicketType: null,
  dismissedPlayerName: null,
  scoreAfterRuns: 24,
  scoreAfterWickets: 1,
  battingTeamShort: "MUM",
};

describe("AI Services — Grounding, Moderation & Fallbacks", () => {
  beforeEach(() => {
    resetCommentaryAIState();
    resetSummaryCache();
    mockScorecard.cycleNumber = 2;
    mockScorecard.innings[0].totalRuns = 44;
    mockScorecard.innings[0].legalBalls = 18;
    mockScorecard.innings[0].status = "LIVE";
  });

  it("generates accurate deterministic commentary for wickets, sixes, fours, and extras", () => {
    expect(buildFallbackCommentary(baseBall)).toContain("SIX");
    expect(buildFallbackCommentary(baseBall)).toContain("MUM 24/1");

    const wicket = buildFallbackCommentary({
      ...baseBall,
      runsBat: 0,
      runsTotal: 0,
      isBoundarySix: false,
      isWicket: true,
      wicketType: "BOWLED",
      dismissedPlayerName: "Rohan Verma",
    });
    expect(wicket).toContain("WICKET");
    expect(wicket).toContain("bowled");

    const wide = buildFallbackCommentary({
      ...baseBall,
      runsBat: 0,
      runsExtra: 1,
      runsTotal: 1,
      extraType: "WIDE",
      isBoundarySix: false,
    });
    expect(wide).toContain("Wide");
  });

  it("prioritizes wickets, boundaries, end of over, and milestones over routine deliveries", () => {
    expect(isPriorityCommentaryEvent(baseBall)).toBe(true); // SIX
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, isBoundaryFour: true, runsBat: 4, runsTotal: 4 })).toBe(true);
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, isWicket: true, runsBat: 0, runsTotal: 0 })).toBe(true);
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, overLabel: "2.6", runsBat: 1, runsTotal: 1 })).toBe(true);
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, runsBat: 2, runsTotal: 2, scoreAfterRuns: 51 })).toBe(true);

    // Non-priority routine deliveries must NOT trigger Gemini
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, runsBat: 0, runsTotal: 0, overLabel: "2.1", scoreAfterRuns: 24 })).toBe(false);
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, runsBat: 1, runsTotal: 1, overLabel: "2.2", scoreAfterRuns: 25 })).toBe(false);
    expect(isPriorityCommentaryEvent({ ...baseBall, isBoundarySix: false, runsBat: 0, runsExtra: 1, runsTotal: 1, extraType: "WIDE", overLabel: "2.3", scoreAfterRuns: 26 })).toBe(false);
  });

  it("throttles AI commentary, caches by match/ballId, and reports truthful source metadata", async () => {
    const generateText = vi.fn(async () => "Massive strike over mid-wicket from Rohan Verma!");
    const fakeProvider: AIProvider = {
      name: "gemini",
      isConfigured: () => true,
      generateText,
    };
    setAIProvider(fakeProvider);

    // Non-priority dot ball -> zero AI calls, truthful fallback source
    const dotRes = await generateBallCommentary(
      { ...baseBall, ballId: "dot-1", isBoundarySix: false, runsBat: 0, runsTotal: 0, overLabel: "1.1" },
      { now: 100_000, minIntervalMs: 12_000 }
    );
    expect(dotRes.source).toBe("fallback");
    expect(generateText).not.toHaveBeenCalled();

    // Priority SIX -> calls Gemini once
    const sixRes = await generateBallCommentary(
      { ...baseBall, ballId: "six-1" },
      { now: 100_000, minIntervalMs: 12_000 }
    );
    expect(sixRes.source).toBe("gemini");
    expect(sixRes.text).toContain("Rohan Verma");
    expect(generateText).toHaveBeenCalledTimes(1);

    // Re-running same ballId returns cached result without calling Gemini again
    const cachedSix = await generateBallCommentary(
      { ...baseBall, ballId: "six-1" },
      { now: 200_000, minIntervalMs: 12_000 }
    );
    expect(cachedSix).toEqual(sixRes);
    expect(generateText).toHaveBeenCalledTimes(1);

    // Another priority event within throttle window uses fallback
    const throttled = await generateBallCommentary(
      { ...baseBall, ballId: "four-1", isBoundarySix: false, isBoundaryFour: true, runsBat: 4, runsTotal: 4 },
      { now: 105_000, minIntervalMs: 12_000 }
    );
    expect(throttled.source).toBe("fallback");
    expect(generateText).toHaveBeenCalledTimes(1);

    // Provider failure falls back cleanly with truthful source
    generateText.mockResolvedValueOnce(null as never);
    const failedAi = await generateBallCommentary(
      { ...baseBall, ballId: "wkt-1", isBoundarySix: false, isWicket: true, runsBat: 0, runsTotal: 0 },
      { now: 120_000, minIntervalMs: 12_000 }
    );
    expect(failedAi.source).toBe("fallback");
    expect(failedAi.text).toContain("WICKET");
  });

  it("caches innings summaries, throttles regeneration, and reports truthful provider metadata", async () => {
    const generateText = vi.fn(async () =>
      JSON.stringify([
        "BLR reached 44/1 in 3.0 overs at 14.67.",
        "Viraj Sharma scored 28 off 11 balls.",
        "Arjun Rathore took 1/14 in 2.0 overs.",
      ])
    );
    setAIProvider({ name: "gemini", isConfigured: () => true, generateText });

    const first = await generateInningsSummary("demo", 1, { now: 1_000_000, minIntervalMs: 30_000 });
    expect(first?.provider).toBe("gemini");
    expect(first?.highlights).toHaveLength(3);
    expect(generateText).toHaveBeenCalledTimes(1);

    // Same match state -> served from cache (0 extra AI calls)
    const cached = await generateInningsSummary("demo", 1, { now: 1_005_000, minIntervalMs: 30_000 });
    expect(cached).toEqual(first);
    expect(generateText).toHaveBeenCalledTimes(1);

    // Minor progression (+1 ball within 30s) -> deterministic without hitting Gemini
    mockScorecard.innings[0].totalRuns = 45;
    mockScorecard.innings[0].legalBalls = 19;
    const minor = await generateInningsSummary("demo", 1, { now: 1_010_000, minIntervalMs: 30_000 });
    expect(minor?.provider).toBe("deterministic");
    expect(generateText).toHaveBeenCalledTimes(1);

    // Meaningful progression (+6 balls & >=30s later) -> regenerates with Gemini
    mockScorecard.innings[0].totalRuns = 56;
    mockScorecard.innings[0].legalBalls = 24;
    const regen = await generateInningsSummary("demo", 1, { now: 1_040_000, minIntervalMs: 30_000 });
    expect(regen?.provider).toBe("gemini");
    expect(generateText).toHaveBeenCalledTimes(2);
  });

  it("blocks profanity, threats, hate speech, obfuscations, and spam in fallback moderation", () => {
    expect(deterministicModerateMessage("What an incredible six!").allowed).toBe(true);
    expect(deterministicModerateMessage("Tough over for the bowler").allowed).toBe(true);

    expect(deterministicModerateMessage("You are a fucking idiot").allowed).toBe(false);
    expect(deterministicModerateMessage("f**k this match").allowed).toBe(false);
    expect(deterministicModerateMessage("kill yourself loser").allowed).toBe(false);
    expect(deterministicModerateMessage("click here to win free crypto!").allowed).toBe(false);
    expect(deterministicModerateMessage("aaaaaaaaaaaaaaaaaa").allowed).toBe(false);
  });

  it("classifies match questions accurately and refuses unsupported questions", () => {
    expect(classifyQuestion("Who is the top scorer?")).toBe("TOP_SCORER");
    expect(classifyQuestion("How many runs does the team need?")).toBe("RUNS_NEEDED");
    expect(classifyQuestion("What is the current run rate?")).toBe("RUN_RATE");
    expect(classifyQuestion("How many wickets have fallen?")).toBe("WICKETS");
    expect(classifyQuestion("Who is the current bowler?")).toBe("CURRENT_BOWLER");
    expect(classifyQuestion("What was the last ball?")).toBe("LAST_BALL");
    expect(classifyQuestion("What is the current partnership?")).toBe("PARTNERSHIP");
    expect(classifyQuestion("What is the weather tomorrow?")).toBe("UNSUPPORTED");
    expect(classifyQuestion("Predict who will win this match")).toBe("UNSUPPORTED");
  });

  it("rejects LLM output that omits or alters verified database numbers", () => {
    const fallback = "Rohan Verma (MUM) is the top scorer with 42 runs off 25 balls.";
    expect(
      validateAnswerAgainstFacts(
        "Rohan Verma leads the batting with 99 runs off 25 balls.",
        [42, 25],
        fallback
      )
    ).toBe(fallback);

    expect(
      validateAnswerAgainstFacts(
        "Rohan Verma leads MUM with 42 runs from just 25 balls.",
        [42, 25],
        fallback
      )
    ).toBe("Rohan Verma leads MUM with 42 runs from just 25 balls.");
  });
});

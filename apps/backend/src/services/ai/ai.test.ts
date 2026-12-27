import { describe, expect, it } from "vitest";
import { buildFallbackCommentary } from "./commentary.js";
import { deterministicModerateMessage } from "./moderation.js";
import { classifyQuestion, validateAnswerAgainstFacts } from "./askMatch.js";

describe("AI Services — Grounding, Moderation & Fallbacks", () => {
  it("generates accurate deterministic commentary for wickets, sixes, fours, and extras", () => {
    const base = {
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

    expect(buildFallbackCommentary(base)).toContain("SIX");
    expect(buildFallbackCommentary(base)).toContain("MUM 24/1");

    const wicket = buildFallbackCommentary({
      ...base,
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
      ...base,
      runsBat: 0,
      runsExtra: 1,
      runsTotal: 1,
      extraType: "WIDE",
      isBoundarySix: false,
    });
    expect(wide).toContain("Wide");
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

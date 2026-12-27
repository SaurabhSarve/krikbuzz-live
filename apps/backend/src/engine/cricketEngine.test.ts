import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  calculateEconomy,
  calculateRequiredRunRate,
  calculateRunRate,
  calculateStrikeRate,
  formatOvers,
  runsToBucket,
  scorePrediction,
  type InningsStateSnapshot,
} from "./cricketEngine.js";

function createInitialState(overrides: Partial<InningsStateSnapshot> = {}): InningsStateSnapshot {
  const batters = Array.from({ length: 11 }, (_, i) => `bat-${i + 1}`);
  const bowlers = ["bowl-1", "bowl-2", "bowl-3", "bowl-4", "bowl-5"];
  return {
    inningsNumber: 1,
    totalOversLimit: 20,
    totalRuns: 0,
    wickets: 0,
    legalBalls: 0,
    extrasTotal: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    targetRuns: null,
    strikerId: batters[0],
    nonStrikerId: batters[1],
    currentBowlerId: bowlers[0],
    partnershipRuns: 0,
    partnershipBalls: 0,
    fallOfWickets: [],
    battingOrderIds: batters,
    nextBatterIndex: 2,
    bowlingRotationIds: bowlers,
    status: "LIVE",
    ...overrides,
  };
}

describe("Cricket Scoring Engine", () => {
  it("handles dot ball, single, two, three, four, and six correctly", () => {
    let state = createInitialState();

    // Dot ball
    let res = applyDelivery(state, { runsBat: 0, extraType: "NONE" });
    expect(res.isLegal).toBe(true);
    expect(res.runsTotal).toBe(0);
    expect(res.overLabel).toBe("0.1");
    expect(res.nextState.strikerId).toBe("bat-1");
    state = res.nextState;

    // Single rotates strike
    res = applyDelivery(state, { runsBat: 1, extraType: "NONE" });
    expect(res.runsTotal).toBe(1);
    expect(res.nextState.strikerId).toBe("bat-2");
    expect(res.nextState.nonStrikerId).toBe("bat-1");
    state = res.nextState;

    // Two keeps strike
    res = applyDelivery(state, { runsBat: 2, extraType: "NONE" });
    expect(res.runsTotal).toBe(2);
    expect(res.nextState.strikerId).toBe("bat-2");
    state = res.nextState;

    // Three rotates strike back
    res = applyDelivery(state, { runsBat: 3, extraType: "NONE" });
    expect(res.runsTotal).toBe(3);
    expect(res.nextState.strikerId).toBe("bat-1");
    state = res.nextState;

    // Four sets boundary flag
    res = applyDelivery(state, { runsBat: 4, extraType: "NONE" });
    expect(res.isBoundaryFour).toBe(true);
    expect(res.isBoundarySix).toBe(false);
    expect(res.nextState.totalRuns).toBe(10);
    expect(res.nextState.strikerId).toBe("bat-1");
    state = res.nextState;

    // Six finishes over 0 -> rotates strike AND switches bowler
    res = applyDelivery(state, { runsBat: 6, extraType: "NONE" });
    expect(res.isBoundarySix).toBe(true);
    expect(res.overCompleted).toBe(true);
    expect(res.overLabel).toBe("1.0");
    expect(res.nextState.totalRuns).toBe(16);
    expect(res.nextState.legalBalls).toBe(6);
    expect(res.nextState.strikerId).toBe("bat-2");
    expect(res.nextState.currentBowlerId).not.toBe("bowl-1");
  });

  it("does not count wides or no-balls as legal deliveries", () => {
    let state = createInitialState();

    const wd = applyDelivery(state, { runsBat: 0, extraType: "WIDE", runsExtra: 1 });
    expect(wd.isLegal).toBe(false);
    expect(wd.runsBat).toBe(0);
    expect(wd.runsExtra).toBe(1);
    expect(wd.runsTotal).toBe(1);
    expect(wd.bowlerRunsConceded).toBe(1);
    expect(wd.nextState.legalBalls).toBe(0);
    expect(wd.nextState.wides).toBe(1);
    expect(wd.nextState.strikerId).toBe("bat-1");
    state = wd.nextState;

    // Wide with 1 run taken rotates strike
    const wd2 = applyDelivery(state, { runsBat: 0, extraType: "WIDE", runsExtra: 2 });
    expect(wd2.isLegal).toBe(false);
    expect(wd2.nextState.strikerId).toBe("bat-2");
    state = wd2.nextState;

    // No-ball + four off the bat
    const nb = applyDelivery(state, { runsBat: 4, extraType: "NO_BALL", runsExtra: 1 });
    expect(nb.isLegal).toBe(false);
    expect(nb.runsBat).toBe(4);
    expect(nb.runsExtra).toBe(1);
    expect(nb.runsTotal).toBe(5);
    expect(nb.isBoundaryFour).toBe(true);
    expect(nb.bowlerRunsConceded).toBe(5);
    expect(nb.nextState.legalBalls).toBe(0);
    expect(nb.nextState.noBalls).toBe(1);
    expect(nb.nextState.totalRuns).toBe(8);
  });

  it("counts byes and leg byes as legal balls and excludes them from bowler runs", () => {
    let state = createInitialState();

    const bye = applyDelivery(state, { runsBat: 0, extraType: "BYE", runsExtra: 1 });
    expect(bye.isLegal).toBe(true);
    expect(bye.runsBat).toBe(0);
    expect(bye.runsExtra).toBe(1);
    expect(bye.bowlerRunsConceded).toBe(0);
    expect(bye.nextState.legalBalls).toBe(1);
    expect(bye.nextState.byes).toBe(1);
    expect(bye.nextState.strikerId).toBe("bat-2"); // odd bye rotates strike
    state = bye.nextState;

    const lb = applyDelivery(state, { runsBat: 0, extraType: "LEG_BYE", runsExtra: 2 });
    expect(lb.isLegal).toBe(true);
    expect(lb.bowlerRunsConceded).toBe(0);
    expect(lb.nextState.legalBalls).toBe(2);
    expect(lb.nextState.legByes).toBe(2);
    expect(lb.nextState.strikerId).toBe("bat-2");
  });

  it("handles wickets, fall of wickets, partnership reset, and incoming batter", () => {
    let state = createInitialState({ partnershipRuns: 34, partnershipBalls: 18, totalRuns: 34, legalBalls: 18 });
    const bowled = applyDelivery(state, {
      runsBat: 0,
      extraType: "NONE",
      isWicket: true,
      wicketType: "BOWLED",
    });
    expect(bowled.isWicket).toBe(true);
    expect(bowled.creditedToBowlerWicket).toBe(true);
    expect(bowled.dismissedPlayerId).toBe("bat-1");
    expect(bowled.nextState.wickets).toBe(1);
    expect(bowled.nextState.partnershipRuns).toBe(0);
    expect(bowled.nextState.partnershipBalls).toBe(0);
    expect(bowled.nextState.strikerId).toBe("bat-3");
    expect(bowled.nextState.fallOfWickets).toHaveLength(1);
    expect(bowled.nextState.fallOfWickets[0].score).toBe(34);

    // Run out is NOT credited to bowler
    const runOut = applyDelivery(bowled.nextState, {
      runsBat: 1,
      extraType: "NONE",
      isWicket: true,
      wicketType: "RUN_OUT",
      dismissedRole: "NON_STRIKER",
    });
    expect(runOut.creditedToBowlerWicket).toBe(false);
    expect(runOut.dismissedPlayerId).toBe("bat-2");
  });

  it("restricts dismissal types on no-balls and wides", () => {
    const state = createInitialState();
    const nbW = applyDelivery(state, {
      runsBat: 0,
      extraType: "NO_BALL",
      isWicket: true,
      wicketType: "CAUGHT",
    });
    expect(nbW.wicketType).toBe("RUN_OUT");
    expect(nbW.creditedToBowlerWicket).toBe(false);

    const wdW = applyDelivery(state, {
      runsBat: 0,
      extraType: "WIDE",
      isWicket: true,
      wicketType: "BOWLED",
    });
    expect(wdW.wicketType).toBe("STUMPED");
    expect(wdW.creditedToBowlerWicket).toBe(true);
  });

  it("completes innings on all out, overs completion, and target reached", () => {
    const allOutState = createInitialState({ wickets: 9, legalBalls: 10 });
    const allOut = applyDelivery(allOutState, {
      runsBat: 0,
      extraType: "NONE",
      isWicket: true,
      wicketType: "LBW",
    });
    expect(allOut.inningsCompleted).toBe(true);
    expect(allOut.inningsEndReason).toBe("ALL_OUT");
    expect(allOut.matchCompleted).toBe(false);

    const endOversState = createInitialState({ inningsNumber: 2, totalOversLimit: 2, legalBalls: 11, targetRuns: 200 });
    const endOvers = applyDelivery(endOversState, { runsBat: 1, extraType: "NONE" });
    expect(endOvers.inningsCompleted).toBe(true);
    expect(endOvers.inningsEndReason).toBe("OVERS_COMPLETED");
    expect(endOvers.matchCompleted).toBe(true);

    const chaseState = createInitialState({ inningsNumber: 2, targetRuns: 150, totalRuns: 147, legalBalls: 90 });
    const chase = applyDelivery(chaseState, { runsBat: 4, extraType: "NONE" });
    expect(chase.targetReached).toBe(true);
    expect(chase.inningsCompleted).toBe(true);
    expect(chase.matchCompleted).toBe(true);
    expect(chase.inningsEndReason).toBe("TARGET_REACHED");
  });

  it("formats overs, rates, strike rates, economy, and prediction buckets accurately", () => {
    expect(formatOvers(0)).toBe("0.0");
    expect(formatOvers(5)).toBe("0.5");
    expect(formatOvers(6)).toBe("1.0");
    expect(formatOvers(119)).toBe("19.5");
    expect(calculateRunRate(45, 30)).toBe(9);
    expect(calculateRequiredRunRate(180, 120, 60, 20)).toBe(6);
    expect(calculateStrikeRate(45, 30)).toBe(150);
    expect(calculateEconomy(24, 18)).toBe(8);

    expect(runsToBucket(0)).toBe("LOW");
    expect(runsToBucket(5)).toBe("LOW");
    expect(runsToBucket(6)).toBe("MEDIUM");
    expect(runsToBucket(10)).toBe("MEDIUM");
    expect(runsToBucket(11)).toBe("HIGH");
    expect(runsToBucket(24)).toBe("HIGH");

    expect(scorePrediction("LOW", "LOW")).toEqual({ points: 10, outcome: "EXACT" });
    expect(scorePrediction("LOW", "MEDIUM")).toEqual({ points: 3, outcome: "ADJACENT" });
    expect(scorePrediction("LOW", "HIGH")).toEqual({ points: 0, outcome: "MISS" });
    expect(scorePrediction("HIGH", "MEDIUM")).toEqual({ points: 3, outcome: "ADJACENT" });
    expect(scorePrediction("HIGH", "LOW")).toEqual({ points: 0, outcome: "MISS" });
    expect(scorePrediction("HIGH", "HIGH")).toEqual({ points: 10, outcome: "EXACT" });
  });
});

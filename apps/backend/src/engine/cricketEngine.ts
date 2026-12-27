export type ExtraType = "NONE" | "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE";

export type WicketType =
  | "BOWLED"
  | "CAUGHT"
  | "LBW"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET";

export interface FallOfWicketEntry {
  wicketNumber: number;
  score: number;
  overs: string;
  playerId: string;
  dismissalType: WicketType;
}

export interface InningsStateSnapshot {
  inningsNumber: 1 | 2;
  totalOversLimit: number;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  extrasTotal: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  targetRuns: number | null;
  strikerId: string;
  nonStrikerId: string;
  currentBowlerId: string;
  partnershipRuns: number;
  partnershipBalls: number;
  fallOfWickets: FallOfWicketEntry[];
  battingOrderIds: string[]; // All 11 batting team players in batting order
  nextBatterIndex: number;   // Index in battingOrderIds of the next batter to come in
  bowlingRotationIds: string[]; // Bowlers available to bowl
  status: "NOT_STARTED" | "LIVE" | "COMPLETED";
}

export interface DeliveryInput {
  runsBat: number;
  extraType: ExtraType;
  runsExtra?: number; // Penalty/extra runs (default 1 for WIDE/NO_BALL, >=1 for BYE/LEG_BYE)
  isWicket?: boolean;
  wicketType?: WicketType;
  dismissedRole?: "STRIKER" | "NON_STRIKER";
  nextBowlerId?: string;
}

export interface ComputedBallOutcome {
  overNumber: number;      // 0-indexed over in which this ball occurred
  ballInOver: number;      // 1..6 for legal balls (current ball count in over)
  isLegal: boolean;
  overLabel: string;       // e.g. "0.1", "2.6", "3.0+"
  runsBat: number;
  runsExtra: number;
  runsTotal: number;
  bowlerRunsConceded: number;
  creditedToBowlerWicket: boolean;
  extraType: ExtraType;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWicket: boolean;
  wicketType: WicketType | null;
  dismissedPlayerId: string | null;
  outcomeCode: string;
  overCompleted: boolean;
  inningsCompleted: boolean;
  inningsEndReason:
    | "OVERS_COMPLETED"
    | "ALL_OUT"
    | "TARGET_REACHED"
    | null;
  targetReached: boolean;
  matchCompleted: boolean;
  nextState: InningsStateSnapshot;
}

export const BOWLER_CREDITED_WICKETS: ReadonlySet<WicketType> = new Set([
  "BOWLED",
  "CAUGHT",
  "LBW",
  "STUMPED",
  "HIT_WICKET",
]);

/**
 * Format completed overs strictly using base-6 cricket notation.
 * Example: 0 -> "0.0", 5 -> "0.5", 6 -> "1.0", 13 -> "2.1"
 */
export function formatOvers(legalBalls: number): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const balls = safeBalls % 6;
  return `${completedOvers}.${balls}`;
}

/**
 * Compute current run rate (runs per over).
 */
export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

/**
 * Compute required run rate when chasing a target.
 */
export function calculateRequiredRunRate(
  targetRuns: number | null,
  currentRuns: number,
  legalBalls: number,
  totalOversLimit: number
): number | null {
  if (targetRuns === null || targetRuns === undefined) return null;
  const remainingRuns = Math.max(0, targetRuns - currentRuns);
  if (remainingRuns === 0) return 0;
  const remainingBalls = Math.max(0, totalOversLimit * 6 - legalBalls);
  if (remainingBalls <= 0) return null;
  return Number(((remainingRuns * 6) / remainingBalls).toFixed(2));
}

/**
 * Compute batter strike rate (runs per 100 balls faced).
 */
export function calculateStrikeRate(runs: number, ballsFaced: number): number {
  if (ballsFaced <= 0) return 0;
  return Number(((runs * 100) / ballsFaced).toFixed(2));
}

/**
 * Compute bowler economy rate (runs conceded per over).
 */
export function calculateEconomy(runsConceded: number, legalBallsBowled: number): number {
  if (legalBallsBowled <= 0) return 0;
  return Number(((runsConceded * 6) / legalBallsBowled).toFixed(2));
}

/**
 * Compute a concise human-readable outcome pill label for UI & commentary.
 */
export function buildOutcomeCode(
  runsBat: number,
  runsExtra: number,
  extraType: ExtraType,
  isWicket: boolean
): string {
  if (isWicket && extraType === "WIDE") return "W+wd";
  if (isWicket && extraType === "NO_BALL") return "W+nb";
  if (isWicket && runsBat > 0) return `${runsBat}+W`;
  if (isWicket) return "W";

  switch (extraType) {
    case "WIDE":
      return runsExtra > 1 ? `${runsExtra}wd` : "wd";
    case "NO_BALL":
      return runsBat > 0 ? `${runsBat + runsExtra}nb` : runsExtra > 1 ? `${runsExtra}nb` : "nb";
    case "BYE":
      return `${runsExtra}b`;
    case "LEG_BYE":
      return `${runsExtra}lb`;
    default:
      return String(runsBat);
  }
}

/**
 * Pick the next bowler from the rotation, ensuring consecutive overs
 * are never bowled by the same bowler when >= 2 bowlers exist.
 */
export function pickNextBowler(
  rotationIds: string[],
  currentBowlerId: string,
  overNumberCompleted: number
): string {
  if (rotationIds.length === 0) return currentBowlerId;
  if (rotationIds.length === 1) return rotationIds[0];

  const startIdx = (overNumberCompleted + 1) % rotationIds.length;
  const candidate = rotationIds[startIdx];
  if (candidate !== currentBowlerId) return candidate;
  return rotationIds[(startIdx + 1) % rotationIds.length];
}

/**
 * Pure, authoritative cricket delivery application engine.
 * Never mutates the input state or delivery objects.
 */
export function applyDelivery(
  state: InningsStateSnapshot,
  input: DeliveryInput
): ComputedBallOutcome {
  if (state.status === "COMPLETED") {
    throw new Error("Cannot apply delivery to a completed innings");
  }

  const maxLegalBalls = state.totalOversLimit * 6;
  const extraType: ExtraType = input.extraType ?? "NONE";
  const runsBat =
    extraType === "WIDE" || extraType === "BYE" || extraType === "LEG_BYE"
      ? 0
      : Math.max(0, Math.floor(input.runsBat));

  let runsExtra = 0;
  let isLegal = true;

  switch (extraType) {
    case "WIDE":
      isLegal = false;
      runsExtra = Math.max(1, Math.floor(input.runsExtra ?? 1));
      break;
    case "NO_BALL":
      isLegal = false;
      runsExtra = Math.max(1, Math.floor(input.runsExtra ?? 1));
      break;
    case "BYE":
    case "LEG_BYE":
      isLegal = true;
      runsExtra = Math.max(1, Math.floor(input.runsExtra ?? (input.runsBat > 0 ? input.runsBat : 1)));
      break;
    case "NONE":
    default:
      isLegal = true;
      runsExtra = 0;
      break;
  }

  const runsTotal = runsBat + runsExtra;

  // Bowler concedes bat runs + wides + no-balls (never byes/leg-byes).
  const bowlerRunsConceded =
    extraType === "BYE" || extraType === "LEG_BYE" ? 0 : runsBat + runsExtra;

  // In cricket rules, wides and no-balls restrict certain dismissals.
  const requestedWicket = Boolean(input.isWicket);
  let isWicket = requestedWicket;
  let wicketType: WicketType | null = requestedWicket ? (input.wicketType ?? "CAUGHT") : null;

  if (isWicket && extraType === "NO_BALL" && wicketType !== "RUN_OUT") {
    // Only run out is valid off a no-ball in standard limited-overs cricket
    wicketType = "RUN_OUT";
  }
  if (isWicket && extraType === "WIDE" && wicketType !== "STUMPED" && wicketType !== "RUN_OUT") {
    wicketType = "STUMPED";
  }

  const creditedToBowlerWicket =
    isWicket && wicketType !== null && BOWLER_CREDITED_WICKETS.has(wicketType);

  const isBoundaryFour =
    runsBat === 4 && (extraType === "NONE" || extraType === "NO_BALL");
  const isBoundarySix =
    runsBat === 6 && (extraType === "NONE" || extraType === "NO_BALL");

  // Compute over & ball labels BEFORE incrementing legalBalls
  const overNumber = Math.floor(state.legalBalls / 6);
  const newLegalBalls = isLegal ? state.legalBalls + 1 : state.legalBalls;
  const ballInOver = isLegal ? ((state.legalBalls % 6) + 1) : (state.legalBalls % 6);
  const overLabel = isLegal
    ? formatOvers(newLegalBalls)
    : `${overNumber}.${ballInOver}`;

  // Update totals
  const totalRuns = state.totalRuns + runsTotal;
  const wickets = isWicket ? Math.min(10, state.wickets + 1) : state.wickets;
  const extrasTotal = state.extrasTotal + runsExtra;
  const wides = state.wides + (extraType === "WIDE" ? runsExtra : 0);
  const noBalls = state.noBalls + (extraType === "NO_BALL" ? runsExtra : 0);
  const byes = state.byes + (extraType === "BYE" ? runsExtra : 0);
  const legByes = state.legByes + (extraType === "LEG_BYE" ? runsExtra : 0);

  // Strike rotation due to runs ran (odd running totals swap strike).
  // For wide with additional running (e.g. runsExtra = 2 means 1 penalty + 1 ran).
  let runsForRotation = 0;
  if (extraType === "NONE") runsForRotation = runsBat;
  else if (extraType === "NO_BALL") runsForRotation = runsBat;
  else if (extraType === "BYE" || extraType === "LEG_BYE") runsForRotation = runsExtra;
  else if (extraType === "WIDE") runsForRotation = Math.max(0, runsExtra - 1);

  let strikerId = state.strikerId;
  let nonStrikerId = state.nonStrikerId;
  if (runsForRotation % 2 === 1) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
  }

  // Partnership & fall of wickets handling
  let partnershipRuns = state.partnershipRuns + runsTotal;
  let partnershipBalls = state.partnershipBalls + (isLegal ? 1 : 0);
  let dismissedPlayerId: string | null = null;
  let nextBatterIndex = state.nextBatterIndex;
  const fallOfWickets = [...state.fallOfWickets];

  if (isWicket) {
    const dismissedRole = input.dismissedRole ?? "STRIKER";
    dismissedPlayerId =
      dismissedRole === "NON_STRIKER" ? state.nonStrikerId : state.strikerId;

    fallOfWickets.push({
      wicketNumber: wickets,
      score: totalRuns,
      overs: overLabel,
      playerId: dismissedPlayerId,
      dismissalType: wicketType ?? "CAUGHT",
    });

    partnershipRuns = 0;
    partnershipBalls = 0;

    if (wickets < 10 && nextBatterIndex < state.battingOrderIds.length) {
      const incomingBatter = state.battingOrderIds[nextBatterIndex];
      nextBatterIndex += 1;
      if (strikerId === dismissedPlayerId) {
        strikerId = incomingBatter;
      } else {
        nonStrikerId = incomingBatter;
      }
    }
  }

  // End-of-over logic
  const overCompleted = isLegal && newLegalBalls % 6 === 0;
  const targetReached =
    state.targetRuns !== null && totalRuns >= state.targetRuns;
  const allOut = wickets >= 10;
  const oversCompleted = newLegalBalls >= maxLegalBalls;

  let inningsCompleted = false;
  let inningsEndReason: ComputedBallOutcome["inningsEndReason"] = null;
  let matchCompleted = false;

  if (targetReached) {
    inningsCompleted = true;
    inningsEndReason = "TARGET_REACHED";
    matchCompleted = true;
  } else if (allOut) {
    inningsCompleted = true;
    inningsEndReason = "ALL_OUT";
    matchCompleted = state.inningsNumber === 2;
  } else if (oversCompleted) {
    inningsCompleted = true;
    inningsEndReason = "OVERS_COMPLETED";
    matchCompleted = state.inningsNumber === 2;
  }

  // Rotate strike & bowler at the end of an over if innings continues
  let currentBowlerId = state.currentBowlerId;
  if (overCompleted && !inningsCompleted) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
    currentBowlerId =
      input.nextBowlerId ??
      pickNextBowler(state.bowlingRotationIds, state.currentBowlerId, overNumber);
  }

  const outcomeCode = buildOutcomeCode(runsBat, runsExtra, extraType, isWicket);

  return {
    overNumber,
    ballInOver,
    isLegal,
    overLabel,
    runsBat,
    runsExtra,
    runsTotal,
    bowlerRunsConceded,
    creditedToBowlerWicket,
    extraType,
    isBoundaryFour,
    isBoundarySix,
    isWicket,
    wicketType,
    dismissedPlayerId,
    outcomeCode,
    overCompleted,
    inningsCompleted,
    inningsEndReason,
    targetReached,
    matchCompleted,
    nextState: {
      ...state,
      totalRuns,
      wickets,
      legalBalls: newLegalBalls,
      extrasTotal,
      wides,
      noBalls,
      byes,
      legByes,
      strikerId,
      nonStrikerId,
      currentBowlerId,
      partnershipRuns,
      partnershipBalls,
      fallOfWickets,
      nextBatterIndex,
      status: inningsCompleted ? "COMPLETED" : "LIVE",
    },
  };
}

/**
 * Determine prediction bucket from the total runs conceded in a completed over.
 */
export function runsToBucket(runs: number): "LOW" | "MEDIUM" | "HIGH" {
  if (runs <= 5) return "LOW";
  if (runs <= 10) return "MEDIUM";
  return "HIGH";
}

export function bucketApiLabel(bucket: "LOW" | "MEDIUM" | "HIGH"): "0-5" | "6-10" | "11+" {
  switch (bucket) {
    case "LOW":
      return "0-5";
    case "MEDIUM":
      return "6-10";
    case "HIGH":
      return "11+";
  }
}

export function parseApiBucket(input: string): "LOW" | "MEDIUM" | "HIGH" | null {
  if (input === "0-5") return "LOW";
  if (input === "6-10") return "MEDIUM";
  if (input === "11+") return "HIGH";
  return null;
}

const BUCKET_ORDER: Record<"LOW" | "MEDIUM" | "HIGH", number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
};

/**
 * Score a prediction against the actual over runs bucket.
 * Exact: 10 pts | Adjacent: 3 pts | Otherwise: 0 pts
 */
export function scorePrediction(
  predicted: "LOW" | "MEDIUM" | "HIGH",
  actual: "LOW" | "MEDIUM" | "HIGH"
): { points: 10 | 3 | 0; outcome: "EXACT" | "ADJACENT" | "MISS" } {
  const distance = Math.abs(BUCKET_ORDER[predicted] - BUCKET_ORDER[actual]);
  if (distance === 0) return { points: 10, outcome: "EXACT" };
  if (distance === 1) return { points: 3, outcome: "ADJACENT" };
  return { points: 0, outcome: "MISS" };
}

/**
 * Weighted random delivery generator for realistic T20 simulation.
 */
export function generateSimulatedDelivery(
  state: InningsStateSnapshot,
  rng: () => number = Math.random
): DeliveryInput {
  const oversBowled = state.legalBalls / 6;
  const isDeathOvers = oversBowled >= Math.max(0, state.totalOversLimit - 5);
  const isPowerplay = oversBowled < 6;
  const r = rng();

  // Slight realistic T20 pacing with wickets, boundaries, extras, and dots
  if (r < 0.045) {
    const wtRoll = rng();
    const wicketType: WicketType =
      wtRoll < 0.45
        ? "CAUGHT"
        : wtRoll < 0.68
        ? "BOWLED"
        : wtRoll < 0.82
        ? "LBW"
        : wtRoll < 0.92
        ? "RUN_OUT"
        : "STUMPED";
    return {
      runsBat: 0,
      extraType: "NONE",
      isWicket: true,
      wicketType,
      dismissedRole: wicketType === "RUN_OUT" && rng() > 0.6 ? "NON_STRIKER" : "STRIKER",
    };
  }
  if (r < 0.085) {
    return { runsBat: 0, extraType: "WIDE", runsExtra: rng() > 0.85 ? 2 : 1 };
  }
  if (r < 0.105) {
    const nbBat = rng() < 0.25 ? 4 : rng() < 0.45 ? 1 : 0;
    return { runsBat: nbBat, extraType: "NO_BALL", runsExtra: 1 };
  }
  if (r < 0.13) {
    return {
      runsBat: 0,
      extraType: rng() < 0.5 ? "LEG_BYE" : "BYE",
      runsExtra: rng() < 0.8 ? 1 : 2,
    };
  }

  // Legal bat outcomes tuned by match phase
  const p = rng();
  const sixThresh = isDeathOvers ? 0.14 : isPowerplay ? 0.08 : 0.06;
  const fourThresh = sixThresh + (isPowerplay ? 0.18 : isDeathOvers ? 0.16 : 0.12);
  const threeThresh = fourThresh + 0.015;
  const twoThresh = threeThresh + 0.095;
  const oneThresh = twoThresh + 0.34;

  if (p < sixThresh) return { runsBat: 6, extraType: "NONE" };
  if (p < fourThresh) return { runsBat: 4, extraType: "NONE" };
  if (p < threeThresh) return { runsBat: 3, extraType: "NONE" };
  if (p < twoThresh) return { runsBat: 2, extraType: "NONE" };
  if (p < oneThresh) return { runsBat: 1, extraType: "NONE" };
  return { runsBat: 0, extraType: "NONE" };
}

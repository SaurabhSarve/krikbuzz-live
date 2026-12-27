import { prisma } from "../db/prisma.js";
import {
  applyDelivery,
  BOWLER_CREDITED_WICKETS,
  calculateEconomy,
  calculateRequiredRunRate,
  calculateRunRate,
  calculateStrikeRate,
  formatOvers,
  type DeliveryInput,
  type FallOfWicketEntry,
  type InningsStateSnapshot,
  type WicketType,
} from "../engine/cricketEngine.js";
import { AppError } from "../middleware/errorHandler.js";
import { wsHub, type BallWireEvent } from "./wsHub.js";
import { scoreCompletedOverPredictions } from "./predictionService.js";
import { enqueueBallCommentary } from "./ai/commentary.js";

export interface BatterStats {
  playerId: string;
  name: string;
  shortName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string;
  isStriker: boolean;
  isNonStriker: boolean;
}

export interface BowlerStats {
  playerId: string;
  name: string;
  shortName: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
  isCurrentBowler: boolean;
}

export async function listMatches() {
  const matches = await prisma.match.findMany({
    orderBy: [{ isDemo: "desc" }, { createdAt: "desc" }],
    include: {
      homeTeam: true,
      awayTeam: true,
      innings: {
        orderBy: { inningsNumber: "asc" },
        include: { battingTeam: true, bowlingTeam: true },
      },
    },
  });

  return matches.map((m) => ({
    id: m.id,
    slug: m.slug,
    title: m.title,
    series: m.series,
    venue: m.venue,
    format: m.format,
    totalOvers: m.totalOvers,
    status: m.status,
    currentInnings: m.currentInnings,
    targetRuns: m.targetRuns,
    resultText: m.resultText,
    lastSeq: m.lastSeq,
    isDemo: m.isDemo,
    cycleNumber: m.cycleNumber,
    simPaused: m.simPaused,
    homeTeam: {
      id: m.homeTeam.id,
      name: m.homeTeam.name,
      shortName: m.homeTeam.shortName,
      primaryColor: m.homeTeam.primaryColor,
      logoText: m.homeTeam.logoText,
    },
    awayTeam: {
      id: m.awayTeam.id,
      name: m.awayTeam.name,
      shortName: m.awayTeam.shortName,
      primaryColor: m.awayTeam.primaryColor,
      logoText: m.awayTeam.logoText,
    },
    tossWinnerName:
      m.tossWinnerId === m.homeTeam.id
        ? m.homeTeam.name
        : m.tossWinnerId === m.awayTeam.id
        ? m.awayTeam.name
        : null,
    tossDecision: m.tossDecision ?? null,
    innings: m.innings.map((inn) => ({
      inningsNumber: inn.inningsNumber,
      status: inn.status,
      battingTeam: {
        id: inn.battingTeam.id,
        name: inn.battingTeam.name,
        shortName: inn.battingTeam.shortName,
        primaryColor: inn.battingTeam.primaryColor,
      },
      bowlingTeam: {
        id: inn.bowlingTeam.id,
        name: inn.bowlingTeam.name,
        shortName: inn.bowlingTeam.shortName,
        primaryColor: inn.bowlingTeam.primaryColor,
      },
      totalRuns: inn.totalRuns,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: formatOvers(inn.legalBalls),
      runRate: calculateRunRate(inn.totalRuns, inn.legalBalls),
      targetRuns: inn.targetRuns,
    })),
    updatedAt: m.updatedAt.toISOString(),
  }));
}

export async function getBallsSince(matchId: string, sinceSeq: number) {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, "Match not found");
  }

  const rows = await prisma.ball.findMany({
    where: {
      matchId,
      seq: { gt: sinceSeq },
    },
    orderBy: { seq: "asc" },
    include: {
      striker: { select: { name: true, shortName: true } },
      nonStriker: { select: { name: true, shortName: true } },
      bowler: { select: { name: true, shortName: true } },
      dismissedPlayer: { select: { name: true, shortName: true } },
      commentary: { select: { text: true, source: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    seq: row.seq,
    matchId: row.matchId,
    innings: row.inningsNumber,
    over: row.overNumber,
    ballInOver: row.ballInOver,
    overLabel: row.overLabel,
    isLegal: row.isLegal,
    runsBat: row.runsBat,
    runsExtra: row.runsExtra,
    runsTotal: row.runsTotal,
    extraType: row.extraType,
    isBoundaryFour: row.isBoundaryFour,
    isBoundarySix: row.isBoundarySix,
    isWicket: row.isWicket,
    wicketType: row.wicketType,
    dismissedPlayerId: row.dismissedPlayerId,
    dismissedPlayerName: row.dismissedPlayer?.name ?? null,
    strikerId: row.strikerId,
    strikerName: row.striker.name,
    nonStrikerId: row.nonStrikerId,
    nonStrikerName: row.nonStriker.name,
    bowlerId: row.bowlerId,
    bowlerName: row.bowler.name,
    scoreAfterRuns: row.scoreAfterRuns,
    scoreAfterWickets: row.scoreAfterWickets,
    scoreAfterLegal: row.scoreAfterLegal,
    outcomeCode: row.outcomeCode,
    cycleNumber: row.cycleNumber,
    commentary: row.commentary?.text ?? null,
    commentarySource: row.commentary?.source ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getMatchScorecard(matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      homeTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
      awayTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
      innings: {
        orderBy: { inningsNumber: "asc" },
        include: {
          battingTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
          bowlingTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
          striker: true,
          nonStriker: true,
          currentBowler: true,
        },
      },
    },
  });
  if (!match) return null;

  const balls = await prisma.ball.findMany({
    where: { matchId, cycleNumber: match.cycleNumber },
    orderBy: { seq: "asc" },
    include: {
      striker: { select: { name: true, shortName: true } },
      nonStriker: { select: { name: true, shortName: true } },
      bowler: { select: { name: true, shortName: true } },
      dismissedPlayer: { select: { name: true, shortName: true } },
      commentary: { select: { text: true, source: true } },
    },
  });

  const playerLookup = new Map<string, { name: string; shortName: string }>();
  for (const p of [...match.homeTeam.players, ...match.awayTeam.players]) {
    playerLookup.set(p.id, { name: p.name, shortName: p.shortName });
  }

  const inningsProjections = match.innings.map((inn) => {
    const innBalls = balls.filter((b) => b.inningsNumber === inn.inningsNumber);

    const batterMap = new Map<string, BatterStats>();
    const bowlerMap = new Map<string, BowlerStats>();
    const overRunsMap = new Map<number, { over: number; runs: number; wickets: number; legalBalls: number; bowlerId: string }>();

    const ensureBatter = (id: string): BatterStats => {
      let existing = batterMap.get(id);
      if (!existing) {
        const info = playerLookup.get(id) ?? { name: "Batter", shortName: "BAT" };
        existing = {
          playerId: id,
          name: info.name,
          shortName: info.shortName,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isOut: false,
          dismissalText: "not out",
          isStriker: inn.strikerId === id,
          isNonStriker: inn.nonStrikerId === id,
        };
        batterMap.set(id, existing);
      }
      return existing;
    };

    const ensureBowler = (id: string): BowlerStats => {
      let existing = bowlerMap.get(id);
      if (!existing) {
        const info = playerLookup.get(id) ?? { name: "Bowler", shortName: "BWL" };
        existing = {
          playerId: id,
          name: info.name,
          shortName: info.shortName,
          legalBalls: 0,
          overs: "0.0",
          maidens: 0,
          runs: 0,
          wickets: 0,
          economy: 0,
          wides: 0,
          noBalls: 0,
          isCurrentBowler: inn.currentBowlerId === id,
        };
        bowlerMap.set(id, existing);
      }
      return existing;
    };

    if (inn.strikerId && inn.status !== "COMPLETED") ensureBatter(inn.strikerId);
    if (inn.nonStrikerId && inn.status !== "COMPLETED") ensureBatter(inn.nonStrikerId);
    if (inn.currentBowlerId && inn.status !== "COMPLETED") ensureBowler(inn.currentBowlerId);

    for (const ball of innBalls) {
      const bat = ensureBatter(ball.strikerId);
      if (ball.extraType !== "WIDE") {
        bat.balls += 1;
      }
      bat.runs += ball.runsBat;
      if (ball.isBoundaryFour) bat.fours += 1;
      if (ball.isBoundarySix) bat.sixes += 1;

      const bowl = ensureBowler(ball.bowlerId);
      if (ball.isLegal) bowl.legalBalls += 1;
      const bowlerConceded =
        ball.extraType === "BYE" || ball.extraType === "LEG_BYE" ? 0 : ball.runsBat + ball.runsExtra;
      bowl.runs += bowlerConceded;
      if (ball.extraType === "WIDE") bowl.wides += ball.runsExtra;
      if (ball.extraType === "NO_BALL") bowl.noBalls += ball.runsExtra;

      if (ball.isWicket && ball.dismissedPlayerId) {
        const outBat = ensureBatter(ball.dismissedPlayerId);
        outBat.isOut = true;
        const typeStr = (ball.wicketType ?? "OUT").toLowerCase().replace("_", " ");
        outBat.dismissalText =
          ball.wicketType === "RUN_OUT"
            ? "run out"
            : `${typeStr} b ${ball.bowler.shortName}`;

        if (ball.wicketType && BOWLER_CREDITED_WICKETS.has(ball.wicketType as WicketType)) {
          bowl.wickets += 1;
        }
      }

      const ov = overRunsMap.get(ball.overNumber) ?? {
        over: ball.overNumber,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        bowlerId: ball.bowlerId,
      };
      ov.runs += ball.runsTotal;
      if (ball.isWicket) ov.wickets += 1;
      if (ball.isLegal) ov.legalBalls += 1;
      overRunsMap.set(ball.overNumber, ov);
    }

    // Maidens computation
    for (const ov of overRunsMap.values()) {
      if (ov.legalBalls === 6 && ov.runs === 0) {
        const bowl = bowlerMap.get(ov.bowlerId);
        if (bowl) bowl.maidens += 1;
      }
    }

    const batting = Array.from(batterMap.values()).map((b) => ({
      ...b,
      strikeRate: calculateStrikeRate(b.runs, b.balls),
    }));

    const bowling = Array.from(bowlerMap.values()).map((b) => ({
      ...b,
      overs: formatOvers(b.legalBalls),
      economy: calculateEconomy(b.runs, b.legalBalls),
    }));

    const overBreakdown = Array.from(overRunsMap.values())
      .sort((a, b) => a.over - b.over)
      .map((ov) => ({
        over: ov.over + 1, // 1-indexed for chart axis label
        overIndex: ov.over,
        runs: ov.runs,
        wickets: ov.wickets,
      }));

    // Cumulative Manhattan/Worm progression
    let cum = 0;
    const wormProgression = overBreakdown.map((ov) => {
      cum += ov.runs;
      return { over: ov.over, cumulativeRuns: cum, wickets: ov.wickets };
    });

    const fow = Array.isArray(inn.fallOfWicketsJson)
      ? (inn.fallOfWicketsJson as unknown as FallOfWicketEntry[])
      : [];

    return {
      inningsNumber: inn.inningsNumber,
      status: inn.status,
      battingTeam: {
        id: inn.battingTeam.id,
        name: inn.battingTeam.name,
        shortName: inn.battingTeam.shortName,
        primaryColor: inn.battingTeam.primaryColor,
        logoText: inn.battingTeam.logoText,
      },
      bowlingTeam: {
        id: inn.bowlingTeam.id,
        name: inn.bowlingTeam.name,
        shortName: inn.bowlingTeam.shortName,
        primaryColor: inn.bowlingTeam.primaryColor,
        logoText: inn.bowlingTeam.logoText,
      },
      totalRuns: inn.totalRuns,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: formatOvers(inn.legalBalls),
      runRate: calculateRunRate(inn.totalRuns, inn.legalBalls),
      requiredRunRate: calculateRequiredRunRate(
        inn.targetRuns,
        inn.totalRuns,
        inn.legalBalls,
        match.totalOvers
      ),
      targetRuns: inn.targetRuns,
      extras: {
        total: inn.extrasTotal,
        wides: inn.wides,
        noBalls: inn.noBalls,
        byes: inn.byes,
        legByes: inn.legByes,
      },
      striker: inn.striker ? { id: inn.striker.id, name: inn.striker.name, shortName: inn.striker.shortName } : null,
      nonStriker: inn.nonStriker
        ? { id: inn.nonStriker.id, name: inn.nonStriker.name, shortName: inn.nonStriker.shortName }
        : null,
      currentBowler: inn.currentBowler
        ? { id: inn.currentBowler.id, name: inn.currentBowler.name, shortName: inn.currentBowler.shortName }
        : null,
      partnershipRuns: inn.partnershipRuns,
      partnershipBalls: inn.partnershipBalls,
      fallOfWickets: fow.map((f) => ({
        ...f,
        playerName: playerLookup.get(f.playerId)?.name ?? "Batter",
      })),
      batting,
      bowling,
      overBreakdown,
      wormProgression,
      openPredictionOver:
        inn.status !== "COMPLETED" ? Math.floor(inn.legalBalls / 6) + (innBalls.some((b) => b.inningsNumber === inn.inningsNumber && b.overNumber === Math.floor(inn.legalBalls / 6)) ? 1 : 0) : null,
    };
  });

  const recentBalls = [...balls]
    .reverse()
    .slice(0, 60)
    .map((row) => ({
      id: row.id,
      seq: row.seq,
      innings: row.inningsNumber,
      over: row.overNumber,
      ballInOver: row.ballInOver,
      overLabel: row.overLabel,
      isLegal: row.isLegal,
      runsBat: row.runsBat,
      runsExtra: row.runsExtra,
      runsTotal: row.runsTotal,
      extraType: row.extraType,
      isBoundaryFour: row.isBoundaryFour,
      isBoundarySix: row.isBoundarySix,
      isWicket: row.isWicket,
      wicketType: row.wicketType,
      dismissedPlayerName: row.dismissedPlayer?.name ?? null,
      strikerName: row.striker.name,
      bowlerName: row.bowler.name,
      scoreAfterRuns: row.scoreAfterRuns,
      scoreAfterWickets: row.scoreAfterWickets,
      outcomeCode: row.outcomeCode,
      commentary: row.commentary?.text ?? null,
      commentarySource: row.commentary?.source ?? null,
      createdAt: row.createdAt.toISOString(),
    }));

  return {
    id: match.id,
    slug: match.slug,
    title: match.title,
    series: match.series,
    venue: match.venue,
    format: match.format,
    totalOvers: match.totalOvers,
    status: match.status,
    currentInnings: match.currentInnings,
    targetRuns: match.targetRuns,
    resultText: match.resultText,
    lastSeq: match.lastSeq,
    isDemo: match.isDemo,
    cycleNumber: match.cycleNumber,
    simPaused: match.simPaused,
    tossWinnerName:
      match.tossWinnerId === match.homeTeam.id
        ? match.homeTeam.name
        : match.tossWinnerId === match.awayTeam.id
        ? match.awayTeam.name
        : null,
    tossDecision: match.tossDecision ?? null,
    homeTeam: {
      id: match.homeTeam.id,
      name: match.homeTeam.name,
      shortName: match.homeTeam.shortName,
      primaryColor: match.homeTeam.primaryColor,
      logoText: match.homeTeam.logoText,
      players: match.homeTeam.players.map((p) => ({
        id: p.id,
        name: p.name,
        shortName: p.shortName,
        role: p.role,
        battingOrder: p.battingOrder,
        bowlingStyle: p.bowlingStyle,
        isCaptain: p.isCaptain,
      })),
    },
    awayTeam: {
      id: match.awayTeam.id,
      name: match.awayTeam.name,
      shortName: match.awayTeam.shortName,
      primaryColor: match.awayTeam.primaryColor,
      logoText: match.awayTeam.logoText,
      players: match.awayTeam.players.map((p) => ({
        id: p.id,
        name: p.name,
        shortName: p.shortName,
        role: p.role,
        battingOrder: p.battingOrder,
        bowlingStyle: p.bowlingStyle,
        isCaptain: p.isCaptain,
      })),
    },
    innings: inningsProjections,
    recentBalls,
    syncedAt: new Date().toISOString(),
  };
}

/**
 * Commit a single authoritative delivery in a PostgreSQL transaction,
 * publish the durable ball event over WebSocket immediately,
 * score completed-over predictions, and enqueue async AI commentary.
 */
export async function recordDelivery(
  matchId: string,
  deliveryInput?: DeliveryInput
): Promise<{
  ball: BallWireEvent;
  overCompleted: boolean;
  inningsCompleted: boolean;
  matchCompleted: boolean;
}> {
  const txResult = await prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: {
        homeTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
        awayTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
        innings: {
          orderBy: { inningsNumber: "asc" },
          include: {
            battingTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
            bowlingTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
          },
        },
      },
    });

    if (!match) throw new AppError(404, "Match not found");
    if (match.status === "COMPLETED" || match.status === "ABANDONED") {
      throw new AppError(409, "Match is already completed");
    }

    const activeInnings = match.innings.find((i) => i.inningsNumber === match.currentInnings);
    if (!activeInnings) {
      throw new AppError(409, "No active innings found for match");
    }

    const battingOrderIds = activeInnings.battingTeam.players.map((p) => p.id);
    const bowlingRotationIds = activeInnings.bowlingTeam.players
      .filter((p) => p.role === "BOWLER" || p.role === "ALL_ROUNDER")
      .map((p) => p.id);
    const fallbackBowlers = bowlingRotationIds.length >= 2
      ? bowlingRotationIds
      : activeInnings.bowlingTeam.players.slice(-5).map((p) => p.id);

    const strikerId = activeInnings.strikerId ?? battingOrderIds[0];
    const nonStrikerId = activeInnings.nonStrikerId ?? battingOrderIds[1];
    const currentBowlerId = activeInnings.currentBowlerId ?? fallbackBowlers[0];

    const fow = Array.isArray(activeInnings.fallOfWicketsJson)
      ? (activeInnings.fallOfWicketsJson as unknown as FallOfWicketEntry[])
      : [];

    const snapshot: InningsStateSnapshot = {
      inningsNumber: activeInnings.inningsNumber as 1 | 2,
      totalOversLimit: match.totalOvers,
      totalRuns: activeInnings.totalRuns,
      wickets: activeInnings.wickets,
      legalBalls: activeInnings.legalBalls,
      extrasTotal: activeInnings.extrasTotal,
      wides: activeInnings.wides,
      noBalls: activeInnings.noBalls,
      byes: activeInnings.byes,
      legByes: activeInnings.legByes,
      targetRuns: activeInnings.targetRuns,
      strikerId,
      nonStrikerId,
      currentBowlerId,
      partnershipRuns: activeInnings.partnershipRuns,
      partnershipBalls: activeInnings.partnershipBalls,
      fallOfWickets: fow,
      battingOrderIds,
      nextBatterIndex: Math.min(battingOrderIds.length, 2 + activeInnings.wickets),
      bowlingRotationIds: fallbackBowlers,
      status: activeInnings.status === "COMPLETED" ? "COMPLETED" : "LIVE",
    };

    const chosenInput: DeliveryInput = deliveryInput ?? (await import("../engine/cricketEngine.js")).generateSimulatedDelivery(snapshot);
    const outcome = applyDelivery(snapshot, chosenInput);

    // Strictly monotonic sequence per match — incremented atomically inside tx
    const updatedMatchSeq = await tx.match.update({
      where: { id: matchId },
      data: { lastSeq: { increment: 1 } },
      select: { lastSeq: true },
    });
    const seq = updatedMatchSeq.lastSeq;

    const createdBall = await tx.ball.create({
      data: {
        matchId,
        inningsId: activeInnings.id,
        inningsNumber: activeInnings.inningsNumber,
        seq,
        overNumber: outcome.overNumber,
        ballInOver: outcome.ballInOver,
        isLegal: outcome.isLegal,
        overLabel: outcome.overLabel,
        strikerId,
        nonStrikerId,
        bowlerId: currentBowlerId,
        runsBat: outcome.runsBat,
        runsExtra: outcome.runsExtra,
        runsTotal: outcome.runsTotal,
        extraType: outcome.extraType,
        isBoundaryFour: outcome.isBoundaryFour,
        isBoundarySix: outcome.isBoundarySix,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        dismissedPlayerId: outcome.dismissedPlayerId,
        scoreAfterRuns: outcome.nextState.totalRuns,
        scoreAfterWickets: outcome.nextState.wickets,
        scoreAfterLegal: outcome.nextState.legalBalls,
        outcomeCode: outcome.outcomeCode,
        cycleNumber: match.cycleNumber,
      },
      include: {
        striker: { select: { name: true } },
        nonStriker: { select: { name: true } },
        bowler: { select: { name: true } },
        dismissedPlayer: { select: { name: true } },
      },
    });

    await tx.innings.update({
      where: { id: activeInnings.id },
      data: {
        status: outcome.inningsCompleted ? "COMPLETED" : "LIVE",
        totalRuns: outcome.nextState.totalRuns,
        wickets: outcome.nextState.wickets,
        legalBalls: outcome.nextState.legalBalls,
        extrasTotal: outcome.nextState.extrasTotal,
        wides: outcome.nextState.wides,
        noBalls: outcome.nextState.noBalls,
        byes: outcome.nextState.byes,
        legByes: outcome.nextState.legByes,
        strikerId: outcome.nextState.strikerId,
        nonStrikerId: outcome.nextState.nonStrikerId,
        currentBowlerId: outcome.nextState.currentBowlerId,
        partnershipRuns: outcome.nextState.partnershipRuns,
        partnershipBalls: outcome.nextState.partnershipBalls,
        fallOfWicketsJson: outcome.nextState.fallOfWickets as never,
        startedAt: activeInnings.startedAt ?? new Date(),
        completedAt: outcome.inningsCompleted ? new Date() : null,
      },
    });

    let nextMatchStatus = "LIVE";
    let nextCurrentInnings = match.currentInnings;
    let nextTargetRuns = match.targetRuns;
    let winnerTeamId: string | null = null;
    let resultText: string | null = null;

    if (outcome.inningsCompleted && activeInnings.inningsNumber === 1) {
      const target = outcome.nextState.totalRuns + 1;
      nextTargetRuns = target;
      nextCurrentInnings = 2;
      nextMatchStatus = "LIVE";

      const secondBattingPlayers = activeInnings.bowlingTeam.players;
      const secondBowlingPlayers = activeInnings.battingTeam.players.filter(
        (p) => p.role === "BOWLER" || p.role === "ALL_ROUNDER"
      );

      await tx.innings.upsert({
        where: {
          matchId_inningsNumber: { matchId, inningsNumber: 2 },
        },
        create: {
          matchId,
          inningsNumber: 2,
          battingTeamId: activeInnings.bowlingTeamId,
          bowlingTeamId: activeInnings.battingTeamId,
          status: "LIVE",
          targetRuns: target,
          strikerId: secondBattingPlayers[0]?.id ?? null,
          nonStrikerId: secondBattingPlayers[1]?.id ?? null,
          currentBowlerId: (secondBowlingPlayers[0] ?? activeInnings.battingTeam.players[0])?.id ?? null,
          startedAt: new Date(),
        },
        update: {
          status: "LIVE",
          targetRuns: target,
          strikerId: secondBattingPlayers[0]?.id ?? null,
          nonStrikerId: secondBattingPlayers[1]?.id ?? null,
          currentBowlerId: (secondBowlingPlayers[0] ?? activeInnings.battingTeam.players[0])?.id ?? null,
          startedAt: new Date(),
        },
      });
    } else if (outcome.matchCompleted) {
      nextMatchStatus = "COMPLETED";
      const inn1 = match.innings.find((i) => i.inningsNumber === 1);
      const inn1Runs = inn1?.totalRuns ?? 0;
      const inn2Runs = outcome.nextState.totalRuns;

      if (inn2Runs > inn1Runs) {
        winnerTeamId = activeInnings.battingTeamId;
        const wkLeft = 10 - outcome.nextState.wickets;
        resultText = `${activeInnings.battingTeam.name} won by ${wkLeft} wicket${wkLeft === 1 ? "" : "s"}`;
      } else if (inn1Runs > inn2Runs) {
        winnerTeamId = activeInnings.bowlingTeamId;
        const margin = inn1Runs - inn2Runs;
        resultText = `${activeInnings.bowlingTeam.name} won by ${margin} run${margin === 1 ? "" : "s"}`;
      } else {
        resultText = "Match tied!";
      }
    }

    await tx.match.update({
      where: { id: matchId },
      data: {
        status: nextMatchStatus as "LIVE" | "COMPLETED",
        currentInnings: nextCurrentInnings,
        targetRuns: nextTargetRuns,
        winnerTeamId,
        resultText,
        startedAt: match.startedAt ?? new Date(),
        completedAt: outcome.matchCompleted ? new Date() : null,
      },
    });

    const wireBall: BallWireEvent = {
      type: "ball",
      seq: createdBall.seq,
      ballId: createdBall.id,
      matchId,
      innings: createdBall.inningsNumber,
      over: createdBall.overNumber,
      ballInOver: createdBall.ballInOver,
      overLabel: createdBall.overLabel,
      isLegal: createdBall.isLegal,
      runsBat: createdBall.runsBat,
      runsExtra: createdBall.runsExtra,
      runsTotal: createdBall.runsTotal,
      extraType: createdBall.extraType,
      isBoundaryFour: createdBall.isBoundaryFour,
      isBoundarySix: createdBall.isBoundarySix,
      isWicket: createdBall.isWicket,
      wicketType: createdBall.wicketType,
      dismissedPlayerId: createdBall.dismissedPlayerId,
      dismissedPlayerName: createdBall.dismissedPlayer?.name ?? null,
      strikerId: createdBall.strikerId,
      strikerName: createdBall.striker.name,
      nonStrikerId: createdBall.nonStrikerId,
      nonStrikerName: createdBall.nonStriker.name,
      bowlerId: createdBall.bowlerId,
      bowlerName: createdBall.bowler.name,
      scoreAfterRuns: createdBall.scoreAfterRuns,
      scoreAfterWickets: createdBall.scoreAfterWickets,
      scoreAfterLegal: createdBall.scoreAfterLegal,
      outcomeCode: createdBall.outcomeCode,
      cycleNumber: createdBall.cycleNumber,
      commentary: null,
      commentarySource: null,
      createdAt: createdBall.createdAt.toISOString(),
    };

    return {
      wireBall,
      battingTeamShort: activeInnings.battingTeam.shortName,
      overCompleted: outcome.overCompleted,
      inningsNumber: activeInnings.inningsNumber,
      overNumber: outcome.overNumber,
      cycleNumber: match.cycleNumber,
      inningsCompleted: outcome.inningsCompleted,
      matchCompleted: outcome.matchCompleted,
      resultText,
    };
  });

  // 1. Immediately broadcast durable ball event over WebSocket (NEVER blocked by AI!)
  await wsHub.publishMatchEvent(matchId, txResult.wireBall);

  // 2. If over completed, atomically score pending predictions for that over
  if (txResult.overCompleted) {
    await scoreCompletedOverPredictions(
      matchId,
      txResult.inningsNumber,
      txResult.overNumber,
      txResult.cycleNumber
    );
  }

  // 3. Emit match_state notification on innings/match completion
  if (txResult.inningsCompleted || txResult.matchCompleted) {
    await wsHub.publishMatchEvent(matchId, {
      type: "match_state",
      matchId,
      status: txResult.matchCompleted ? "COMPLETED" : "LIVE",
      inningsCompleted: txResult.inningsCompleted,
      matchCompleted: txResult.matchCompleted,
      resultText: txResult.resultText,
    });
  }

  // 4. Enqueue async AI commentary generation (non-blocking)
  enqueueBallCommentary({
    ballId: txResult.wireBall.ballId,
    matchId,
    seq: txResult.wireBall.seq,
    inningsNumber: txResult.wireBall.innings,
    overLabel: txResult.wireBall.overLabel,
    strikerName: txResult.wireBall.strikerName,
    bowlerName: txResult.wireBall.bowlerName,
    runsBat: txResult.wireBall.runsBat,
    runsExtra: txResult.wireBall.runsExtra,
    runsTotal: txResult.wireBall.runsTotal,
    extraType: txResult.wireBall.extraType,
    isBoundaryFour: txResult.wireBall.isBoundaryFour,
    isBoundarySix: txResult.wireBall.isBoundarySix,
    isWicket: txResult.wireBall.isWicket,
    wicketType: txResult.wireBall.wicketType,
    dismissedPlayerName: txResult.wireBall.dismissedPlayerName,
    scoreAfterRuns: txResult.wireBall.scoreAfterRuns,
    scoreAfterWickets: txResult.wireBall.scoreAfterWickets,
    battingTeamShort: txResult.battingTeamShort,
  });

  return {
    ball: txResult.wireBall,
    overCompleted: txResult.overCompleted,
    inningsCompleted: txResult.inningsCompleted,
    matchCompleted: txResult.matchCompleted,
  };
}

/**
 * Start a fresh cycle for the always-live demo match while PRESERVING
 * strictly monotonic match sequence numbers across cycles!
 */
export async function restartDemoCycle(matchId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: {
        homeTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
        awayTeam: { include: { players: { orderBy: { battingOrder: "asc" } } } },
      },
    });
    if (!match) return;

    const nextCycle = match.cycleNumber + 1;
    // Alternate batting first on each cycle for variety
    const battingFirst = nextCycle % 2 === 1 ? match.homeTeam : match.awayTeam;
    const bowlingFirst = nextCycle % 2 === 1 ? match.awayTeam : match.homeTeam;
    const firstBowlers = bowlingFirst.players.filter(
      (p) => p.role === "BOWLER" || p.role === "ALL_ROUNDER"
    );

    await tx.innings.deleteMany({ where: { matchId } });
    // Clear unscored predictions from prior cycle only (scored history stays on leaderboard)
    await tx.prediction.deleteMany({ where: { matchId, status: "PENDING" } });

    await tx.innings.create({
      data: {
        matchId,
        inningsNumber: 1,
        battingTeamId: battingFirst.id,
        bowlingTeamId: bowlingFirst.id,
        status: "LIVE",
        strikerId: battingFirst.players[0]?.id ?? null,
        nonStrikerId: battingFirst.players[1]?.id ?? null,
        currentBowlerId: (firstBowlers[0] ?? bowlingFirst.players[0])?.id ?? null,
        startedAt: new Date(),
      },
    });

    await tx.match.update({
      where: { id: matchId },
      data: {
        status: "LIVE",
        currentInnings: 1,
        targetRuns: null,
        tossWinnerId: battingFirst.id,
        tossDecision: "BAT",
        winnerTeamId: null,
        resultText: null,
        cycleNumber: nextCycle,
        startedAt: new Date(),
        completedAt: null,
      },
    });
  });

  await wsHub.publishMatchEvent(matchId, {
    type: "match_state",
    matchId,
    status: "LIVE",
    cycleRestarted: true,
    ts: Date.now(),
  });
}

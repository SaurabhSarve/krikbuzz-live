import { AnimatePresence, motion } from "framer-motion";
import { MapPin, Trophy } from "lucide-react";
import type { BallItem, MatchScorecard, WsConnectionState } from "../../lib/types";
import { ConnectionBadge } from "../layout/ConnectionBadge";
import { BallIndicator } from "./BallIndicator";
import { LiveIndicator } from "./LiveIndicator";

export function Scoreboard({
  scorecard,
  wsState,
  lastBallPulse,
  offlineSnapshotAt,
}: {
  scorecard: MatchScorecard;
  wsState: WsConnectionState;
  lastBallPulse: BallItem | null;
  offlineSnapshotAt?: string | null;
}) {
  const inn1 = scorecard.innings.find((i) => i.inningsNumber === 1);
  const inn2 = scorecard.innings.find((i) => i.inningsNumber === 2);
  const activeInnings =
    scorecard.innings.find((i) => i.inningsNumber === scorecard.currentInnings) ??
    scorecard.innings[scorecard.innings.length - 1];

  const recentOverBalls = [...scorecard.recentBalls].slice(0, 12).reverse();
  const runsNeeded =
    activeInnings?.targetRuns !== null && activeInnings?.targetRuns !== undefined
      ? Math.max(0, activeInnings.targetRuns - activeInnings.totalRuns)
      : null;
  const ballsRemaining = activeInnings
    ? Math.max(0, scorecard.totalOvers * 6 - activeInnings.legalBalls)
    : null;

  const progressPct =
    activeInnings && scorecard.totalOvers > 0
      ? Math.min(100, Math.round((activeInnings.legalBalls / (scorecard.totalOvers * 6)) * 100))
      : 0;

  return (
    <section
      aria-label={
        scorecard.status === "LIVE"
          ? "Live scoreboard"
          : scorecard.status === "SCHEDULED"
          ? "Upcoming match preview"
          : "Match scoreboard"
      }
      className="kb-card relative overflow-hidden border-white/10 bg-navy-900"
    >
      {/* Atmospheric stadium floodlight backdrop */}
      <img
        src="/match-banner.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy-950/60 via-navy-950/70 to-navy-900/95"
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent via-cyan-400 to-accent" />

      <div className="relative p-5 sm:p-7">
        {/* Status Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <LiveIndicator status={scorecard.status} compact />
            <span className="truncate text-xs font-semibold text-slate-300">
              {scorecard.series}
            </span>
          </div>
          <div className="shrink-0">
            <ConnectionBadge
              state={wsState}
              offlineSnapshotAt={offlineSnapshotAt}
              connectedLabel={scorecard.status === "LIVE" ? "Live" : "Connected"}
            />
          </div>
        </div>

        {/* Venue & Format */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-accent/80" />
            {scorecard.venue}
          </span>
          <span className="text-slate-600">·</span>
          <span>
            {scorecard.totalOvers}-over {scorecard.format}
          </span>
          {scorecard.isDemo && (
            <>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-cyan-400">Cycle #{scorecard.cycleNumber}</span>
            </>
          )}
        </div>

        {/* Scheduled Match Preview vs Live Centerpiece Scoreboard */}
        {scorecard.status === "SCHEDULED" ? (
          <div className="mt-6 rounded-2xl border border-cyan-500/20 bg-navy-950/80 p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-3 sm:items-center">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-extrabold text-navy-950 shadow-lg"
                  style={{ backgroundColor: scorecard.homeTeam.primaryColor }}
                >
                  {scorecard.homeTeam.logoText}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-extrabold text-white">
                    {scorecard.homeTeam.name}
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    {scorecard.homeTeam.shortName}
                  </div>
                </div>
              </div>

              <div className="text-center">
                <h1 className="sr-only">
                  {scorecard.homeTeam.name} vs {scorecard.awayTeam.name}
                </h1>
                <span className="inline-flex rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-cyan-400">
                  Match Yet To Start
                </span>
                <p className="mt-2 text-xs text-slate-300">
                  {scorecard.tossWinnerName && scorecard.tossDecision
                    ? `${scorecard.tossWinnerName} chose to ${scorecard.tossDecision.toLowerCase()}`
                    : "Live scoring will begin on the first ball"}
                </p>
              </div>

              <div className="flex flex-row-reverse items-center justify-end gap-3 sm:flex-row">
                <div className="min-w-0 sm:text-right">
                  <div className="truncate font-display text-lg font-extrabold text-white">
                    {scorecard.awayTeam.name}
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    {scorecard.awayTeam.shortName}
                  </div>
                </div>
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-extrabold text-navy-950 shadow-lg"
                  style={{ backgroundColor: scorecard.awayTeam.primaryColor }}
                >
                  {scorecard.awayTeam.logoText}
                </div>
              </div>
            </div>
          </div>
        ) : activeInnings ? (
          <>
            {/* Symmetric Broadcast Team + Score Hero */}
            <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="flex items-center gap-3.5">
                  <div
                    className="flex h-13 w-13 h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl font-display text-base font-black text-navy-950 shadow-lg"
                    style={{ backgroundColor: activeInnings.battingTeam.primaryColor }}
                  >
                    {activeInnings.battingTeam.logoText}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="truncate font-display text-xl font-black text-white sm:text-2xl">
                        {activeInnings.battingTeam.name}
                      </h1>
                      {scorecard.status === "LIVE" && (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent"
                          aria-label="Batting now"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-300">
                      vs {activeInnings.bowlingTeam.name}
                      {inn1 && inn2 && activeInnings.inningsNumber === 2
                        ? ` · 1st Inn ${inn1.battingTeam.shortName} ${inn1.totalRuns}/${inn1.wickets} (${inn1.overs})`
                        : ""}
                    </p>
                  </div>
                </div>

                {/* Giant Crisp Score Numerals */}
                <div className="mt-4 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                  <motion.span
                    key={`${activeInnings.totalRuns}-${activeInnings.wickets}`}
                    initial={{ scale: 1.06, color: "#16e07a" }}
                    animate={{ scale: 1, color: "#ffffff" }}
                    transition={{ duration: 0.36, ease: "easeOut" }}
                    className="font-display text-5xl font-black tracking-tight tabular-nums sm:text-7xl leading-none"
                  >
                    {activeInnings.totalRuns}/{activeInnings.wickets}
                  </motion.span>
                  <span className="font-mono text-xl font-bold text-slate-200 tabular-nums sm:text-2xl">
                    ({activeInnings.overs}{" "}
                    <span className="text-sm font-normal text-slate-400">
                      / {scorecard.totalOvers} ov
                    </span>
                    )
                  </span>
                </div>

                {/* Situation / Target / Result */}
                <div className="mt-3.5">
                  {scorecard.resultText ? (
                    <div className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent-muted px-4 py-1.5 text-xs font-extrabold text-accent">
                      <Trophy className="h-3.5 w-3.5" />
                      {scorecard.resultText}
                    </div>
                  ) : runsNeeded !== null && ballsRemaining !== null ? (
                    <p className="text-sm font-semibold text-amber-300">
                      {activeInnings.battingTeam.shortName} need{" "}
                      <span className="font-mono">{runsNeeded}</span>{" "}
                      {runsNeeded === 1 ? "run" : "runs"} from{" "}
                      <span className="font-mono">{ballsRemaining}</span>{" "}
                      {ballsRemaining === 1 ? "ball" : "balls"} to win · Target{" "}
                      <span className="font-mono">{activeInnings.targetRuns}</span>
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-slate-300">
                      Innings {activeInnings.inningsNumber} · Partnership{" "}
                      <strong className="font-mono text-white">
                        {activeInnings.partnershipRuns} ({activeInnings.partnershipBalls})
                      </strong>
                    </p>
                  )}
                </div>
              </div>

              {/* Right Broadcast Telemetry Panel */}
              <div className="lg:col-span-5 space-y-3.5">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-white/[0.09] bg-navy-950/75 px-3 py-3.5 text-center backdrop-blur-sm">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      CRR
                    </div>
                    <div className="mt-1 font-mono text-xl font-extrabold text-accent tabular-nums">
                      {activeInnings.runRate.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/[0.09] bg-navy-950/75 px-3 py-3.5 text-center backdrop-blur-sm">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      {activeInnings.requiredRunRate !== null ? "RRR" : "Extras"}
                    </div>
                    <div className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums">
                      {activeInnings.requiredRunRate !== null
                        ? activeInnings.requiredRunRate.toFixed(2)
                        : activeInnings.extras.total}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/[0.09] bg-navy-950/75 px-3 py-3.5 text-center backdrop-blur-sm">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Target
                    </div>
                    <div className="mt-1 font-mono text-xl font-extrabold text-cyan-400 tabular-nums">
                      {activeInnings.targetRuns ?? "—"}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
                    <span>Innings Progress</span>
                    <span className="font-mono text-slate-200 tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent to-cyan-400 transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Event Celebration Banner */}
            <AnimatePresence mode="wait">
              {lastBallPulse &&
                (lastBallPulse.isWicket ||
                  lastBallPulse.isBoundarySix ||
                  lastBallPulse.isBoundaryFour) && (
                  <motion.div
                    key={lastBallPulse.seq}
                    initial={{ opacity: 0, y: -6, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.22 }}
                    className={`mt-5 flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-extrabold uppercase tracking-wider ${
                      lastBallPulse.isWicket
                        ? "border border-live/45 bg-live-soft/95 text-red-200"
                        : lastBallPulse.isBoundarySix
                        ? "border border-accent/45 bg-accent-muted/95 text-accent"
                        : "border border-cyan-500/40 bg-cyan-500/15 text-cyan-200"
                    }`}
                  >
                    <span>
                      {lastBallPulse.isWicket
                        ? `WICKET · ${lastBallPulse.dismissedPlayerName ?? lastBallPulse.strikerName} OUT`
                        : lastBallPulse.isBoundarySix
                        ? `MASSIVE SIX · ${lastBallPulse.strikerName}`
                        : `FOUR · Boundary by ${lastBallPulse.strikerName}`}
                    </span>
                    <span className="font-mono tabular-nums">{lastBallPulse.overLabel}</span>
                  </motion.div>
                )}
            </AnimatePresence>

            {/* Animated Recent Balls Strip */}
            {recentOverBalls.length > 0 && (
              <div className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-white/[0.08] pr-3 pt-4">
                <span className="mr-1 shrink-0 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  This Spell
                </span>
                <AnimatePresence initial={false}>
                  {recentOverBalls.map((ball) => (
                    <motion.div
                      key={ball.seq}
                      initial={{ opacity: 0, scale: 0.65 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 460, damping: 28 }}
                    >
                      <BallIndicator
                        code={ball.outcomeCode}
                        isFour={ball.isBoundaryFour}
                        isSix={ball.isBoundarySix}
                        isWicket={ball.isWicket}
                        size="md"
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}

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
      aria-label="Live scoreboard"
      className="kb-card relative overflow-hidden border-white/10 bg-navy-900 p-5 sm:p-6"
    >
      {/* Top thin broadcast accent bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent via-cyan-400 to-accent/60" />

      {/* Status Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <LiveIndicator status={scorecard.status} compact />
          <span className="truncate text-xs font-medium text-slate-400">
            {scorecard.series}
          </span>
        </div>
        <div className="shrink-0">
          <ConnectionBadge state={wsState} offlineSnapshotAt={offlineSnapshotAt} />
        </div>
      </div>

      {/* Venue & Format */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-slate-500" />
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

      {/* Broadcast Score Hero */}
      {scorecard.status === "SCHEDULED" ? (
        <div className="mt-5 rounded-2xl border border-cyan-500/20 bg-navy-950/75 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-3 sm:items-center">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-navy-950"
                style={{ backgroundColor: scorecard.homeTeam.primaryColor }}
              >
                {scorecard.homeTeam.logoText}
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-lg font-extrabold text-white">
                  {scorecard.homeTeam.name}
                </div>
                <div className="text-xs text-slate-400">{scorecard.homeTeam.shortName}</div>
              </div>
            </div>

            <div className="text-center">
              <span className="inline-flex rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-400">
                Match Yet To Start
              </span>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {scorecard.tossWinnerName && scorecard.tossDecision
                  ? `${scorecard.tossWinnerName} chose to ${scorecard.tossDecision.toLowerCase()}`
                  : "Live scoring will begin on the first ball"}
              </p>
            </div>

            <div className="flex items-center gap-3 sm:justify-end">
              <div className="min-w-0 sm:text-right">
                <div className="truncate font-display text-lg font-extrabold text-white">
                  {scorecard.awayTeam.name}
                </div>
                <div className="text-xs text-slate-400">{scorecard.awayTeam.shortName}</div>
              </div>
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-navy-950"
                style={{ backgroundColor: scorecard.awayTeam.primaryColor }}
              >
                {scorecard.awayTeam.logoText}
              </div>
            </div>
          </div>
        </div>
      ) : activeInnings ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-end">
          {/* Primary Batting Team & Big Score */}
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-navy-950"
                style={{ backgroundColor: activeInnings.battingTeam.primaryColor }}
              >
                {activeInnings.battingTeam.logoText}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-xl font-extrabold text-white sm:text-2xl">
                    {activeInnings.battingTeam.name}
                  </h1>
                  {scorecard.status === "LIVE" && (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" aria-label="Batting" />
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  vs {activeInnings.bowlingTeam.name}
                  {inn1 && inn2 && activeInnings.inningsNumber === 2
                    ? ` · 1st Inn ${inn1.battingTeam.shortName} ${inn1.totalRuns}/${inn1.wickets} (${inn1.overs})`
                    : ""}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <motion.span
                key={`${activeInnings.totalRuns}-${activeInnings.wickets}`}
                initial={{ scale: 1.05, color: "#16e07a" }}
                animate={{ scale: 1, color: "#ffffff" }}
                transition={{ duration: 0.34, ease: "easeOut" }}
                className="font-display text-5xl font-black tracking-tight tabular-nums sm:text-6xl"
              >
                {activeInnings.totalRuns}/{activeInnings.wickets}
              </motion.span>
              <span className="font-mono text-lg font-semibold text-slate-300 tabular-nums sm:text-xl">
                ({activeInnings.overs}{" "}
                <span className="text-sm font-normal text-slate-500">
                  / {scorecard.totalOvers} ov
                </span>
                )
              </span>
            </div>

            {/* Match Situation / Chase / Result */}
            <div className="mt-3">
              {scorecard.resultText ? (
                <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-muted px-3.5 py-1.5 text-xs font-bold text-accent">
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
                <p className="text-xs font-medium text-slate-400">
                  Innings {activeInnings.inningsNumber} in progress · Partnership{" "}
                  <strong className="font-mono text-slate-200">
                    {activeInnings.partnershipRuns} ({activeInnings.partnershipBalls})
                  </strong>
                </p>
              )}
            </div>
          </div>

          {/* Right KPI Strip */}
          <div className="lg:col-span-5 space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-white/[0.07] bg-navy-950/75 px-3 py-3 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  CRR
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-accent tabular-nums">
                  {activeInnings.runRate.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-navy-950/75 px-3 py-3 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {activeInnings.requiredRunRate !== null ? "RRR" : "Extras"}
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
                  {activeInnings.requiredRunRate !== null
                    ? activeInnings.requiredRunRate.toFixed(2)
                    : activeInnings.extras.total}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-navy-950/75 px-3 py-3 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Target
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-cyan-400 tabular-nums">
                  {activeInnings.targetRuns ?? "—"}
                </div>
              </div>
            </div>

            {/* Innings Progress Bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                <span>Innings Progress</span>
                <span className="font-mono tabular-nums">{progressPct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-cyan-400 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Celebratory Last-Ball Callout (Only on Four, Six, or Wicket) */}
      <AnimatePresence mode="wait">
        {lastBallPulse &&
          (lastBallPulse.isWicket ||
            lastBallPulse.isBoundarySix ||
            lastBallPulse.isBoundaryFour) && (
            <motion.div
              key={lastBallPulse.seq}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.22 }}
              className={`mt-5 flex items-center justify-between rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider ${
                lastBallPulse.isWicket
                  ? "border border-live/40 bg-live-soft text-red-300"
                  : lastBallPulse.isBoundarySix
                  ? "border border-accent/40 bg-accent-muted text-accent"
                  : "border border-cyan-500/35 bg-cyan-500/10 text-cyan-300"
              }`}
            >
              <span>
                {lastBallPulse.isWicket
                  ? `WICKET · ${lastBallPulse.dismissedPlayerName ?? lastBallPulse.strikerName} OUT`
                  : lastBallPulse.isBoundarySix
                  ? `SIX · ${lastBallPulse.strikerName} launches it!`
                  : `FOUR · Crisp boundary by ${lastBallPulse.strikerName}`}
              </span>
              <span className="font-mono tabular-nums">{lastBallPulse.overLabel}</span>
            </motion.div>
          )}
      </AnimatePresence>

      {/* Recent Deliveries Strip */}
      {recentOverBalls.length > 0 && (
        <div className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-white/[0.06] pt-4">
          <span className="mr-1 shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            This Spell
          </span>
          {recentOverBalls.map((ball) => (
            <BallIndicator
              key={ball.seq}
              code={ball.outcomeCode}
              isFour={ball.isBoundaryFour}
              isSix={ball.isBoundarySix}
              isWicket={ball.isWicket}
              size="md"
            />
          ))}
        </div>
      )}
    </section>
  );
}

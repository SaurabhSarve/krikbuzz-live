import { AnimatePresence, motion } from "framer-motion";
import { MapPin, Trophy, Zap } from "lucide-react";
import type { BallItem, MatchScorecard, WsConnectionState } from "../../lib/types";
import { ConnectionBadge } from "../layout/ConnectionBadge";
import { Badge } from "../ui/Primitives";
import { BallIndicator } from "./BallIndicator";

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
  const activeInnings =
    scorecard.innings.find((i) => i.inningsNumber === scorecard.currentInnings) ??
    scorecard.innings[scorecard.innings.length - 1];
  const prevInnings = scorecard.innings.find((i) => i.inningsNumber === 1 && scorecard.currentInnings === 2);

  const recentOverBalls = [...scorecard.recentBalls].slice(0, 10).reverse();
  const runsNeeded =
    activeInnings?.targetRuns !== null && activeInnings?.targetRuns !== undefined
      ? Math.max(0, activeInnings.targetRuns - activeInnings.totalRuns)
      : null;
  const ballsRemaining = activeInnings
    ? Math.max(0, scorecard.totalOvers * 6 - activeInnings.legalBalls)
    : null;

  return (
    <section
      aria-label="Live scoreboard"
      className="kb-card relative overflow-hidden border-slate-800/90 p-5 sm:p-6"
    >
      {/* Subtle Broadcast Top Accent */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-sky-500 to-emerald-400 opacity-80" />

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={scorecard.status === "LIVE" ? "emerald" : "slate"}>
            {scorecard.status.replace("_", " ")}
          </Badge>
          {scorecard.isDemo && (
            <Badge tone="sky">
              <Zap className="h-3 w-3" /> Cycle #{scorecard.cycleNumber}
            </Badge>
          )}
          <span className="text-xs font-medium text-slate-400">{scorecard.series}</span>
        </div>
        <ConnectionBadge state={wsState} offlineSnapshotAt={offlineSnapshotAt} />
      </div>

      {/* Match Title & Venue */}
      <div className="mt-3 flex flex-col gap-1">
        <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
          {scorecard.title}
        </h1>
        <p className="flex items-center gap-1.5 text-xs text-slate-400">
          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
          {scorecard.venue} · {scorecard.totalOvers}-over {scorecard.format}
        </p>
      </div>

      {/* Score Hero */}
      {activeInnings && (
        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-black text-navy-950"
                style={{ backgroundColor: activeInnings.battingTeam.primaryColor }}
              >
                {activeInnings.battingTeam.logoText}
              </span>
              <div>
                <div className="text-sm font-bold text-slate-100">
                  {activeInnings.battingTeam.name}
                </div>
                <div className="text-xs text-slate-400">
                  vs {activeInnings.bowlingTeam.name}
                  {prevInnings
                    ? ` · 1st Inn: ${prevInnings.battingTeam.shortName} ${prevInnings.totalRuns}/${prevInnings.wickets}`
                    : ""}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-baseline gap-3">
              <motion.span
                key={`${activeInnings.totalRuns}-${activeInnings.wickets}`}
                initial={{ scale: 1.06, color: "#34d399" }}
                animate={{ scale: 1, color: "#ffffff" }}
                transition={{ duration: 0.35 }}
                className="font-mono text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl"
              >
                {activeInnings.totalRuns}/{activeInnings.wickets}
              </motion.span>
              <span className="font-mono text-lg font-semibold text-slate-300 tabular-nums">
                ({activeInnings.overs}{" "}
                <span className="text-xs font-normal text-slate-500">/ {scorecard.totalOvers}</span>)
              </span>
            </div>

            {/* Chase / Result Banner */}
            {scorecard.resultText ? (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {scorecard.resultText}
              </div>
            ) : runsNeeded !== null && ballsRemaining !== null ? (
              <p className="mt-2 text-xs font-semibold text-amber-300">
                Need {runsNeeded} runs from {ballsRemaining} balls · Target {activeInnings.targetRuns}
              </p>
            ) : null}
          </div>

          {/* Right Rate Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:min-w-[270px]">
            <div className="rounded-xl border border-slate-800 bg-navy-950/70 px-3 py-2.5 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                CRR
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-emerald-400 tabular-nums">
                {activeInnings.runRate.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-navy-950/70 px-3 py-2.5 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {activeInnings.requiredRunRate !== null ? "RRR" : "Extras"}
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-slate-100 tabular-nums">
                {activeInnings.requiredRunRate !== null
                  ? activeInnings.requiredRunRate.toFixed(2)
                  : activeInnings.extras.total}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-navy-950/70 px-3 py-2.5 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Seq
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-sky-400 tabular-nums">
                #{scorecard.lastSeq}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Last Ball Flash Banner */}
      <AnimatePresence mode="wait">
        {lastBallPulse && (lastBallPulse.isWicket || lastBallPulse.isBoundarySix || lastBallPulse.isBoundaryFour) && (
          <motion.div
            key={lastBallPulse.seq}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className={`mt-4 flex items-center justify-between rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider ${
              lastBallPulse.isWicket
                ? "border border-rose-500/40 bg-rose-500/15 text-rose-200"
                : lastBallPulse.isBoundarySix
                ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                : "border border-sky-500/40 bg-sky-500/15 text-sky-200"
            }`}
          >
            <span>
              {lastBallPulse.isWicket
                ? `WICKET! ${lastBallPulse.dismissedPlayerName ?? lastBallPulse.strikerName} out`
                : lastBallPulse.isBoundarySix
                ? `MASSIVE SIX by ${lastBallPulse.strikerName}!`
                : `FOUR by ${lastBallPulse.strikerName}!`}
            </span>
            <span className="font-mono">{lastBallPulse.overLabel}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recent Deliveries Ribbon */}
      {recentOverBalls.length > 0 && (
        <div className="mt-5 flex items-center gap-2 overflow-x-auto border-t border-slate-800/80 pt-4">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            Recent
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

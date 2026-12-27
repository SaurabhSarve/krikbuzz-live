import clsx from "clsx";
import { CalendarClock } from "lucide-react";
import type { InningsScorecard } from "../../lib/types";

export function ScorecardTable({
  innings,
  matchStatus,
  tossSummary,
}: {
  innings: InningsScorecard;
  matchStatus?: string;
  tossSummary?: string | null;
}) {
  if (matchStatus === "SCHEDULED") {
    return (
      <div className="kb-card p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
          <CalendarClock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="mt-4 inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
          Match Scheduled · Not Started
        </div>
        <h3 className="mt-3 font-display text-lg font-extrabold text-white">
          {innings.battingTeam.name} vs {innings.bowlingTeam.name}
        </h3>
        {tossSummary && (
          <p className="mt-1.5 text-xs font-medium text-slate-300">{tossSummary}</p>
        )}
        <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-slate-400">
          Full batting, bowling, extras, and fall-of-wickets statistics will populate automatically once the first delivery is bowled.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Batting Card */}
      <div className="kb-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-navy-950/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg font-display text-[11px] font-extrabold text-navy-950"
              style={{ backgroundColor: innings.battingTeam.primaryColor }}
            >
              {innings.battingTeam.logoText}
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">
                {innings.battingTeam.name} Batting
              </h3>
              <p className="text-[11px] text-slate-400">Innings {innings.inningsNumber}</p>
            </div>
          </div>
          <div className="font-mono text-lg font-bold text-white tabular-nums">
            {innings.totalRuns}/{innings.wickets}{" "}
            <span className="text-xs font-normal text-slate-400">({innings.overs} ov)</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-semibold">Batter</th>
                <th className="px-3 py-3 text-right font-semibold">R</th>
                <th className="px-3 py-3 text-right font-semibold">B</th>
                <th className="px-3 py-3 text-right font-semibold">4s</th>
                <th className="px-3 py-3 text-right font-semibold">6s</th>
                <th className="px-5 py-3 text-right font-semibold">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {innings.batting.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No batters have faced a delivery yet.
                  </td>
                </tr>
              ) : (
                innings.batting.map((b) => {
                  const active = (b.isStriker || b.isNonStriker) && !b.isOut;
                  return (
                    <tr
                      key={b.playerId}
                      className={clsx(
                        "transition-colors",
                        active ? "bg-accent-muted/25" : "hover:bg-white/[0.02]"
                      )}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                          {b.name}
                          {active && (
                            <span className="text-accent" title="At the crease">
                              *
                            </span>
                          )}
                          {b.isStriker && !b.isOut && (
                            <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-accent">
                              Strike
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{b.dismissalText}</div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-sm font-bold text-white tabular-nums">
                        {b.runs}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {b.balls}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {b.fours}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {b.sixes}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {b.strikeRate.toFixed(1)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Extras & Total Summary Strip */}
        <div className="grid gap-2 border-t border-white/[0.07] bg-navy-950/50 px-5 py-3.5 text-xs sm:flex sm:items-center sm:justify-between">
          <div className="text-slate-400">
            <strong className="text-slate-200">Extras:</strong>{" "}
            <span className="font-mono text-white">{innings.extras.total}</span> (wd{" "}
            {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes}, lb{" "}
            {innings.extras.legByes})
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-slate-300">
            <span>
              Total: <strong className="text-white">{innings.totalRuns}/{innings.wickets}</strong>
            </span>
            <span>
              CRR: <strong className="text-accent">{innings.runRate.toFixed(2)}</strong>
            </span>
            <span>
              P&apos;ship: <strong className="text-cyan-400">{innings.partnershipRuns} ({innings.partnershipBalls})</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Bowling Card */}
      <div className="kb-card overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-white/[0.07] bg-navy-950/60 px-5 py-4">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg font-display text-[11px] font-extrabold text-navy-950"
            style={{ backgroundColor: innings.bowlingTeam.primaryColor }}
          >
            {innings.bowlingTeam.logoText}
          </span>
          <h3 className="text-sm font-bold text-white">
            {innings.bowlingTeam.name} Bowling
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-semibold">Bowler</th>
                <th className="px-3 py-3 text-right font-semibold">O</th>
                <th className="px-3 py-3 text-right font-semibold">M</th>
                <th className="px-3 py-3 text-right font-semibold">R</th>
                <th className="px-3 py-3 text-right font-semibold">W</th>
                <th className="px-5 py-3 text-right font-semibold">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {innings.bowling.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No overs bowled yet.
                  </td>
                </tr>
              ) : (
                innings.bowling.map((bw) => (
                  <tr
                    key={bw.playerId}
                    className={clsx(
                      "transition-colors",
                      bw.isCurrentBowler ? "bg-cyan-500/[0.06]" : "hover:bg-white/[0.02]"
                    )}
                  >
                    <td className="px-5 py-3.5 font-semibold text-slate-100">
                      {bw.name}
                      {bw.isCurrentBowler && (
                        <span className="ml-2 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cyan-300">
                          Bowling
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {bw.overs}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {bw.maidens}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {bw.runs}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-sm font-bold text-accent tabular-nums">
                      {bw.wickets}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fall of Wickets */}
      {innings.fallOfWickets.length > 0 && (
        <div className="kb-card p-5">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            Fall of Wickets
          </h3>
          <div className="flex flex-wrap gap-2">
            {innings.fallOfWickets.map((fow) => (
              <span
                key={fow.wicketNumber}
                className="rounded-xl border border-white/[0.07] bg-navy-950/75 px-3 py-1.5 font-mono text-xs text-slate-300 tabular-nums"
              >
                <strong className="text-red-400">
                  {fow.score}-{fow.wicketNumber}
                </strong>{" "}
                <span className="font-sans text-slate-400">
                  {fow.playerName} ({fow.overs})
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

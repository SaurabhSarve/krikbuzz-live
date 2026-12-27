import type { InningsScorecard } from "../../lib/types";

export function ScorecardTable({ innings }: { innings: InningsScorecard }) {
  return (
    <div className="space-y-5">
      {/* Batting Card */}
      <div className="kb-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 bg-navy-950/60 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-white">
              {innings.battingTeam.name} Batting
            </h3>
            <p className="text-xs text-slate-400">Innings {innings.inningsNumber}</p>
          </div>
          <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
            {innings.totalRuns}/{innings.wickets}{" "}
            <span className="text-xs font-normal text-slate-400">({innings.overs} ov)</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-semibold">Batter</th>
                <th className="px-3 py-3 text-right font-semibold">R</th>
                <th className="px-3 py-3 text-right font-semibold">B</th>
                <th className="px-3 py-3 text-right font-semibold">4s</th>
                <th className="px-3 py-3 text-right font-semibold">6s</th>
                <th className="px-5 py-3 text-right font-semibold">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {innings.batting.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-500">
                    No batters have faced a delivery yet.
                  </td>
                </tr>
              ) : (
                innings.batting.map((b) => (
                  <tr key={b.playerId} className="transition-colors hover:bg-navy-850/50">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-100">
                        {b.name}
                        {(b.isStriker || b.isNonStriker) && !b.isOut && (
                          <span className="ml-1 text-emerald-400">*</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">{b.dismissalText}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-white tabular-nums">
                      {b.runs}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {b.balls}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {b.fours}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {b.sixes}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-navy-950/40 px-5 py-3 text-xs text-slate-400">
          <span>
            <strong className="text-slate-200">Extras:</strong> {innings.extras.total} (wd{" "}
            {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes}, lb{" "}
            {innings.extras.legByes})
          </span>
          <span className="font-mono tabular-nums">
            CRR: <strong className="text-emerald-400">{innings.runRate.toFixed(2)}</strong>
          </span>
        </div>
      </div>

      {/* Bowling Card */}
      <div className="kb-card overflow-hidden">
        <div className="border-b border-slate-800 bg-navy-950/60 px-5 py-3.5">
          <h3 className="text-sm font-bold text-white">
            {innings.bowlingTeam.name} Bowling
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-semibold">Bowler</th>
                <th className="px-3 py-3 text-right font-semibold">O</th>
                <th className="px-3 py-3 text-right font-semibold">M</th>
                <th className="px-3 py-3 text-right font-semibold">R</th>
                <th className="px-3 py-3 text-right font-semibold">W</th>
                <th className="px-5 py-3 text-right font-semibold">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {innings.bowling.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-500">
                    No overs bowled yet.
                  </td>
                </tr>
              ) : (
                innings.bowling.map((bw) => (
                  <tr key={bw.playerId} className="transition-colors hover:bg-navy-850/50">
                    <td className="px-5 py-3 font-semibold text-slate-100">
                      {bw.name}
                      {bw.isCurrentBowler && (
                        <span className="ml-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          BOWLING
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {bw.overs}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {bw.maidens}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {bw.runs}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      {bw.wickets}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-300 tabular-nums">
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
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Fall of Wickets
          </h3>
          <div className="flex flex-wrap gap-2">
            {innings.fallOfWickets.map((fow) => (
              <span
                key={fow.wicketNumber}
                className="rounded-lg border border-slate-800 bg-navy-950/70 px-2.5 py-1.5 text-xs text-slate-300 font-mono tabular-nums"
              >
                <strong className="text-rose-400">
                  {fow.score}-{fow.wicketNumber}
                </strong>{" "}
                <span className="font-sans text-slate-400">
                  ({fow.playerName}, {fow.overs})
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

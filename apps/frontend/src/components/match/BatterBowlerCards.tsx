import type { InningsScorecard } from "../../lib/types";

export function BatterBowlerCards({ innings }: { innings: InningsScorecard }) {
  const activeBatters = innings.batting.filter((b) => b.isStriker || b.isNonStriker);
  const currentBowler = innings.bowling.find((b) => b.isCurrentBowler);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Crease Card */}
      <div className="kb-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            At The Crease
          </h3>
          <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
            P&apos;ship: {innings.partnershipRuns} ({innings.partnershipBalls})
          </span>
        </div>

        <div className="space-y-3">
          {activeBatters.length === 0 ? (
            <p className="text-sm text-slate-500">Innings not active.</p>
          ) : (
            activeBatters.map((bat) => (
              <div
                key={bat.playerId}
                className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-navy-950/60 px-3.5 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    {bat.name}
                    {bat.isStriker && (
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" title="On strike" />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {bat.fours}×4 · {bat.sixes}×6 · SR {bat.strikeRate.toFixed(1)}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <span className="text-lg font-bold text-white">{bat.runs}</span>
                  <span className="ml-1 text-xs text-slate-400">({bat.balls})</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bowler Card */}
      <div className="kb-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Current Bowler
          </h3>
          <span className="text-[11px] font-mono text-sky-400 tabular-nums">
            Extras: {innings.extras.total}
          </span>
        </div>

        {currentBowler ? (
          <div className="rounded-xl border border-slate-800/80 bg-navy-950/60 p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-white">{currentBowler.name}</div>
                <div className="text-[11px] text-slate-500">
                  Econ {currentBowler.economy.toFixed(2)} · Wd {currentBowler.wides} · Nb{" "}
                  {currentBowler.noBalls}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xl font-extrabold text-emerald-400">
                  {currentBowler.wickets}/{currentBowler.runs}
                </div>
                <div className="text-xs text-slate-400">{currentBowler.overs} ov</div>
              </div>
            </div>

            {innings.fallOfWickets.length > 0 && (
              <div className="mt-3 border-t border-slate-800/70 pt-2.5 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">Last Wkt: </span>
                {innings.fallOfWickets[innings.fallOfWickets.length - 1].playerName} at{" "}
                {innings.fallOfWickets[innings.fallOfWickets.length - 1].score} (
                {innings.fallOfWickets[innings.fallOfWickets.length - 1].overs} ov)
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Waiting for bowler assignment.</p>
        )}
      </div>
    </div>
  );
}

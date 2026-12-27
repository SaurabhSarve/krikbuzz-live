import type { InningsScorecard } from "../../lib/types";

export function BatterBowlerCards({ innings }: { innings: InningsScorecard }) {
  const activeBatters = innings.batting.filter((b) => b.isStriker || b.isNonStriker);
  const currentBowler = innings.bowling.find((b) => b.isCurrentBowler);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Crease Card */}
      <div className="kb-card p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            At The Crease
          </h3>
          <span className="font-mono text-[11px] font-semibold text-accent tabular-nums">
            P&apos;ship {innings.partnershipRuns} ({innings.partnershipBalls})
          </span>
        </div>

        <div className="space-y-2.5">
          {activeBatters.length === 0 ? (
            <p className="text-sm text-slate-500">Innings not active.</p>
          ) : (
            activeBatters.map((bat) => (
              <div
                key={bat.playerId}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-navy-950/75 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <span className="truncate">{bat.name}</span>
                    {bat.isStriker && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-accent"
                        title="On strike"
                        aria-label="On strike"
                      />
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                    {bat.fours}×4 · {bat.sixes}×6 · SR {bat.strikeRate.toFixed(1)}
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono tabular-nums">
                  <span className="text-xl font-bold text-white">{bat.runs}</span>
                  <span className="ml-1 text-xs text-slate-400">({bat.balls})</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Current Bowler Card */}
      <div className="kb-card p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Current Bowler
          </h3>
          <span className="font-mono text-[11px] font-semibold text-cyan-400 tabular-nums">
            Extras {innings.extras.total}
          </span>
        </div>

        {currentBowler ? (
          <div className="rounded-xl border border-white/[0.06] bg-navy-950/75 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">
                  {currentBowler.name}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  Econ {currentBowler.economy.toFixed(2)} · Wd {currentBowler.wides} · Nb{" "}
                  {currentBowler.noBalls}
                </div>
              </div>
              <div className="shrink-0 text-right font-mono tabular-nums">
                <div className="text-2xl font-bold text-accent">
                  {currentBowler.wickets}/{currentBowler.runs}
                </div>
                <div className="text-xs text-slate-400">{currentBowler.overs} ov</div>
              </div>
            </div>

            {innings.fallOfWickets.length > 0 && (
              <div className="mt-3.5 border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">Last Wkt: </span>
                {innings.fallOfWickets[innings.fallOfWickets.length - 1].playerName} at{" "}
                <span className="font-mono text-red-400">
                  {innings.fallOfWickets[innings.fallOfWickets.length - 1].score}
                </span>{" "}
                ({innings.fallOfWickets[innings.fallOfWickets.length - 1].overs} ov)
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

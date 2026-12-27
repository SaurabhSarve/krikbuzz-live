import { Sparkles, UserCheck } from "lucide-react";
import type { BallItem } from "../../lib/types";
import { BallIndicator } from "./BallIndicator";

export function CommentaryFeed({ balls }: { balls: BallItem[] }) {
  if (balls.length === 0) {
    return (
      <div className="kb-card p-8 text-center text-sm text-slate-400">
        Waiting for the first ball to be bowled… Commentary updates automatically.
      </div>
    );
  }

  return (
    <div className="kb-card divide-y divide-slate-800/80 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 bg-navy-950/50">
        <h2 className="text-sm font-bold text-white">Ball-by-Ball Commentary</h2>
        <span className="text-[11px] font-medium text-slate-400">
          {balls.length} latest deliveries
        </span>
      </div>
      <div className="max-h-[520px] divide-y divide-slate-800/60 overflow-y-auto">
        {balls.map((ball) => (
          <div
            key={ball.seq}
            className="flex items-start gap-3.5 px-5 py-3.5 transition-colors hover:bg-navy-850/60"
          >
            <div className="flex w-12 shrink-0 flex-col items-center gap-1 pt-0.5">
              <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                {ball.overLabel}
              </span>
              <BallIndicator
                code={ball.outcomeCode}
                isFour={ball.isBoundaryFour}
                isSix={ball.isBoundarySix}
                isWicket={ball.isWicket}
                size="sm"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-200">
                  {ball.bowlerName} <span className="text-slate-500">to</span> {ball.strikerName}
                </span>
                <span className="font-mono text-[10px] text-slate-500">#{ball.seq}</span>
                {ball.commentarySource === "gemini" && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <Sparkles className="h-2.5 w-2.5" /> Gemini
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">
                {ball.commentary ??
                  `${ball.outcomeCode === "W" ? "Wicket!" : `${ball.runsTotal} run${ball.runsTotal === 1 ? "" : "s"}`} — generating commentary…`}
              </p>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 font-mono tabular-nums">
                <UserCheck className="h-3 w-3 text-slate-600" />
                Score: {ball.scoreAfterRuns}/{ball.scoreAfterWickets}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

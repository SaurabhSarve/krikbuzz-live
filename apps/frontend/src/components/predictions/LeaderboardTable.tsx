import { useQuery } from "@tanstack/react-query";
import { Medal, Trophy } from "lucide-react";
import clsx from "clsx";
import { api } from "../../lib/api";
import { EmptyState, Skeleton } from "../ui/Primitives";

export function LeaderboardTable({ matchId }: { matchId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["leaderboard", matchId],
    queryFn: () => api.getLeaderboard(matchId),
    refetchInterval: 15_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  const rows = data?.leaderboard ?? [];
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6 text-emerald-400" />}
        title="Leaderboard awaits first scored over"
        description="Submit a prediction before an over starts. Points post automatically once the over completes."
      />
    );
  }

  return (
    <div className="kb-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-navy-950/60 px-5 py-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-amber-400" />
          <h2 className="text-sm font-bold text-white">Match Leaderboard</h2>
        </div>
        <span className="text-[11px] text-slate-400">
          Tie-break: Points → Exact → Accuracy → Earliest
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3 font-semibold">Rank</th>
              <th className="px-3 py-3 font-semibold">Fan</th>
              <th className="px-3 py-3 text-right font-semibold">Pts</th>
              <th className="px-3 py-3 text-right font-semibold">Exact</th>
              <th className="px-3 py-3 text-right font-semibold">Accuracy</th>
              <th className="px-5 py-3 text-right font-semibold">Recent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rows.map((row) => (
              <tr key={row.userId} className="transition-colors hover:bg-navy-850/50">
                <td className="px-5 py-3.5 font-mono font-bold tabular-nums">
                  {row.rank <= 3 ? (
                    <span
                      className={clsx(
                        "inline-flex items-center gap-1",
                        row.rank === 1 && "text-amber-300",
                        row.rank === 2 && "text-slate-200",
                        row.rank === 3 && "text-orange-300"
                      )}
                    >
                      <Medal className="h-4 w-4" /> #{row.rank}
                    </span>
                  ) : (
                    <span className="text-slate-400">#{row.rank}</span>
                  )}
                </td>
                <td className="px-3 py-3.5 font-semibold text-white">{row.username}</td>
                <td className="px-3 py-3.5 text-right font-mono text-sm font-extrabold text-emerald-400 tabular-nums">
                  {row.totalPoints}
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                  {row.exactPredictions}/{row.scoredPredictions}
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                  {row.accuracy.toFixed(1)}%
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex justify-end gap-1">
                    {row.recentOutcomes.slice(0, 5).map((r, i) => (
                      <span
                        key={i}
                        title={`Over ${r.over}: ${r.outcome} (+${r.points})`}
                        className={clsx(
                          "inline-flex h-5 w-5 items-center justify-center rounded text-[9px] font-bold",
                          r.outcome === "EXACT" && "bg-emerald-500/20 text-emerald-300",
                          r.outcome === "ADJACENT" && "bg-amber-500/20 text-amber-300",
                          r.outcome === "MISS" && "bg-slate-800 text-slate-400"
                        )}
                      >
                        {r.points}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

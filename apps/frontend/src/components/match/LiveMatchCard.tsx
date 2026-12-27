import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import type { MatchSummary } from "../../lib/types";
import { LiveIndicator } from "./LiveIndicator";

export function LiveMatchCard({ match }: { match: MatchSummary }) {
  const inn1 = match.innings.find((i) => i.inningsNumber === 1);
  const inn2 = match.innings.find((i) => i.inningsNumber === 2);
  const activeInn =
    match.innings.find((i) => i.inningsNumber === match.currentInnings) ?? inn1;

  const progressPct =
    activeInn && match.totalOvers > 0
      ? Math.min(100, Math.round((activeInn.legalBalls / (match.totalOvers * 6)) * 100))
      : 0;

  const getTeamScore = (teamId: string) => {
    if (inn1?.battingTeam.id === teamId) return inn1;
    if (inn2?.battingTeam.id === teamId) return inn2;
    return null;
  };

  const teams = [match.homeTeam, match.awayTeam];

  return (
    <Link
      to={`/matches/${match.id}`}
      className="kb-card-hover kb-focus group flex flex-col justify-between p-5"
    >
      <div>
        {/* Top Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <LiveIndicator status={match.status} compact />
            <span className="truncate text-[11px] font-medium text-slate-400">
              {match.format} · {match.totalOvers} ov
            </span>
          </div>
          {match.status === "LIVE" && (
            <span className="font-mono text-[10px] font-semibold text-cyan-400 tabular-nums">
              Ball #{match.lastSeq}
            </span>
          )}
        </div>

        {/* Series & Venue */}
        <p className="mt-2.5 truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {match.series}
        </p>

        {/* Teams & Scores */}
        <div className="mt-3.5 space-y-3">
          {teams.map((team) => {
            const sc = getTeamScore(team.id);
            const isBattingNow =
              match.status === "LIVE" && activeInn?.battingTeam.id === team.id;

            return (
              <div key={team.id} className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-[11px] font-extrabold text-navy-950"
                    style={{ backgroundColor: team.primaryColor }}
                  >
                    {team.logoText}
                  </span>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-white">
                      {team.name}
                    </span>
                    {isBattingNow && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-accent"
                        aria-label="Batting now"
                      />
                    )}
                  </div>
                </div>

                {sc && sc.legalBalls > 0 ? (
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <span className="text-base font-bold text-white">
                      {sc.totalRuns}/{sc.wickets}
                    </span>
                    <span className="ml-1.5 text-[11px] text-slate-400">({sc.overs})</span>
                  </div>
                ) : sc && sc.status === "LIVE" ? (
                  <div className="shrink-0 font-mono text-sm font-bold text-white tabular-nums">
                    0/0 <span className="text-[11px] font-normal text-slate-400">(0.0)</span>
                  </div>
                ) : (
                  <span className="shrink-0 text-xs font-medium text-slate-500">Yet to bat</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Innings Progress Bar */}
        {match.status === "LIVE" && activeInn && (
          <div className="mt-4">
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Innings {match.currentInnings} · CRR{" "}
                <strong className="font-mono text-slate-200">
                  {activeInn.runRate.toFixed(2)}
                </strong>
              </span>
              {activeInn.targetRuns ? (
                <span className="font-mono text-amber-300">
                  Target {activeInn.targetRuns}
                </span>
              ) : (
                <span className="font-mono">{progressPct}%</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Situation + CTA */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-slate-400">
          {match.resultText ? (
            <span className="truncate font-semibold text-accent">{match.resultText}</span>
          ) : (
            <>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="truncate">{match.venue}</span>
            </>
          )}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent transition-transform duration-150 group-hover:translate-x-0.5">
          View Match <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Radio, ArrowRight } from "lucide-react";
import { api } from "../lib/api";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "../components/ui/Primitives";

export function MatchesPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["matches"],
    queryFn: () => api.listMatches(),
    refetchInterval: 8_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Matches</h1>
          <p className="text-sm text-slate-400">Live fixtures and upcoming games from PostgreSQL.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : isError ? (
        <ErrorState message="Unable to fetch matches from the server." onRetry={() => void refetch()} />
      ) : !data?.matches.length ? (
        <EmptyState
          title="No matches found"
          description="Run the database seed script to populate the always-live demo match."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.matches.map((match) => {
            const activeInn =
              match.innings.find((i) => i.inningsNumber === match.currentInnings) ??
              match.innings[0];
            return (
              <Link
                key={match.id}
                to={`/matches/${match.id}`}
                className="kb-card-hover kb-focus flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={match.status === "LIVE" ? "emerald" : match.status === "COMPLETED" ? "sky" : "slate"}>
                      {match.status === "LIVE" && <Radio className="h-3 w-3 animate-pulse" />}
                      {match.status}
                    </Badge>
                    <span className="font-mono text-[11px] text-slate-500">
                      {match.format} · {match.totalOvers} ov
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold text-white">{match.title}</h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                    {match.venue}
                  </p>

                  <div className="mt-4 space-y-2 rounded-xl border border-slate-800/80 bg-navy-950/70 p-3.5">
                    {match.innings.length === 0 ? (
                      <div className="text-xs text-slate-500">Yet to start</div>
                    ) : (
                      match.innings.map((inn) => (
                        <div key={inn.inningsNumber} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: inn.battingTeam.primaryColor }}
                            />
                            <span className="font-semibold text-slate-100">
                              {inn.battingTeam.shortName}
                            </span>
                          </div>
                          <div className="font-mono font-bold text-white tabular-nums">
                            {inn.totalRuns}/{inn.wickets}{" "}
                            <span className="text-xs font-normal text-slate-400">
                              ({inn.overs})
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="text-emerald-300 font-medium">
                    {match.resultText ??
                      (activeInn && match.status === "LIVE"
                        ? `CRR ${activeInn.runRate.toFixed(2)}`
                        : match.series)}
                  </span>
                  <Button variant="ghost" size="sm" className="pointer-events-none">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

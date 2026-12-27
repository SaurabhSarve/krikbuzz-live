import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "../lib/api";
import { LiveMatchCard } from "../components/match/LiveMatchCard";
import { MatchFilterBar, type MatchStatusFilter } from "../components/match/MatchFilterBar";
import { Button, EmptyState, ErrorState, Skeleton } from "../components/ui/Primitives";

const VALID_STATUS: ReadonlySet<string> = new Set(["ALL", "LIVE", "SCHEDULED", "COMPLETED"]);

export function MatchesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlStatus = searchParams.get("status")?.toUpperCase() ?? "ALL";
  const initialStatus = (VALID_STATUS.has(urlStatus) ? urlStatus : "ALL") as MatchStatusFilter;

  const [statusFilter, setStatusFilter] = useState<MatchStatusFilter>(initialStatus);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"live" | "recent" | "runs">("live");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const paramStatus = searchParams.get("status")?.toUpperCase() ?? "ALL";
    if (VALID_STATUS.has(paramStatus)) {
      setStatusFilter(paramStatus as MatchStatusFilter);
    }
    if (searchParams.get("focus") === "search") {
      const input = containerRef.current?.querySelector('input[type="search"]') as HTMLInputElement | null;
      input?.focus();
    }
  }, [searchParams]);

  const handleStatusChange = (next: MatchStatusFilter) => {
    setStatusFilter(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === "ALL") nextParams.delete("status");
    else nextParams.set("status", next);
    nextParams.delete("focus");
    setSearchParams(nextParams, { replace: true });
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["matches"],
    queryFn: () => api.listMatches(),
    refetchInterval: 6_000,
  });

  const allMatches = data?.matches ?? [];

  const counts = useMemo(
    () => ({
      ALL: allMatches.length,
      LIVE: allMatches.filter((m) => m.status === "LIVE").length,
      SCHEDULED: allMatches.filter((m) => m.status === "SCHEDULED").length,
      COMPLETED: allMatches.filter((m) => m.status === "COMPLETED").length,
    }),
    [allMatches]
  );

  const visibleMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = allMatches.filter((m) => {
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.homeTeam.name.toLowerCase().includes(q) ||
        m.awayTeam.name.toLowerCase().includes(q) ||
        m.homeTeam.shortName.toLowerCase().includes(q) ||
        m.awayTeam.shortName.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q) ||
        m.series.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "live") {
        const rank = (s: string) => (s === "LIVE" ? 0 : s === "SCHEDULED" ? 1 : 2);
        return rank(a.status) - rank(b.status);
      }
      if (sortBy === "runs") {
        const sumA = a.innings.reduce((acc, i) => acc + i.totalRuns, 0);
        const sumB = b.innings.reduce((acc, i) => acc + i.totalRuns, 0);
        return sumB - sumA;
      }
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
  }, [allMatches, statusFilter, searchQuery, sortBy]);

  const heading =
    statusFilter === "LIVE"
      ? "Live Matches"
      : statusFilter === "SCHEDULED"
      ? "Upcoming Fixtures"
      : statusFilter === "COMPLETED"
      ? "Recent Results"
      : "All Matches";

  return (
    <div ref={containerRef} className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-black tracking-tight text-white">
          {heading}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Real-time scores, schedules, and results synced directly from PostgreSQL.
        </p>
      </div>

      <MatchFilterBar
        statusFilter={statusFilter}
        onStatusChange={handleStatusChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        counts={counts}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : isError ? (
        <ErrorState
          message="Unable to fetch matches from the server."
          onRetry={() => void refetch()}
        />
      ) : visibleMatches.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title={`No ${statusFilter === "ALL" ? "" : statusFilter.toLowerCase() + " "}matches found`}
          description="Try switching the status filter or clearing your search query."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                handleStatusChange("ALL");
                setSearchQuery("");
              }}
            >
              Show All Matches
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleMatches.map((match) => (
            <LiveMatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </div>
  );
}

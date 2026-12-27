import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  MessageSquare,
  Radio,
  Search,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { api } from "../lib/api";
import { LiveIndicator } from "../components/match/LiveIndicator";
import { LiveMatchCard } from "../components/match/LiveMatchCard";
import { MatchFilterBar, type MatchStatusFilter } from "../components/match/MatchFilterBar";
import { Button, EmptyState, Skeleton } from "../components/ui/Primitives";

export function HomePage() {
  const [statusFilter, setStatusFilter] = useState<MatchStatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => api.listMatches(),
    refetchInterval: 6_000,
  });

  const allMatches = matchesQuery.data?.matches ?? [];
  const featuredMatch = allMatches.find((m) => m.status === "LIVE") ?? allMatches[0];
  const featuredInn =
    featuredMatch?.innings.find((i) => i.inningsNumber === featuredMatch.currentInnings) ??
    featuredMatch?.innings[0];

  const counts = useMemo(
    () => ({
      ALL: allMatches.length,
      LIVE: allMatches.filter((m) => m.status === "LIVE").length,
      SCHEDULED: allMatches.filter((m) => m.status === "SCHEDULED").length,
      COMPLETED: allMatches.filter((m) => m.status === "COMPLETED").length,
    }),
    [allMatches]
  );

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMatches.filter((m) => {
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.homeTeam.name.toLowerCase().includes(q) ||
        m.awayTeam.name.toLowerCase().includes(q) ||
        m.homeTeam.shortName.toLowerCase().includes(q) ||
        m.awayTeam.shortName.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q)
      );
    });
  }, [allMatches, statusFilter, searchQuery]);

  return (
    <div className="space-y-10">
      {/* Broadcast Hero */}
      <section className="kb-card kb-hero-grid relative overflow-hidden border-white/10 bg-navy-900 p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-accent/[0.07] blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <LiveIndicator status={counts.LIVE > 0 ? "LIVE" : "SCHEDULED"} />
              <span className="text-xs font-medium text-slate-400">
                {counts.LIVE > 0
                  ? `${counts.LIVE} live match${counts.LIVE > 1 ? "es" : ""} streaming now`
                  : "Match centre ready"}
              </span>
            </div>

            <h1 className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-[54px] leading-[1.06]">
              Every ball. Every moment.{" "}
              <span className="text-accent">Every match.</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Real-time cricket scores, race-free ball-by-ball replay, over-by-over fan
              predictions, moderated community chat, and fact-checked Gemini AI commentary.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link to={featuredMatch ? `/matches/${featuredMatch.id}` : "/matches"}>
                <Button size="lg">
                  <Radio className="h-4 w-4" /> Watch Live Matches
                </Button>
              </Link>
              <Link to="/matches">
                <Button variant="secondary" size="lg">
                  Explore Matches <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Featured Live Score Widget */}
          <div className="lg:col-span-5">
            {matchesQuery.isLoading ? (
              <Skeleton className="h-60 w-full" />
            ) : featuredMatch ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28 }}
                className="rounded-2xl border border-white/10 bg-navy-950/95 p-5 shadow-cardHover"
              >
                <div className="flex items-center justify-between gap-2">
                  <LiveIndicator status={featuredMatch.status} compact />
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {featuredMatch.format} · {featuredMatch.totalOvers} ov
                  </span>
                </div>

                <div className="mt-3.5 text-sm font-bold text-white">
                  {featuredMatch.title}
                </div>
                <div className="text-xs text-slate-400">{featuredMatch.venue}</div>

                {featuredInn ? (
                  <div className="mt-5 flex items-baseline justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-xl font-display text-xs font-extrabold text-navy-950"
                        style={{ backgroundColor: featuredInn.battingTeam.primaryColor }}
                      >
                        {featuredInn.battingTeam.shortName}
                      </span>
                      <div className="font-display text-4xl font-black text-white tabular-nums">
                        {featuredInn.totalRuns}/{featuredInn.wickets}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className="text-slate-200">{featuredInn.overs} ov</div>
                      <div className="text-accent">CRR {featuredInn.runRate.toFixed(2)}</div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-5 text-sm text-slate-400">Match yet to begin</p>
                )}

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Link to={`/matches/${featuredMatch.id}`}>
                    <Button size="sm" className="w-full">
                      Open Match
                    </Button>
                  </Link>
                  <Link to={`/matches/${featuredMatch.id}?tab=ask`}>
                    <Button variant="secondary" size="sm" className="w-full">
                      <Sparkles className="h-3.5 w-3.5 text-cyan-400" /> Ask AI
                    </Button>
                  </Link>
                </div>
              </motion.div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Live & Discover Matches */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              Matches Right Now
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Filter by status or search teams and venues in real time.
            </p>
          </div>
          <Link
            to="/matches"
            className="kb-focus inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-accent hover:underline"
          >
            Full Schedule <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <MatchFilterBar
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          counts={counts}
        />

        {matchesQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : filteredMatches.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching fixtures"
            description="No matches fit your current filter or search query. Clear filters to view all fixtures."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredMatches.map((match) => (
              <LiveMatchCard key={match.id} match={match} />
            ))}
          </div>
        )}
      </section>

      {/* Interactive Experience Highlights */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Radio,
            title: "Ball-by-Ball Live",
            desc: "Sub-second WebSocket updates with seamless reconnect replay.",
            to: "/matches/demo",
            tone: "text-red-400 bg-live-soft border-live/25",
          },
          {
            icon: Target,
            title: "Over Predictions",
            desc: "Call 0–5, 6–10, or 11+ before each over locks. Win 10 pts exact.",
            to: "/predictions",
            tone: "text-accent bg-accent-muted border-accent/25",
          },
          {
            icon: MessageSquare,
            title: "Live Fan Zone",
            desc: "React with fans in real time with AI-moderated community safety.",
            to: "/fan-zone",
            tone: "text-amber-300 bg-amber-500/10 border-amber-500/25",
          },
          {
            icon: Sparkles,
            title: "Ask the Match",
            desc: "Ask natural questions answered strictly from live database facts.",
            to: "/ask",
            tone: "text-cyan-400 bg-cyan-500/10 border-cyan-500/25",
          },
        ].map((item) => (
          <Link
            key={item.title}
            to={item.to}
            className="kb-card-hover kb-focus flex flex-col gap-3 p-5"
          >
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl border ${item.tone}`}
            >
              <item.icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.desc}</p>
            </div>
          </Link>
        ))}
      </section>

      {/* Compact Leaderboard Banner */}
      <section className="kb-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Compete on the Leaderboard</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Ranked deterministically by total points, exact hits, accuracy, and speed.
            </p>
          </div>
        </div>
        <Link to="/leaderboard">
          <Button variant="secondary" size="sm">
            View Leaderboard <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </section>
    </div>
  );
}

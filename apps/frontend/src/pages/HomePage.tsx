import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  MapPin,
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

const AI_SPOTLIGHT_PROMPTS = [
  "Who is dominating this match?",
  "Who is the top scorer?",
  "What happened in the last over?",
  "Summarize the current innings.",
];

export function HomePage() {
  const [statusFilter, setStatusFilter] = useState<MatchStatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => api.listMatches(),
    refetchInterval: 6_000,
  });

  const allMatches = matchesQuery.data?.matches ?? [];
  const featuredLive = allMatches.find((m) => m.status === "LIVE") ?? allMatches[0];
  const featuredInn =
    featuredLive?.innings.find((i) => i.inningsNumber === featuredLive.currentInnings) ??
    featuredLive?.innings[0];
  const featuredInn1 = featuredLive?.innings.find((i) => i.inningsNumber === 1);
  const featuredProgress =
    featuredLive && featuredInn && featuredLive.totalOvers > 0
      ? Math.min(100, Math.round((featuredInn.legalBalls / (featuredLive.totalOvers * 6)) * 100))
      : 0;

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
        m.venue.toLowerCase().includes(q) ||
        m.series.toLowerCase().includes(q)
      );
    });
  }, [allMatches, statusFilter, searchQuery]);

  const upcomingMatches = allMatches.filter((m) => m.status === "SCHEDULED");
  const isFiltered = statusFilter !== "ALL" || searchQuery.trim().length > 0;

  return (
    <div className="space-y-10">
      {/* 1. CINEMATIC STADIUM HERO (Compact so live match peeks above the fold) */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 shadow-cardHover">
        <img
          src="/hero-stadium.jpg"
          alt="Illuminated night cricket stadium under floodlights"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/80 to-navy-950/40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-navy-950/30"
        />

        <div className="relative px-6 py-10 sm:px-10 sm:py-12 lg:px-12 lg:py-14">
          <div className="max-w-2xl space-y-5">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28 }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <LiveIndicator status={counts.LIVE > 0 ? "LIVE" : "SCHEDULED"} />
              <span className="text-xs font-semibold tracking-wide text-slate-200">
                {counts.LIVE > 0
                  ? `${counts.LIVE} match${counts.LIVE > 1 ? "es" : ""} live right now`
                  : "Match centre ready"}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.05 }}
              className="font-display text-4xl font-black uppercase tracking-tight text-white sm:text-5xl lg:text-6xl leading-[0.98]"
            >
              Cricket <span className="text-accent">never</span>
              <br />
              stops.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.1 }}
              className="max-w-lg text-sm leading-relaxed text-slate-200/90 sm:text-base"
            >
              Every ball. Every boundary. Every moment. Follow the game live with real-time
              broadcast timelines and Gemini Match AI.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.14 }}
              className="flex flex-wrap gap-3 pt-1"
            >
              <Link to={featuredLive ? `/matches/${featuredLive.id}` : "/matches?status=LIVE"}>
                <Button size="lg">
                  <Radio className="h-4 w-4" /> Explore Live Matches
                </Button>
              </Link>
              <Link to="/ask">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-white/25 bg-navy-950/60 text-white backdrop-blur-sm hover:border-cyan-400 hover:text-cyan-300"
                >
                  <Sparkles className="h-4 w-4 text-cyan-400" /> Ask AI
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED LIVE MATCH BROADCAST SHOWCASE */}
      {matchesQuery.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        featuredLive &&
        !isFiltered && (
          <section aria-label="Featured live match" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-4 w-1 rounded-full bg-accent" aria-hidden="true" />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  Featured Broadcast
                </h2>
              </div>
              <Link
                to="/matches?status=LIVE"
                className="kb-focus inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-accent hover:underline"
              >
                All Live <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-navy-900 shadow-cardHover">
              <img
                src="/match-banner.jpg"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-navy-950/65 via-navy-950/65 to-navy-900/90"
              />

              <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                {/* Match Info & Giant Score */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <LiveIndicator status={featuredLive.status} />
                    <span className="text-xs font-semibold text-slate-300">
                      {featuredLive.series}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-xs text-slate-400">
                      {featuredLive.format} ({featuredLive.totalOvers} ov)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-2xl font-display text-sm font-black text-navy-950 shadow-lg"
                        style={{
                          backgroundColor:
                            featuredInn?.battingTeam.primaryColor ??
                            featuredLive.homeTeam.primaryColor,
                        }}
                      >
                        {featuredInn?.battingTeam.shortName ?? featuredLive.homeTeam.logoText}
                      </div>
                      <div>
                        <div className="font-display text-xl font-black text-white sm:text-2xl">
                          {featuredInn?.battingTeam.name ?? featuredLive.homeTeam.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <MapPin className="h-3 w-3 text-accent/80" />
                          {featuredLive.venue}
                        </div>
                      </div>
                    </div>
                  </div>

                  {featuredInn && (
                    <div className="flex flex-wrap items-baseline gap-4 pt-1">
                      <span className="font-display text-5xl font-black text-white tabular-nums sm:text-6xl leading-none">
                        {featuredInn.totalRuns}/{featuredInn.wickets}
                      </span>
                      <span className="font-mono text-lg font-bold text-slate-300 tabular-nums">
                        ({featuredInn.overs} ov)
                      </span>
                      <span className="rounded-full border border-accent/30 bg-accent-muted px-3 py-1 font-mono text-xs font-bold text-accent tabular-nums">
                        CRR {featuredInn.runRate.toFixed(2)}
                      </span>
                    </div>
                  )}

                  {featuredLive.resultText ? (
                    <p className="text-sm font-bold text-accent">{featuredLive.resultText}</p>
                  ) : featuredInn?.targetRuns ? (
                    <p className="text-xs font-semibold text-amber-300">
                      Chasing {featuredInn.targetRuns}
                      {featuredInn1
                        ? ` · 1st Inn ${featuredInn1.battingTeam.shortName} ${featuredInn1.totalRuns}/${featuredInn1.wickets}`
                        : ""}
                    </p>
                  ) : null}
                </div>

                {/* Right Action & Progress Column */}
                <div className="lg:col-span-5 space-y-4">
                  {featuredLive.status === "LIVE" && featuredInn && (
                    <div className="rounded-2xl border border-white/[0.08] bg-navy-950/75 p-4">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Innings {featuredLive.currentInnings} progress</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {featuredProgress}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-accent to-cyan-400 transition-all duration-500"
                          style={{ width: `${featuredProgress}%` }}
                        />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                        <span>Seq #{featuredLive.lastSeq}</span>
                        <span>vs {featuredInn.bowlingTeam.name}</span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <Link to={`/matches/${featuredLive.id}`} className="col-span-2">
                      <Button size="lg" className="w-full">
                        Watch Live Broadcast <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Link to={`/matches/${featuredLive.id}?tab=commentary`}>
                      <Button variant="secondary" size="sm" className="w-full">
                        Commentary
                      </Button>
                    </Link>
                    <Link to={`/matches/${featuredLive.id}?tab=scorecard`}>
                      <Button variant="secondary" size="sm" className="w-full">
                        Scorecard
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )
      )}

      {/* 3. DISCOVER & FILTER ALL FIXTURES */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 rounded-full bg-cyan-400" aria-hidden="true" />
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                Match Centre
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Search teams or venues and filter live, upcoming, or completed fixtures.
            </p>
          </div>
          <Link
            to="/matches"
            className="kb-focus inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-cyan-400 hover:underline"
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
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
        ) : filteredMatches.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching fixtures"
            description="Try clearing your search term or switching back to All matches."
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

      {/* 4. EDITORIAL ASK AI SPOTLIGHT */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-navy-900 via-navy-900 to-[#07202b] p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" /> Gemini Match Companion
            </div>
            <h2 className="font-display text-2xl font-black text-white sm:text-3xl leading-tight">
              Ask the match anything. Get fact-checked answers instantly.
            </h2>
            <p className="text-sm text-slate-300">
              Every statistic is verified directly against PostgreSQL before Gemini crafts the
              response. Tap any question to jump right in.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {AI_SPOTLIGHT_PROMPTS.map((q) => (
                <Link
                  key={q}
                  to={`/ask?q=${encodeURIComponent(q)}`}
                  className="kb-focus group flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-navy-950/70 px-4 py-3.5 text-xs font-semibold text-slate-100 transition-all hover:border-cyan-400/50 hover:bg-navy-950"
                >
                  <span>{q}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-cyan-400 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAN ENGAGEMENT DUO (Predictions + Discussions / Upcoming) */}
      <section className="grid gap-5 md:grid-cols-2">
        <Link
          to="/predictions"
          className="kb-card-hover kb-focus group flex flex-col justify-between gap-5 p-6"
        >
          <div className="space-y-2">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-accent/25 bg-accent-muted text-accent">
              <Target className="h-5 w-5" />
            </div>
            <h3 className="font-display text-xl font-extrabold text-white">
              Predict Every Over
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              Call 0–5, 6–10, or 11+ runs before the over locks. Score 10 points for an exact
              call, 3 points for adjacent, and climb the live leaderboard.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.06] pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-amber-300" /> Live match rankings
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-accent group-hover:translate-x-0.5 transition-transform">
              Make a Pick <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>

        <Link
          to="/fan-zone"
          className="kb-card-hover kb-focus group flex flex-col justify-between gap-5 p-6"
        >
          <div className="space-y-2">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-300">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h3 className="font-display text-xl font-extrabold text-white">
              Join The Fan Zone
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              React ball-by-ball with fans in real time. Protected by server-side rate limits
              and Gemini AI content moderation.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.06] pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <CalendarClock className="h-3.5 w-3.5 text-cyan-400" />{" "}
              {upcomingMatches.length} upcoming fixture{upcomingMatches.length === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-amber-300 group-hover:translate-x-0.5 transition-transform">
              Enter Chat <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      </section>
    </div>
  );
}

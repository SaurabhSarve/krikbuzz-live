import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { api } from "../lib/api";
import { Badge, Button, Skeleton } from "../components/ui/Primitives";

export function HomePage() {
  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => api.listMatches(),
    refetchInterval: 8_000,
  });

  const demoMatch =
    matchesQuery.data?.matches.find((m) => m.id === "demo") ??
    matchesQuery.data?.matches[0];

  const activeInn =
    demoMatch?.innings.find((i) => i.inningsNumber === demoMatch.currentInnings) ??
    demoMatch?.innings[0];

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="kb-card relative overflow-hidden border-emerald-500/20 p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <Badge tone="emerald">
              <Radio className="h-3 w-3 animate-pulse" /> Always-Live Demo Match Running
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-[1.1]">
              Your Cricket. <span className="text-emerald-400">Your Moment.</span> Live.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Real-time ball-by-ball broadcasting powered by race-free WebSocket replay,
              over-by-over fan predictions, AI-moderated chat, and fact-grounded Gemini
              insights straight from PostgreSQL.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/matches/demo">
                <Button size="lg">
                  Watch Live Match <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/predictions">
                <Button variant="secondary" size="lg">
                  Make a Prediction
                </Button>
              </Link>
            </div>
          </div>

          {/* Live Featured Match Card */}
          <div className="lg:col-span-5">
            {matchesQuery.isLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : demoMatch && activeInn ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-slate-700/70 bg-navy-950/90 p-5 shadow-broadcast"
              >
                <div className="flex items-center justify-between">
                  <Badge tone={demoMatch.status === "LIVE" ? "emerald" : "slate"}>
                    {demoMatch.status}
                  </Badge>
                  <span className="font-mono text-[11px] text-slate-400">
                    Seq #{demoMatch.lastSeq}
                  </span>
                </div>

                <div className="mt-4 text-sm font-bold text-white">{demoMatch.title}</div>
                <div className="text-xs text-slate-400">{demoMatch.venue}</div>

                <div className="mt-5 flex items-baseline justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-black text-navy-950"
                      style={{ backgroundColor: activeInn.battingTeam.primaryColor }}
                    >
                      {activeInn.battingTeam.shortName}
                    </span>
                    <div className="font-mono text-3xl font-extrabold text-white tabular-nums">
                      {activeInn.totalRuns}/{activeInn.wickets}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs text-slate-300 tabular-nums">
                    <div>{activeInn.overs} ov</div>
                    <div className="text-emerald-400">CRR {activeInn.runRate.toFixed(2)}</div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Link to={`/matches/${demoMatch.id}`}>
                    <Button variant="primary" size="sm" className="w-full">
                      Match Centre
                    </Button>
                  </Link>
                  <Link to={`/matches/${demoMatch.id}?tab=ask`}>
                    <Button variant="secondary" size="sm" className="w-full">
                      <Sparkles className="h-3.5 w-3.5" /> Ask AI
                    </Button>
                  </Link>
                </div>
              </motion.div>
            ) : (
              <div className="kb-card p-6 text-center text-sm text-slate-400">
                Connecting to Krikbuzz Live backend…
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Zap,
            title: "Race-Free Replay",
            desc: "Buffer-before-query WebSocket handoff guarantees zero missed balls on reconnect.",
            to: "/matches/demo",
            tone: "text-emerald-400",
          },
          {
            icon: Target,
            title: "Over Predictions",
            desc: "Predict 0–5, 6–10, or 11+ before every over. 10 pts exact, 3 pts adjacent.",
            to: "/predictions",
            tone: "text-sky-400",
          },
          {
            icon: MessageSquare,
            title: "AI-Safe Fan Zone",
            desc: "Real-time fan chat with 5/10s rate limits and HTTP 422 abuse moderation.",
            to: "/fan-zone",
            tone: "text-amber-400",
          },
          {
            icon: Sparkles,
            title: "Grounded Match AI",
            desc: "Ask natural questions backed strictly by PostgreSQL stats — never hallucinated.",
            to: "/ask",
            tone: "text-indigo-400",
          },
        ].map((f) => (
          <Link key={f.title} to={f.to} className="kb-card-hover kb-focus p-5 flex flex-col gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-800">
              <f.icon className={`h-5 w-5 ${f.tone}`} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">{f.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{f.desc}</p>
            </div>
          </Link>
        ))}
      </section>

      {/* Quick Actions Strip */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="kb-card p-6 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Trophy className="h-4 w-4" /> Top Predictors
            </div>
            <h3 className="mt-1 text-base font-bold text-white">Live Match Leaderboard</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Deterministic tie-breakers: points, exact hits, accuracy, earliest score.
            </p>
          </div>
          <Link to="/leaderboard" className="shrink-0">
            <Button variant="secondary" size="sm">
              View Ranks
            </Button>
          </Link>
        </div>

        <div className="kb-card p-6 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <ShieldCheck className="h-4 w-4" /> Always Verified
            </div>
            <h3 className="mt-1 text-base font-bold text-white">Offline PWA Ready</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              View your last synchronized scorecard offline with clear sync timestamps.
            </p>
          </div>
          <Link to="/settings" className="shrink-0">
            <Button variant="secondary" size="sm">
              Settings
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

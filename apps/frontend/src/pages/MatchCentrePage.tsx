import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import clsx from "clsx";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  FileText,
  MessageSquare,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  StepForward,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useLiveMatch } from "../hooks/useLiveMatch";
import { Scoreboard } from "../components/match/Scoreboard";
import { BatterBowlerCards } from "../components/match/BatterBowlerCards";
import { MatchInfoCard } from "../components/match/MatchInfoCard";
import { CommentaryFeed } from "../components/match/CommentaryFeed";
import { ScorecardTable } from "../components/match/ScorecardTable";
import { SquadsPanel } from "../components/match/SquadsPanel";
import { PredictionPanel } from "../components/predictions/PredictionPanel";
import { LeaderboardTable } from "../components/predictions/LeaderboardTable";
import { ChatPanel } from "../components/chat/ChatPanel";
import { AskMatchPanel } from "../components/ai/AskMatchPanel";
import { InningsSummaryCard } from "../components/ai/InningsSummaryCard";
import { Button, ErrorState, Skeleton } from "../components/ui/Primitives";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";

// Lazy-load Recharts bundle so Opening Live Match / Overview stays fast on mobile
const MatchCharts = lazy(() =>
  import("../components/match/MatchCharts").then((m) => ({ default: m.MatchCharts }))
);

const TABS = [
  { id: "overview", label: "Overview", icon: Radio },
  { id: "scorecard", label: "Scorecard", icon: FileText },
  { id: "commentary", label: "Commentary", icon: Activity },
  { id: "squads", label: "Squads", icon: Users },
  { id: "stats", label: "Stats", icon: BarChart3 },
  { id: "predict", label: "Predict", icon: Target },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "ask", label: "Ask AI", icon: Sparkles },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function MatchCentrePage({
  fixedMatchId,
  defaultTab,
}: {
  fixedMatchId?: string;
  defaultTab?: TabId;
}) {
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const matchId = fixedMatchId ?? params.id ?? "demo";
  const rawTab = searchParams.get("tab");
  const mappedInitial = rawTab === "live" ? "overview" : rawTab;
  const initialTab =
    (mappedInitial as TabId | null) ?? defaultTab ?? "overview";

  const [tab, setTab] = useState<TabId>(
    TABS.some((t) => t.id === initialTab) ? initialTab : "overview"
  );
  const [selectedInnings, setSelectedInnings] = useState<number | null>(null);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  // Sync active tab when navigating directly between /predictions, /leaderboard, /fan-zone, /ask
  useEffect(() => {
    if (defaultTab) {
      setTab(defaultTab);
    }
  }, [defaultTab]);

  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const {
    scorecard,
    isLoading,
    isError,
    refetch,
    wsState,
    lastBallPulse,
    liveChatMessages,
    offlineSnapshotAt,
  } = useLiveMatch(matchId);

  const adminSimMutation = useMutation({
    mutationFn: (action: "step" | "pause" | "resume" | "restart") =>
      api.simulate(matchId, { action, count: 1 }),
    onSuccess: (_res, action) => {
      showToast({
        tone: "success",
        title:
          action === "step"
            ? "Delivery recorded"
            : action === "pause"
            ? "Simulator paused"
            : action === "resume"
            ? "Simulator resumed"
            : "New match cycle started",
      });
      void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
    onError: () => {
      showToast({ tone: "error", title: "Simulator command failed" });
    },
  });

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const activeEl = tabRefs.current[tab];
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    }
  }, [tab]);

  const handleTabChange = (next: TabId) => {
    setTab(next);
    if (!fixedMatchId) {
      setSearchParams({ tab: next }, { replace: true });
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = TABS.findIndex((t) => t.id === tab);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const nextTab = TABS[nextIdx].id;
      handleTabChange(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-60 w-full" />
        <Skeleton className="h-12 w-full" />
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-8" />
          <Skeleton className="h-72 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !scorecard) {
    return (
      <ErrorState
        title="Match unavailable"
        message={`Could not load match "${matchId}". Make sure the backend server is running.`}
        onRetry={() => void refetch()}
      />
    );
  }

  const activeInningsNum = selectedInnings ?? scorecard.currentInnings;
  const shownInnings =
    scorecard.innings.find((i) => i.inningsNumber === activeInningsNum) ??
    scorecard.innings[scorecard.innings.length - 1];

  return (
    <div className="space-y-5">
      {/* Clear Back Navigation for Mobile & First-Time Users */}
      {!fixedMatchId && (
        <Link
          to="/matches"
          className="kb-focus inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Matches
        </Link>
      )}

      {/* Broadcast Scoreboard Hero */}
      <Scoreboard
        scorecard={scorecard}
        wsState={wsState}
        lastBallPulse={lastBallPulse}
        offlineSnapshotAt={offlineSnapshotAt}
      />

      {/* Server-authorized Admin Simulator Controls */}
      {user?.role === "admin" && (
        <div className="kb-card flex flex-wrap items-center justify-between gap-3 border-amber-500/35 bg-amber-950/15 px-4 py-3">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Admin Simulator Controls
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={adminSimMutation.isPending}
              onClick={() => adminSimMutation.mutate("step")}
            >
              <StepForward className="h-3.5 w-3.5" /> Next Ball
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                adminSimMutation.mutate(scorecard.simPaused ? "resume" : "pause")
              }
            >
              {scorecard.simPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" /> Resume
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              )}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setConfirmRestartOpen(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" /> New Cycle
            </Button>
          </div>
        </div>
      )}

      {/* Animated Match Tab Strip */}
      <div
        role="tablist"
        aria-label="Match sections"
        onKeyDown={handleTabKeyDown}
        className="flex gap-1 overflow-x-auto no-scrollbar rounded-2xl border border-white/[0.08] bg-navy-900 p-1.5"
      >
        {TABS.map((t) => {
          const isActive = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              id={`tab-${t.id}`}
              role="tab"
              type="button"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              aria-controls={`panel-${t.id}`}
              onClick={() => handleTabChange(t.id)}
              className={clsx(
                "kb-focus relative flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors",
                isActive ? "text-navy-950" : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="matchActiveTab"
                  transition={{ type: "spring", stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded-xl bg-accent"
                  aria-hidden="true"
                />
              )}
              <t.icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Innings Switcher (Scorecard & Stats) */}
      {(tab === "scorecard" || tab === "stats") && scorecard.innings.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {scorecard.innings.map((inn) => (
            <button
              key={inn.inningsNumber}
              type="button"
              onClick={() => setSelectedInnings(inn.inningsNumber)}
              className={clsx(
                "kb-focus min-h-[38px] rounded-full border px-4 text-xs font-semibold transition-colors",
                shownInnings?.inningsNumber === inn.inningsNumber
                  ? "border-accent/40 bg-accent-muted text-accent"
                  : "border-white/10 bg-navy-900 text-slate-400 hover:text-white"
              )}
            >
              Inn {inn.inningsNumber}: {inn.battingTeam.shortName} {inn.totalRuns}/
              {inn.wickets} ({inn.overs})
            </button>
          ))}
        </div>
      )}

      {/* Tab Body */}
      <motion.div
        key={tab}
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="kb-focus rounded-2xl"
      >
        {tab === "overview" && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-8">
              {scorecard.status !== "SCHEDULED" && shownInnings && (
                <BatterBowlerCards innings={shownInnings} />
              )}
              {scorecard.status !== "SCHEDULED" && (
                <InningsSummaryCard matchId={matchId} />
              )}
              <CommentaryFeed balls={scorecard.recentBalls.slice(0, 12)} />
            </div>
            <div className="space-y-5 lg:col-span-4">
              <PredictionPanel scorecard={scorecard} />
              <MatchInfoCard scorecard={scorecard} />
            </div>
          </div>
        )}

        {tab === "scorecard" && shownInnings && (
          <ScorecardTable
            innings={shownInnings}
            matchStatus={scorecard.status}
            tossSummary={
              scorecard.tossWinnerName && scorecard.tossDecision
                ? `${scorecard.tossWinnerName} chose to ${scorecard.tossDecision.toLowerCase()}`
                : null
            }
          />
        )}
        {tab === "commentary" && <CommentaryFeed balls={scorecard.recentBalls} />}
        {tab === "squads" && <SquadsPanel scorecard={scorecard} />}
        {tab === "stats" && shownInnings && (
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>
            <MatchCharts innings={shownInnings} />
          </Suspense>
        )}
        {tab === "predict" && <PredictionPanel scorecard={scorecard} />}
        {tab === "leaderboard" && <LeaderboardTable matchId={matchId} />}
        {tab === "chat" && (
          <ChatPanel
            matchId={matchId}
            liveMessages={liveChatMessages}
            wsState={wsState}
          />
        )}
        {tab === "ask" && <AskMatchPanel matchId={matchId} />}
      </motion.div>

      <ConfirmDialog
        open={confirmRestartOpen}
        title="Start new demo match cycle?"
        description="This starts a fresh innings cycle while preserving monotonic WebSocket sequence numbers and historical leaderboard scores."
        confirmLabel="Start New Cycle"
        onConfirm={() => adminSimMutation.mutate("restart")}
        onClose={() => setConfirmRestartOpen(false)}
      />
    </div>
  );
}

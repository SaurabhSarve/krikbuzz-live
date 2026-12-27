import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  Activity,
  BarChart3,
  FileText,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  StepForward,
  Target,
  Trophy,
  Radio,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLiveMatch } from "../hooks/useLiveMatch";
import { Scoreboard } from "../components/match/Scoreboard";
import { BatterBowlerCards } from "../components/match/BatterBowlerCards";
import { CommentaryFeed } from "../components/match/CommentaryFeed";
import { ScorecardTable } from "../components/match/ScorecardTable";
import { MatchCharts } from "../components/match/MatchCharts";
import { PredictionPanel } from "../components/predictions/PredictionPanel";
import { LeaderboardTable } from "../components/predictions/LeaderboardTable";
import { ChatPanel } from "../components/chat/ChatPanel";
import { AskMatchPanel } from "../components/ai/AskMatchPanel";
import { InningsSummaryCard } from "../components/ai/InningsSummaryCard";
import { Button, ErrorState, Skeleton } from "../components/ui/Primitives";

const TABS = [
  { id: "live", label: "Live", icon: Radio },
  { id: "scorecard", label: "Scorecard", icon: FileText },
  { id: "commentary", label: "Commentary", icon: Activity },
  { id: "stats", label: "Stats", icon: BarChart3 },
  { id: "predict", label: "Predict", icon: Target },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "ask", label: "Ask AI", icon: Sparkles },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function MatchCentrePage({ fixedMatchId, defaultTab }: { fixedMatchId?: string; defaultTab?: TabId }) {
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const matchId = fixedMatchId ?? params.id ?? "demo";
  const initialTab = (searchParams.get("tab") as TabId | null) ?? defaultTab ?? "live";
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === initialTab) ? initialTab : "live");
  const [selectedInnings, setSelectedInnings] = useState<number | null>(null);

  const { user } = useAuth();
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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
  });

  const handleTabChange = (next: TabId) => {
    setTab(next);
    if (!fixedMatchId) {
      setSearchParams({ tab: next }, { replace: true });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-72 w-full" />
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
      {/* Live Scoreboard */}
      <Scoreboard
        scorecard={scorecard}
        wsState={wsState}
        lastBallPulse={lastBallPulse}
        offlineSnapshotAt={offlineSnapshotAt}
      />

      {/* Server-authorized Admin Simulator Toolbar (NEVER rendered for fans) */}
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
              onClick={() => adminSimMutation.mutate(scorecard.simPaused ? "resume" : "pause")}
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
              onClick={() => adminSimMutation.mutate("restart")}
            >
              <RotateCcw className="h-3.5 w-3.5" /> New Cycle
            </Button>
          </div>
        </div>
      )}

      {/* Horizontal Tab Strip */}
      <div
        role="tablist"
        aria-label="Match views"
        className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-800/80 bg-navy-900/80 p-1.5"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => handleTabChange(t.id)}
            className={clsx(
              "kb-focus flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all",
              tab === t.id
                ? "bg-emerald-500 text-navy-950 shadow-emeraldGlow"
                : "text-slate-300 hover:bg-navy-800 hover:text-white"
            )}
          >
            <t.icon className="h-3.5 w-3.5" aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Innings Selector for Scorecard / Stats */}
      {(tab === "scorecard" || tab === "stats") && scorecard.innings.length > 1 && (
        <div className="flex gap-2">
          {scorecard.innings.map((inn) => (
            <button
              key={inn.inningsNumber}
              type="button"
              onClick={() => setSelectedInnings(inn.inningsNumber)}
              className={clsx(
                "kb-focus rounded-xl border px-3.5 py-1.5 text-xs font-semibold",
                shownInnings?.inningsNumber === inn.inningsNumber
                  ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-800 bg-navy-900 text-slate-400 hover:text-white"
              )}
            >
              Inn {inn.inningsNumber}: {inn.battingTeam.shortName} {inn.totalRuns}/{inn.wickets}
            </button>
          ))}
        </div>
      )}

      {/* Tab Content */}
      {tab === "live" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            {shownInnings && <BatterBowlerCards innings={shownInnings} />}
            <InningsSummaryCard matchId={matchId} />
            <CommentaryFeed balls={scorecard.recentBalls.slice(0, 15)} />
          </div>
          <div className="space-y-5 lg:col-span-4">
            <PredictionPanel scorecard={scorecard} />
          </div>
        </div>
      )}

      {tab === "scorecard" && shownInnings && <ScorecardTable innings={shownInnings} />}
      {tab === "commentary" && <CommentaryFeed balls={scorecard.recentBalls} />}
      {tab === "stats" && shownInnings && <MatchCharts innings={shownInnings} />}
      {tab === "predict" && <PredictionPanel scorecard={scorecard} />}
      {tab === "leaderboard" && <LeaderboardTable matchId={matchId} />}
      {tab === "chat" && <ChatPanel matchId={matchId} liveMessages={liveChatMessages} />}
      {tab === "ask" && <AskMatchPanel matchId={matchId} />}
    </div>
  );
}

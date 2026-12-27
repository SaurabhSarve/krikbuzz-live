import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { MatchWebSocketClient } from "../lib/ws";
import { loadScorecardSnapshot, saveScorecardSnapshot } from "../lib/offlineCache";
import type { BallItem, ChatMessageItem, MatchScorecard, WsConnectionState } from "../lib/types";

export function useLiveMatch(matchId: string) {
  const queryClient = useQueryClient();
  const [wsState, setWsState] = useState<WsConnectionState>("connecting");
  const [lastBallPulse, setLastBallPulse] = useState<BallItem | null>(null);
  const [liveChatMessages, setLiveChatMessages] = useState<ChatMessageItem[]>([]);
  const [offlineSnapshotAt, setOfflineSnapshotAt] = useState<string | null>(null);
  const wsClientRef = useRef<MatchWebSocketClient | null>(null);

  const query = useQuery<MatchScorecard>({
    queryKey: ["match", matchId],
    queryFn: async () => {
      try {
        const data = await api.getMatchScorecard(matchId);
        saveScorecardSnapshot(matchId, data);
        setOfflineSnapshotAt(null);
        return data;
      } catch (err) {
        const cached = loadScorecardSnapshot(matchId);
        if (cached && !navigator.onLine) {
          setOfflineSnapshotAt(cached.savedAt);
          return cached.scorecard;
        }
        throw err;
      }
    },
    refetchOnWindowFocus: true,
    retry: 2,
  });

  // Push browser notification on wickets if opted in
  const maybeNotifyWicket = (ball: BallItem) => {
    if (!ball.isWicket) return;
    if (localStorage.getItem("krikbuzz_wicket_alerts") !== "true") return;
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("WICKET! — Krikbuzz Live", {
        body: `${ball.dismissedPlayerName ?? ball.strikerName} is out! Score: ${ball.scoreAfterRuns}/${ball.scoreAfterWickets} (${ball.overLabel})`,
        icon: "/icon.svg",
      });
    }
  };

  // Reset transient match UI state when navigating between matches
  useEffect(() => {
    setLastBallPulse(null);
    setLiveChatMessages([]);
    setOfflineSnapshotAt(null);
  }, [matchId]);

  // Keep a SINGLE persistent WebSocket connection per matchId (zero reconnect churn per ball!)
  useEffect(() => {
    const initialSeq = queryClient.getQueryData<MatchScorecard>(["match", matchId])?.lastSeq ?? 0;

    const client = new MatchWebSocketClient(matchId, initialSeq, {
      onStatusChange: (status) => setWsState(status),
      onBall: (ball) => {
        setLastBallPulse(ball);
        maybeNotifyWicket(ball);
        // Immediately refresh authoritative scorecard projection from backend
        void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
        void queryClient.invalidateQueries({ queryKey: ["matches"] });
      },
      onCommentary: ({ ballId, seq, text, source }) => {
        queryClient.setQueryData<MatchScorecard>(["match", matchId], (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            recentBalls: prev.recentBalls.map((b) =>
              b.id === ballId || b.seq === seq
                ? { ...b, commentary: text, commentarySource: source }
                : b
            ),
          };
        });
      },
      onChat: (msg) => {
        setLiveChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      },
      onMatchState: () => {
        void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
        void queryClient.invalidateQueries({ queryKey: ["matches"] });
      },
      onPredictionsScored: () => {
        void queryClient.invalidateQueries({ queryKey: ["leaderboard", matchId] });
        void queryClient.invalidateQueries({ queryKey: ["predictions", matchId] });
      },
    });

    wsClientRef.current = client;
    client.start();

    return () => {
      client.stop();
      wsClientRef.current = null;
    };
  }, [matchId, queryClient]);

  // Advance client's deduplication watermark whenever HTTP scorecard reports a newer seq
  useEffect(() => {
    if (typeof query.data?.lastSeq === "number") {
      wsClientRef.current?.updateKnownSeq(query.data.lastSeq);
    }
  }, [query.data?.lastSeq]);

  return {
    scorecard: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    wsState,
    lastBallPulse,
    liveChatMessages,
    offlineSnapshotAt,
  };
}

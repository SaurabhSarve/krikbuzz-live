import type {
  BallItem,
  ChatMessageItem,
  InningsSummary,
  LeaderboardEntry,
  MatchScorecard,
  MatchSummary,
  PredictionBucketLabel,
  PredictionRecord,
  User,
  UserStatistics,
} from "./types";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";
export const TOKEN_STORAGE_KEY = "krikbuzz_auth_token";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error || `Request failed (${res.status})`,
      data?.code
    );
  }

  return data as T;
}

export const api = {
  // Auth
  signup: (payload: { email: string; password: string; name: string }) =>
    request<{ token: string; user: User }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  getProfile: () =>
    request<{
      user: User;
      statistics: UserStatistics;
      recentPredictions: PredictionRecord[];
    }>("/api/auth/me"),

  // Matches
  listMatches: () => request<{ matches: MatchSummary[] }>("/api/matches"),
  getMatchScorecard: (matchId: string) =>
    request<MatchScorecard>(`/api/matches/${encodeURIComponent(matchId)}`),
  getBallsSince: (matchId: string, since: number) =>
    request<{ balls: BallItem[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`
    ),
  getInningsSummary: (matchId: string, innings?: number) =>
    request<InningsSummary>(
      `/api/matches/${encodeURIComponent(matchId)}/summary${innings ? `?innings=${innings}` : ""}`
    ),

  // Predictions & Leaderboard
  submitPrediction: (
    matchId: string,
    payload: { innings: number; over: number; bucket: PredictionBucketLabel }
  ) =>
    request<PredictionRecord>(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMyPredictions: (matchId: string) =>
    request<{ predictions: PredictionRecord[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions/me`
    ),
  getLeaderboard: (matchId: string) =>
    request<{
      matchId: string;
      tieBreakerRule: string;
      leaderboard: LeaderboardEntry[];
    }>(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`),

  // Chat
  getChatHistory: (matchId: string) =>
    request<{ messages: ChatMessageItem[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`
    ),
  postChat: (matchId: string, text: string) =>
    request<ChatMessageItem>(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  // Ask the Match AI
  askMatch: (matchId: string, question: string) =>
    request<{ answer: string; intent?: string; provider?: string }>(
      `/api/matches/${encodeURIComponent(matchId)}/ask`,
      {
        method: "POST",
        body: JSON.stringify({ question }),
      }
    ),

  // Admin simulator control
  simulate: (
    matchId: string,
    payload: { action?: "step" | "pause" | "resume" | "restart"; count?: number }
  ) =>
    request<{ ok: boolean; count?: number; simPaused?: boolean; restarted?: boolean }>(
      `/api/matches/${encodeURIComponent(matchId)}/simulate`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};

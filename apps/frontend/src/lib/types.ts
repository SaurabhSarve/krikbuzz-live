export type UserRole = "fan" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
}

export interface UserStatistics {
  totalPredictions: number;
  exactPredictions: number;
  adjacentPredictions: number;
  totalPoints: number;
  bestStreak: number;
  currentStreak: number;
  chatMessagesSent: number;
  aiQuestionsAsked: number;
}

export interface PlayerInfo {
  id: string;
  name: string;
  shortName: string;
  role: string;
  battingOrder: number;
  bowlingStyle: string | null;
  isCaptain: boolean;
}

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  logoText: string;
  players?: PlayerInfo[];
}

export interface MatchSummary {
  id: string;
  slug: string;
  title: string;
  series: string;
  venue: string;
  format: string;
  totalOvers: number;
  status: string;
  currentInnings: number;
  targetRuns: number | null;
  resultText: string | null;
  lastSeq: number;
  isDemo: boolean;
  cycleNumber: number;
  simPaused: boolean;
  tossWinnerName?: string | null;
  tossDecision?: string | null;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  innings: Array<{
    inningsNumber: number;
    status: string;
    battingTeam: { id: string; name: string; shortName: string; primaryColor: string };
    bowlingTeam: { id: string; name: string; shortName: string; primaryColor: string };
    totalRuns: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    runRate: number;
    targetRuns: number | null;
  }>;
  updatedAt: string;
}

export interface BatterStat {
  playerId: string;
  name: string;
  shortName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string;
  isStriker: boolean;
  isNonStriker: boolean;
}

export interface BowlerStat {
  playerId: string;
  name: string;
  shortName: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
  isCurrentBowler: boolean;
}

export interface BallItem {
  id?: string;
  ballId?: string;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  overLabel: string;
  isLegal: boolean;
  runsBat: number;
  runsExtra: number;
  runsTotal: number;
  extraType: string;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayerName: string | null;
  strikerName: string;
  bowlerName: string;
  scoreAfterRuns: number;
  scoreAfterWickets: number;
  outcomeCode: string;
  commentary: string | null;
  commentarySource: string | null;
  createdAt: string;
}

export interface InningsScorecard {
  inningsNumber: number;
  status: string;
  battingTeam: TeamInfo;
  bowlingTeam: TeamInfo;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  requiredRunRate: number | null;
  targetRuns: number | null;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  striker: { id: string; name: string; shortName: string } | null;
  nonStriker: { id: string; name: string; shortName: string } | null;
  currentBowler: { id: string; name: string; shortName: string } | null;
  partnershipRuns: number;
  partnershipBalls: number;
  fallOfWickets: Array<{
    wicketNumber: number;
    score: number;
    overs: string;
    playerId: string;
    playerName: string;
    dismissalType: string;
  }>;
  batting: BatterStat[];
  bowling: BowlerStat[];
  overBreakdown: Array<{ over: number; overIndex: number; runs: number; wickets: number }>;
  wormProgression: Array<{ over: number; cumulativeRuns: number; wickets: number }>;
  openPredictionOver: number | null;
}

export interface MatchScorecard {
  id: string;
  slug: string;
  title: string;
  series: string;
  venue: string;
  format: string;
  totalOvers: number;
  status: string;
  currentInnings: number;
  targetRuns: number | null;
  resultText: string | null;
  lastSeq: number;
  isDemo: boolean;
  cycleNumber: number;
  simPaused: boolean;
  tossWinnerName?: string | null;
  tossDecision?: string | null;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  innings: InningsScorecard[];
  recentBalls: BallItem[];
  syncedAt: string;
}

export type PredictionBucketLabel = "0-5" | "6-10" | "11+";

export interface PredictionRecord {
  id: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucketLabel;
  status: "PENDING" | "SCORED";
  createdAt: string;
  result: {
    actualRuns: number;
    actualBucket: PredictionBucketLabel;
    points: number;
    outcome: "EXACT" | "ADJACENT" | "MISS";
    scoredAt: string;
  } | null;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  totalPoints: number;
  scoredPredictions: number;
  exactPredictions: number;
  adjacentPredictions: number;
  missedPredictions: number;
  accuracy: number;
  recentOutcomes: Array<{ over: string; points: number; outcome: string }>;
  lastPointsAt: string | null;
}

export interface ChatMessageItem {
  id: string;
  matchId: string;
  userId: string;
  username: string;
  role: UserRole;
  text: string;
  moderationProvider: string;
  createdAt: string;
}

export interface InningsSummary {
  matchId: string;
  innings: number;
  headline: string;
  highlights: string[];
  provider: "gemini" | "deterministic";
}

export type WsConnectionState = "connecting" | "live" | "reconnecting" | "offline";

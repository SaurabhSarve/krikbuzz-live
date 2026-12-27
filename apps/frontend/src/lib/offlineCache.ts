import type { MatchScorecard } from "./types";

const PREFIX = "krikbuzz_snapshot_";

export interface OfflineSnapshot {
  scorecard: MatchScorecard;
  savedAt: string;
}

export function saveScorecardSnapshot(matchId: string, scorecard: MatchScorecard): void {
  try {
    const payload: OfflineSnapshot = {
      scorecard,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${PREFIX}${matchId}`, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function loadScorecardSnapshot(matchId: string): OfflineSnapshot | null {
  try {
    const raw = localStorage.getItem(`${PREFIX}${matchId}`);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineSnapshot;
  } catch {
    return null;
  }
}

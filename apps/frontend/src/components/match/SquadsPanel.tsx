import { Crown, Users } from "lucide-react";
import type { MatchScorecard, TeamInfo } from "../../lib/types";
import { Badge, EmptyState } from "../ui/Primitives";

const ROLE_LABELS: Record<string, { label: string; tone: "emerald" | "sky" | "amber" | "indigo" | "slate" }> = {
  BATTER: { label: "Batter", tone: "sky" },
  WICKETKEEPER: { label: "Keeper", tone: "amber" },
  ALL_ROUNDER: { label: "All-Rounder", tone: "emerald" },
  BOWLER: { label: "Bowler", tone: "indigo" },
};

function TeamSquadCard({ team }: { team: TeamInfo }) {
  const players = team.players ?? [];

  return (
    <div className="kb-card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-white/[0.07] bg-navy-950/60 px-5 py-4">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl font-display text-xs font-extrabold text-navy-950"
          style={{ backgroundColor: team.primaryColor }}
        >
          {team.logoText}
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">{team.name}</h3>
          <p className="text-xs text-slate-400">{players.length} players in squad</p>
        </div>
      </div>

      {players.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          Squad roster not available.
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {players.map((p) => {
            const roleMeta = ROLE_LABELS[p.role] ?? { label: p.role, tone: "slate" as const };
            return (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-white/[0.02]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-5 text-center font-mono text-xs text-slate-500 tabular-nums">
                    {p.battingOrder}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                      <span className="truncate">{p.name}</span>
                      {p.isCaptain && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                          title="Captain"
                        >
                          <Crown className="h-2.5 w-2.5" /> C
                        </span>
                      )}
                    </div>
                    {p.bowlingStyle && (
                      <div className="truncate text-[11px] text-slate-500">{p.bowlingStyle}</div>
                    )}
                  </div>
                </div>
                <Badge tone={roleMeta.tone} className="shrink-0 text-[10px]">
                  {roleMeta.label}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SquadsPanel({ scorecard }: { scorecard: MatchScorecard }) {
  const hasAny =
    (scorecard.homeTeam.players?.length ?? 0) > 0 ||
    (scorecard.awayTeam.players?.length ?? 0) > 0;

  if (!hasAny) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" />}
        title="Squads not published yet"
        description="Official team squads will appear here once published for this fixture."
      />
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <TeamSquadCard team={scorecard.homeTeam} />
      <TeamSquadCard team={scorecard.awayTeam} />
    </div>
  );
}

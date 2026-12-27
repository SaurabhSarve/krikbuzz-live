import { Calendar, Coins, MapPin, Shield, Trophy } from "lucide-react";
import type { MatchScorecard } from "../../lib/types";

export function MatchInfoCard({ scorecard }: { scorecard: MatchScorecard }) {
  const activeInnings = scorecard.innings.find(
    (i) => i.inningsNumber === scorecard.currentInnings
  );

  const tossText =
    scorecard.tossWinnerName && scorecard.tossDecision
      ? `${scorecard.tossWinnerName} won the toss and elected to ${scorecard.tossDecision.toLowerCase()}`
      : "Toss details not available";

  const rows = [
    { icon: Trophy, label: "Tournament", value: scorecard.series },
    { icon: MapPin, label: "Venue", value: scorecard.venue },
    { icon: Calendar, label: "Format", value: `${scorecard.format} (${scorecard.totalOvers} overs/side)` },
    { icon: Coins, label: "Toss", value: tossText },
    {
      icon: Shield,
      label: "Status",
      value: `${scorecard.status.replace("_", " ")} · Innings ${scorecard.currentInnings}${
        activeInnings?.targetRuns ? ` · Target ${activeInnings.targetRuns}` : ""
      }`,
    },
  ];

  return (
    <div className="kb-card p-5">
      <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
        Match Information
      </h3>
      <dl className="divide-y divide-white/[0.06] text-xs">
        {rows.map((r) => (
          <div key={r.label} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
            <dt className="flex shrink-0 items-center gap-2 text-slate-400">
              <r.icon className="h-3.5 w-3.5 text-slate-500" />
              {r.label}
            </dt>
            <dd className="text-right font-medium text-slate-200">{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

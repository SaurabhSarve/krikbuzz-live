import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { api } from "../../lib/api";

export function InningsSummaryCard({ matchId, innings }: { matchId: string; innings?: number }) {
  const { data } = useQuery({
    queryKey: ["summary", matchId, innings],
    queryFn: () => api.getInningsSummary(matchId, innings),
    refetchInterval: 20_000,
  });

  if (!data) return null;

  return (
    <div className="kb-card border-accent/20 bg-navy-900 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-accent">
            AI Innings Highlights
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-400 tabular-nums">{data.headline}</span>
      </div>
      <ul className="space-y-2 text-sm leading-relaxed text-slate-200">
        {data.highlights.map((line, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

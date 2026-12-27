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
    <div className="kb-card border-emerald-500/20 bg-gradient-to-br from-navy-900 to-emerald-950/20 p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            AI Innings Highlights
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-400">{data.headline}</span>
      </div>
      <ul className="space-y-2 text-sm text-slate-200">
        {data.highlights.map((line, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

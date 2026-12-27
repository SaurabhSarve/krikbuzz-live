import { Search, X } from "lucide-react";
import clsx from "clsx";

export type MatchStatusFilter = "ALL" | "LIVE" | "SCHEDULED" | "COMPLETED";

const FILTERS: Array<{ value: MatchStatusFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "LIVE", label: "Live" },
  { value: "SCHEDULED", label: "Upcoming" },
  { value: "COMPLETED", label: "Completed" },
];

export function MatchFilterBar({
  statusFilter,
  onStatusChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  counts,
}: {
  statusFilter: MatchStatusFilter;
  onStatusChange: (val: MatchStatusFilter) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  sortBy?: "live" | "recent" | "runs";
  onSortChange?: (val: "live" | "recent" | "runs") => void;
  counts?: Partial<Record<MatchStatusFilter, number>>;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      {/* Status Chips */}
      <div
        role="group"
        aria-label="Filter matches by status"
        className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      >
        {FILTERS.map((f) => {
          const active = statusFilter === f.value;
          const count = counts?.[f.value];
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => onStatusChange(f.value)}
              aria-pressed={active}
              className={clsx(
                "kb-focus inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all duration-150",
                active
                  ? "bg-accent text-navy-950 shadow-accentBtn"
                  : "border border-white/10 bg-navy-900 text-slate-300 hover:border-white/20 hover:text-white"
              )}
            >
              {f.label}
              {typeof count === "number" && (
                <span
                  className={clsx(
                    "rounded-full px-1.5 py-0.2 font-mono text-[10px]",
                    active ? "bg-navy-950/20 text-navy-950" : "bg-white/[0.06] text-slate-400"
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search & Sort */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:w-64">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search team or venue…"
            aria-label="Search matches by team or venue"
            className="kb-focus min-h-[42px] w-full rounded-xl border border-white/10 bg-navy-900 pl-10 pr-9 text-xs text-slate-100 placeholder:text-slate-500 transition-colors hover:border-white/20 focus:border-accent"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="kb-focus absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {sortBy && onSortChange && (
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as "live" | "recent" | "runs")}
            aria-label="Sort matches"
            className="kb-focus h-[42px] rounded-xl border border-white/10 bg-navy-900 px-3 py-0 leading-[42px] text-xs font-medium text-slate-200 transition-colors hover:border-white/20 focus:border-accent"
          >
            <option value="live">Live first</option>
            <option value="recent">Most recent</option>
            <option value="runs">Highest scoring</option>
          </select>
        )}
      </div>
    </div>
  );
}

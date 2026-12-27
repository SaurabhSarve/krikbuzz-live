import clsx from "clsx";

export function LiveIndicator({
  status,
  compact = false,
}: {
  status: string;
  compact?: boolean;
}) {
  const normalized = status.toUpperCase();

  if (normalized === "LIVE") {
    return (
      <span
        className={clsx(
          "inline-flex items-center gap-1.5 rounded-full border border-live/40 bg-live-soft font-bold uppercase tracking-wider text-red-400",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        <span className="h-2 w-2 rounded-full bg-live animate-liveDot" aria-hidden="true" />
        LIVE
      </span>
    );
  }

  if (normalized === "COMPLETED") {
    return (
      <span
        className={clsx(
          "inline-flex items-center rounded-full border border-white/10 bg-white/[0.05] font-semibold uppercase tracking-wider text-slate-300",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        RESULT
      </span>
    );
  }

  if (normalized === "INNINGS_BREAK") {
    return (
      <span
        className={clsx(
          "inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 font-semibold uppercase tracking-wider text-amber-300",
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        )}
      >
        BREAK
      </span>
    );
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 font-semibold uppercase tracking-wider text-cyan-400",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      )}
    >
      {normalized === "SCHEDULED" ? "UPCOMING" : normalized.replace("_", " ")}
    </span>
  );
}

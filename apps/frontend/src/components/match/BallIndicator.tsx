import clsx from "clsx";

export function BallIndicator({
  code,
  isFour,
  isSix,
  isWicket,
  size = "md",
}: {
  code: string;
  isFour?: boolean;
  isSix?: boolean;
  isWicket?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const isExtra = /wd|nb|lb|b$/i.test(code) && !isWicket;
  const isDot = code === "0";

  return (
    <span
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-mono font-bold tabular-nums select-none transition-transform",
        size === "sm" && "h-6 min-w-6 px-1 text-[10px]",
        size === "md" && "h-8 min-w-8 px-1.5 text-xs",
        size === "lg" && "h-10 min-w-10 px-2 text-sm",
        isWicket && "bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.45)]",
        !isWicket && isSix && "bg-emerald-500 text-navy-950 shadow-[0_0_14px_rgba(16,185,129,0.5)]",
        !isWicket && isFour && "bg-sky-500 text-navy-950 shadow-[0_0_12px_rgba(14,165,233,0.45)]",
        !isWicket && !isFour && !isSix && isExtra && "border border-amber-500/40 bg-amber-500/15 text-amber-300",
        !isWicket && !isFour && !isSix && !isExtra && isDot && "border border-slate-700 bg-navy-800 text-slate-400",
        !isWicket && !isFour && !isSix && !isExtra && !isDot && "border border-slate-600/80 bg-navy-800 text-slate-100"
      )}
      aria-label={`Ball outcome ${code}`}
    >
      {code}
    </span>
  );
}

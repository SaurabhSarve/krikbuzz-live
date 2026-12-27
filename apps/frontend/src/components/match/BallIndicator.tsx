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
        "inline-flex shrink-0 items-center justify-center rounded-full font-mono font-bold tabular-nums select-none transition-transform duration-150",
        size === "sm" && "h-6 min-w-6 px-1 text-[10px]",
        size === "md" && "h-8 min-w-8 px-1.5 text-xs",
        size === "lg" && "h-10 min-w-10 px-2 text-sm",
        isWicket && "bg-live text-white",
        !isWicket && isSix && "bg-accent text-navy-950",
        !isWicket && isFour && "bg-cyan-400 text-navy-950",
        !isWicket && !isFour && !isSix && isExtra && "border border-amber-500/40 bg-amber-500/15 text-amber-300",
        !isWicket && !isFour && !isSix && !isExtra && isDot && "border border-white/10 bg-navy-800 text-slate-500",
        !isWicket && !isFour && !isSix && !isExtra && !isDot && "border border-white/15 bg-navy-800 text-slate-100"
      )}
      aria-label={`Ball outcome ${code}`}
    >
      {code}
    </span>
  );
}

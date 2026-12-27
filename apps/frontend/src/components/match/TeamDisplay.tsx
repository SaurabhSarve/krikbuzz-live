import clsx from "clsx";

export function TeamDisplay({
  name,
  shortName,
  logoText,
  primaryColor,
  isBatting = false,
  size = "md",
  subtext,
}: {
  name: string;
  shortName: string;
  logoText?: string;
  primaryColor: string;
  isBatting?: boolean;
  size?: "sm" | "md" | "lg";
  subtext?: string;
}) {
  const monogram = logoText || shortName.slice(0, 2).toUpperCase();

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={clsx(
          "flex shrink-0 items-center justify-center rounded-xl font-display font-extrabold text-navy-950 shadow-sm",
          size === "sm" && "h-8 w-8 text-[11px]",
          size === "md" && "h-10 w-10 text-xs",
          size === "lg" && "h-12 w-12 text-sm"
        )}
        style={{ backgroundColor: primaryColor }}
        aria-hidden="true"
      >
        {monogram}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={clsx(
              "truncate font-semibold text-white",
              size === "sm" && "text-sm",
              size === "md" && "text-sm sm:text-base",
              size === "lg" && "text-base sm:text-lg"
            )}
          >
            {name}
          </span>
          {isBatting && (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-accent"
              title="Currently batting"
              aria-label="Currently batting"
            />
          )}
        </div>
        {subtext && <div className="truncate text-xs text-slate-400">{subtext}</div>}
      </div>
    </div>
  );
}

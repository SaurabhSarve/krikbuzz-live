import React from "react";
import clsx from "clsx";
import { AlertCircle, Inbox, Loader2 } from "lucide-react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        "kb-focus inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "min-h-[36px] px-3.5 py-1.5 text-xs",
        size === "md" && "min-h-[44px] px-4 py-2.5 text-sm",
        size === "lg" && "min-h-[48px] px-6 py-3 text-sm sm:text-base",
        variant === "primary" &&
          "bg-accent text-navy-950 shadow-accentBtn hover:bg-accent-hover",
        variant === "secondary" &&
          "border border-white/10 bg-navy-800 text-slate-100 hover:border-white/20 hover:bg-navy-700",
        variant === "outline" &&
          "border border-white/15 bg-transparent text-slate-200 hover:border-accent/60 hover:text-accent",
        variant === "ghost" && "text-slate-300 hover:bg-white/[0.06] hover:text-white",
        variant === "danger" &&
          "border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20",
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        "kb-focus min-h-[44px] w-full rounded-xl border border-white/10 bg-navy-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors duration-150 hover:border-white/20 focus:border-accent",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  children,
  tone = "slate",
  className,
}: {
  children: React.ReactNode;
  tone?: "emerald" | "red" | "amber" | "sky" | "indigo" | "slate";
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase",
        tone === "emerald" && "border border-accent/30 bg-accent-muted text-accent",
        tone === "red" && "border border-live/35 bg-live-soft text-red-400",
        tone === "amber" && "border border-amber-500/30 bg-amber-500/10 text-amber-300",
        tone === "sky" && "border border-cyan-500/30 bg-cyan-500/10 text-cyan-400",
        tone === "indigo" && "border border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
        tone === "slate" && "border border-white/10 bg-white/[0.04] text-slate-300",
        className
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={clsx("animate-pulse rounded-2xl bg-white/[0.06]", className)}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="kb-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-navy-800 text-slate-400">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="kb-card flex flex-col items-center justify-center border-rose-500/30 bg-rose-950/15 px-6 py-10 text-center"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="text-base font-bold text-rose-100">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-rose-200/75">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

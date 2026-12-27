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
        "kb-focus inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "px-3 py-1.5 text-xs",
        size === "md" && "px-4 py-2.5 text-sm",
        size === "lg" && "px-6 py-3 text-base",
        variant === "primary" &&
          "bg-emerald-500 text-navy-950 hover:bg-emerald-400 active:scale-[0.99] shadow-emeraldGlow",
        variant === "secondary" &&
          "bg-navy-800 text-slate-100 border border-slate-700/80 hover:border-emerald-500/50 hover:bg-navy-700",
        variant === "outline" &&
          "border border-slate-700 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300",
        variant === "ghost" && "text-slate-300 hover:bg-navy-800/80 hover:text-white",
        variant === "danger" &&
          "bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25",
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
        "kb-focus w-full rounded-xl border border-slate-700/80 bg-navy-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors hover:border-slate-600 focus:border-emerald-500",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
        tone === "emerald" && "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
        tone === "red" && "bg-rose-500/15 text-rose-300 border border-rose-500/30",
        tone === "amber" && "bg-amber-500/15 text-amber-300 border border-amber-500/30",
        tone === "sky" && "bg-sky-500/15 text-sky-300 border border-sky-500/30",
        tone === "indigo" && "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30",
        tone === "slate" && "bg-slate-800/80 text-slate-300 border border-slate-700/80",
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
      className={clsx("animate-pulse rounded-xl bg-slate-800/60", className)}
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
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-slate-400">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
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
      className="kb-card border-rose-500/30 bg-rose-950/20 flex flex-col items-center justify-center px-6 py-10 text-center"
    >
      <AlertCircle className="mb-3 h-8 w-8 text-rose-400" />
      <h3 className="text-base font-semibold text-rose-100">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-rose-200/80">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

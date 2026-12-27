import React from "react";
import { NavLink, Link } from "react-router-dom";
import clsx from "clsx";
import {
  Home,
  Radio,
  Target,
  Trophy,
  MessageSquare,
  Sparkles,
  User,
  LogIn,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const DESKTOP_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/matches", label: "Live Matches", icon: Radio },
  { to: "/predictions", label: "Predictions", icon: Target },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/fan-zone", label: "Fan Zone", icon: MessageSquare },
  { to: "/ask", label: "Ask the Match", icon: Sparkles },
  { to: "/profile", label: "Profile", icon: User },
];

const MOBILE_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/matches", label: "Matches", icon: Radio },
  { to: "/predictions", label: "Predict", icon: Target },
  { to: "/fan-zone", label: "Fan Zone", icon: MessageSquare },
  { to: "/profile", label: "Profile", icon: User },
];

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="kb-focus flex items-center gap-2.5 rounded-xl">
      <img src="/icon.svg" alt="Krikbuzz Live logo" className="h-9 w-9 shrink-0" />
      {!compact && (
        <div className="leading-none">
          <div className="flex items-center gap-1.5 text-base font-extrabold tracking-tight text-white">
            KRIKBUZZ <span className="text-emerald-400">LIVE</span>
          </div>
          <div className="mt-0.5 text-[10px] font-medium tracking-wider text-slate-400 uppercase">
            Your Cricket. Your Moment.
          </div>
        </div>
      )}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      {/* Sticky Desktop & Mobile Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandLogo />

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 rounded-2xl border border-slate-800/80 bg-navy-900/70 p-1"
          >
            {DESKTOP_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    "kb-focus flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                    isActive
                      ? "bg-emerald-500/15 text-emerald-300 shadow-inner"
                      : "text-slate-300 hover:bg-navy-800 hover:text-white"
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Auth Action */}
          <div className="flex items-center gap-2">
            {user ? (
              <Link
                to="/profile"
                className="kb-focus flex items-center gap-2 rounded-xl border border-slate-800 bg-navy-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-500/40"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
                {user.role === "admin" && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                    Admin
                  </span>
                )}
              </Link>
            ) : (
              <Link
                to="/login"
                className="kb-focus inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-navy-950 transition-colors hover:bg-emerald-400"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
        {children}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden lg:block border-t border-slate-800/70 bg-navy-950/80 py-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 text-xs text-slate-500">
          <span>
            <strong className="text-slate-300">Krikbuzz Live</strong> — Your Cricket. Your Moment. Live.
          </span>
          <span>Built by Saurabh Sarve · Real-Time WebSocket & Grounded Gemini AI</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800/90 bg-navy-950/95 backdrop-blur-lg lg:hidden"
      >
        <div className="grid grid-cols-5 px-1 pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-1.5">
          {MOBILE_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  "kb-focus flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition-colors",
                  isActive ? "text-emerald-400" : "text-slate-400 hover:text-slate-200"
                )
              }
            >
              <item.icon className="h-4.5 w-4.5 h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

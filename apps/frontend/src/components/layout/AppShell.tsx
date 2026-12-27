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
  Search,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { ScrollToTopButton } from "../ui/ScrollToTopButton";

const DESKTOP_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/matches", label: "Matches", icon: Radio },
  { to: "/predictions", label: "Predict", icon: Target },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/fan-zone", label: "Fan Zone", icon: MessageSquare },
  { to: "/ask", label: "Ask AI", icon: Sparkles },
];

const MOBILE_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/matches", label: "Matches", icon: Radio },
  { to: "/ask", label: "Ask AI", icon: Sparkles },
  { to: "/fan-zone", label: "Chat", icon: MessageSquare },
  { to: "/profile", label: "Profile", icon: User },
];

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="kb-focus flex items-center gap-2.5 rounded-xl">
      <img src="/icon.svg" alt="Krikbuzz Live" className="h-9 w-9 shrink-0" />
      {!compact && (
        <div className="leading-none">
          <div className="font-display flex items-center gap-1 text-base font-extrabold tracking-tight text-white">
            KRIKBUZZ<span className="text-accent">LIVE</span>
          </div>
          <div className="mt-0.5 hidden sm:block text-[10px] font-medium tracking-wider text-slate-400 uppercase">
            Every Ball. Live.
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
      {/* WCAG 2.2 AA Skip Navigation Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-navy-950 focus:shadow-accentBtn"
      >
        Skip to main content
      </a>

      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-navy-950/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo />

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-white/[0.08] bg-navy-900 p-1"
          >
            {DESKTOP_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    "kb-focus flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all duration-150",
                    isActive
                      ? "bg-accent text-navy-950"
                      : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <Link
              to="/matches?focus=search"
              aria-label="Search matches"
              title="Search matches"
              className="kb-focus flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-navy-900 text-slate-300 transition-colors hover:border-white/20 hover:text-white"
            >
              <Search className="h-4 w-4" />
            </Link>

            {user ? (
              <Link
                to="/profile"
                className="kb-focus flex min-h-[40px] items-center gap-2 rounded-full border border-white/[0.08] bg-navy-900 pl-1.5 pr-3 text-xs font-semibold text-slate-100 transition-colors hover:border-white/20"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-muted text-[11px] font-bold text-accent">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
                {user.role === "admin" && (
                  <span className="hidden sm:inline rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                    Admin
                  </span>
                )}
              </Link>
            ) : (
              <Link
                to="/login"
                className="kb-focus inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-bold text-navy-950 shadow-accentBtn transition-all duration-150 hover:bg-accent-hover"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:pb-14 lg:pt-8 focus:outline-none">
        {children}
      </main>

      {/* Footer */}
      <footer className="hidden lg:block border-t border-white/[0.06] bg-navy-950 py-7">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="" className="h-6 w-6 opacity-80" />
            <span>
              <strong className="font-display text-slate-200">Krikbuzz Live</strong> — Every ball. Every moment. Every match.
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/matches" className="hover:text-slate-200 transition-colors">Matches</Link>
            <Link to="/leaderboard" className="hover:text-slate-200 transition-colors">Leaderboard</Link>
            <Link to="/ask" className="hover:text-slate-200 transition-colors">Ask AI</Link>
            <Link to="/settings" className="hover:text-slate-200 transition-colors">Settings</Link>
          </div>
        </div>
      </footer>

      <ScrollToTopButton />

      {/* Mobile Bottom Navigation (>= 44px touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.08] bg-navy-950/96 backdrop-blur-lg lg:hidden"
      >
        <div className="grid grid-cols-5 gap-0.5 px-1.5 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1.5">
          {MOBILE_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  "kb-focus flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold transition-colors",
                  isActive ? "bg-accent-muted/70 text-accent" : "text-slate-400 hover:text-slate-200"
                )
              }
            >
              <item.icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

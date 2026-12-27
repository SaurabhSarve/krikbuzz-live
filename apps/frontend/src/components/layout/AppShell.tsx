import React from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import clsx from "clsx";
import {
  Home,
  Radio,
  CalendarClock,
  Trophy,
  Sparkles,
  User,
  LogIn,
  Search,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { ScrollToTopButton } from "../ui/ScrollToTopButton";

const MOBILE_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/matches", label: "Matches", icon: Radio },
  { to: "/ask", label: "Ask AI", icon: Sparkles },
  { to: "/fan-zone", label: "Chat", icon: MessageSquare },
  { to: "/profile", label: "Profile", icon: User },
];

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="kb-focus group flex items-center gap-2.5 rounded-xl">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-900 ring-1 ring-white/10 transition-all duration-200 group-hover:ring-accent/50">
        <img src="/icon.svg" alt="Krikbuzz Live" className="h-8 w-8" />
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="font-display flex items-center gap-1 text-[17px] font-black tracking-tight text-white">
            KRIKBUZZ<span className="text-accent">LIVE</span>
          </div>
          <div className="mt-0.5 hidden sm:block text-[9.5px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
            Broadcast Hub
          </div>
        </div>
      )}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const currentStatus = searchParams.get("status");

  const isNavActive = (key: string) => {
    if (key === "live") {
      return (
        (location.pathname === "/matches" && (!currentStatus || currentStatus === "LIVE")) ||
        location.pathname.startsWith("/matches/")
      );
    }
    if (key === "upcoming") return location.pathname === "/matches" && currentStatus === "SCHEDULED";
    if (key === "results") return location.pathname === "/matches" && currentStatus === "COMPLETED";
    if (key === "ask") return location.pathname === "/ask";
    if (key === "predict") return location.pathname === "/predictions";
    if (key === "leaderboard") return location.pathname === "/leaderboard";
    return false;
  };

  const navLinkClass = (active: boolean) =>
    clsx(
      "kb-focus inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all duration-150",
      active
        ? "bg-accent text-navy-950 shadow-accentBtn"
        : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
    );

  return (
    <div className="flex min-h-screen flex-col">
      {/* WCAG 2.2 AA Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-navy-950 focus:shadow-accentBtn"
      >
        Skip to main content
      </a>

      {/* Premium Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo />

          {/* Desktop Editorial Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-white/[0.07] bg-navy-900/90 p-1"
          >
            <Link to="/matches?status=LIVE" className={navLinkClass(isNavActive("live"))}>
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              Live Matches
            </Link>
            <Link to="/matches?status=SCHEDULED" className={navLinkClass(isNavActive("upcoming"))}>
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              Upcoming
            </Link>
            <Link to="/matches?status=COMPLETED" className={navLinkClass(isNavActive("results"))}>
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Results
            </Link>
            <Link to="/ask" className={navLinkClass(isNavActive("ask"))}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Ask AI
            </Link>
            <Link to="/predictions" className={navLinkClass(isNavActive("predict"))}>
              Predict
            </Link>
            <Link to="/leaderboard" className={navLinkClass(isNavActive("leaderboard"))}>
              Ranks
            </Link>
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            <Link
              to="/matches?focus=search"
              aria-label="Search matches"
              title="Search matches"
              className="kb-focus flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-navy-900/90 text-slate-300 transition-colors hover:border-white/20 hover:text-white"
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
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-14 lg:pt-7 focus:outline-none"
      >
        {children}
      </main>

      {/* Editorial Footer */}
      <footer className="hidden lg:block border-t border-white/[0.06] bg-navy-950 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="" className="h-6 w-6 opacity-90" />
            <span>
              <strong className="font-display text-slate-200 tracking-tight">KRIKBUZZ LIVE</strong>
              <span className="mx-2 text-slate-700">|</span>
              Cricket never stops. Every ball, live.
            </span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/matches?status=LIVE" className="hover:text-white transition-colors">Live</Link>
            <Link to="/matches?status=SCHEDULED" className="hover:text-white transition-colors">Upcoming</Link>
            <Link to="/fan-zone" className="hover:text-white transition-colors">Fan Zone</Link>
            <Link to="/ask" className="hover:text-white transition-colors">Ask AI</Link>
            <Link to="/settings" className="hover:text-white transition-colors">Settings</Link>
          </div>
        </div>
      </footer>

      <ScrollToTopButton />

      {/* Native-feeling Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.08] bg-navy-950/96 backdrop-blur-xl lg:hidden"
      >
        <div className="grid grid-cols-5 gap-0.5 px-1.5 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1.5">
          {MOBILE_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  "kb-focus flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold transition-all duration-150",
                  isActive
                    ? "bg-accent-muted/80 text-accent"
                    : "text-slate-400 hover:text-slate-200"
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

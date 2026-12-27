import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LogOut, Settings, Trophy, Target, MessageSquare, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Badge, Button, Skeleton } from "../components/ui/Primitives";

export function ProfilePage() {
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();

  const profileQuery = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: () => api.getProfile(),
    enabled: Boolean(user),
  });

  if (loading) return <Skeleton className="h-64 w-full" />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12 text-center kb-card p-8">
        <h1 className="text-xl font-extrabold text-white">Sign in to your profile</h1>
        <p className="mt-2 text-sm text-slate-400">
          Track your prediction streaks, accuracy, chat activity, and AI queries.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/login">
            <Button>Sign In</Button>
          </Link>
          <Link to="/signup">
            <Button variant="secondary">Sign Up</Button>
          </Link>
        </div>
      </div>
    );
  }

  const stats = profileQuery.data?.statistics;
  const recent = profileQuery.data?.recentPredictions ?? [];

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="kb-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-xl font-black text-emerald-300">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-white">{user.name}</h1>
              <Badge tone={user.role === "admin" ? "amber" : "emerald"}>{user.role}</Badge>
            </div>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to="/settings">
            <Button variant="secondary" size="sm">
              <Settings className="h-4 w-4" /> Settings
            </Button>
          </Link>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              await logout();
              navigate("/");
            }}
          >
            <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Points", value: stats?.totalPoints ?? 0, icon: Trophy, tone: "text-amber-400" },
          { label: "Predictions Made", value: stats?.totalPredictions ?? 0, icon: Target, tone: "text-emerald-400" },
          { label: "Chat Messages", value: stats?.chatMessagesSent ?? 0, icon: MessageSquare, tone: "text-sky-400" },
          { label: "AI Questions", value: stats?.aiQuestionsAsked ?? 0, icon: Sparkles, tone: "text-indigo-400" },
        ].map((item) => (
          <div key={item.label} className="kb-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{item.label}</span>
              <item.icon className={`h-4 w-4 ${item.tone}`} />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-white tabular-nums">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Recent Predictions */}
      <div className="kb-card overflow-hidden">
        <div className="border-b border-slate-800 bg-navy-950/60 px-5 py-3.5">
          <h2 className="text-sm font-bold text-white">Recent Predictions</h2>
        </div>
        {recent.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No predictions yet. Head to the live match centre to lock your first over!
          </p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {recent.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <div>
                  <span className="font-semibold text-white">
                    {p.matchId} · Inn {p.innings} Over {p.over + 1}
                  </span>
                  <span className="ml-2 font-mono text-emerald-300">Pick {p.bucket}</span>
                </div>
                {p.result ? (
                  <Badge tone={p.result.points === 10 ? "emerald" : p.result.points === 3 ? "amber" : "slate"}>
                    +{p.result.points} pts ({p.result.outcome})
                  </Badge>
                ) : (
                  <Badge tone="sky">Pending</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

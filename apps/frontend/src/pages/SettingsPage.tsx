import { useState } from "react";
import { Bell, Database, Shield } from "lucide-react";
import { loadScorecardSnapshot } from "../lib/offlineCache";
import { Badge, Button } from "../components/ui/Primitives";

export function SettingsPage() {
  const [wicketAlerts, setWicketAlerts] = useState(
    () => localStorage.getItem("krikbuzz_wicket_alerts") === "true"
  );
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const snapshot = loadScorecardSnapshot("demo");

  const toggleWicketAlerts = async () => {
    if (!wicketAlerts) {
      if ("Notification" in window && Notification.permission === "default") {
        const perm = await Notification.requestPermission();
        setNotifStatus(perm);
        if (perm !== "granted") return;
      }
      localStorage.setItem("krikbuzz_wicket_alerts", "true");
      setWicketAlerts(true);
    } else {
      localStorage.setItem("krikbuzz_wicket_alerts", "false");
      setWicketAlerts(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Settings</h1>
        <p className="text-sm text-slate-400">Alerts, offline scorecard cache, and app status.</p>
      </div>

      {/* Wicket Push Alerts */}
      <div className="kb-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Wicket Browser Alerts</h2>
            <p className="text-xs text-slate-400">
              Receive an instant notification whenever a wicket falls in your open match.
            </p>
            <div className="mt-1">
              <Badge tone="slate">Permission: {notifStatus}</Badge>
            </div>
          </div>
        </div>
        <Button
          variant={wicketAlerts ? "primary" : "secondary"}
          size="sm"
          onClick={() => void toggleWicketAlerts()}
        >
          {wicketAlerts ? "Enabled" : "Enable"}
        </Button>
      </div>

      {/* Offline PWA Snapshot */}
      <div className="kb-card p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Database className="h-4 w-4 text-emerald-400" /> Offline Scorecard Cache
        </div>
        <p className="text-xs text-slate-400">
          When offline, Krikbuzz Live shows the last synchronized snapshot and clearly labels the
          timestamp so stale data is never mistaken for live play.
        </p>
        <div className="pt-2 text-xs text-slate-300 font-mono">
          {snapshot
            ? `Demo match cached at ${new Date(snapshot.savedAt).toLocaleString()} (Seq #${snapshot.scorecard.lastSeq})`
            : "No offline snapshot saved yet — open the live match to synchronize."}
        </div>
      </div>

      {/* Security note */}
      <div className="kb-card p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Shield className="h-4 w-4 text-sky-400" /> Authentication & Roles
        </div>
        <p className="text-xs text-slate-400">
          JWT tokens are verified server-side on every protected endpoint. Public signups always
          receive the <code className="text-slate-200">fan</code> role.
        </p>
      </div>
    </div>
  );
}

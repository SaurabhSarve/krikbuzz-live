import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import clsx from "clsx";
import type { WsConnectionState } from "../../lib/types";

export function ConnectionBadge({
  state,
  offlineSnapshotAt,
}: {
  state: WsConnectionState;
  offlineSnapshotAt?: string | null;
}) {
  if (state === "live") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
        aria-live="polite"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        LIVE FEED
      </span>
    );
  }

  if (state === "reconnecting" || state === "connecting") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
        aria-live="polite"
      >
        <RefreshCw className="h-3 w-3 animate-spin" />
        {state === "connecting" ? "CONNECTING" : "RECONNECTING"}
      </span>
    );
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
      )}
      aria-live="polite"
      title={offlineSnapshotAt ? `Last synced at ${new Date(offlineSnapshotAt).toLocaleTimeString()}` : "Offline"}
    >
      {state === "offline" ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
      OFFLINE{offlineSnapshotAt ? ` · ${new Date(offlineSnapshotAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
    </span>
  );
}

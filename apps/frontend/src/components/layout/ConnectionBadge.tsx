import { RefreshCw, WifiOff } from "lucide-react";
import type { WsConnectionState } from "../../lib/types";

export function ConnectionBadge({
  state,
  offlineSnapshotAt,
  connectedLabel = "Live",
}: {
  state: WsConnectionState;
  offlineSnapshotAt?: string | null;
  connectedLabel?: string;
}) {
  if (state === "live") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-muted px-2.5 py-1 text-[11px] font-semibold text-accent"
        aria-live="polite"
        title="Connected to real-time match stream"
      >
        <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
        {connectedLabel}
      </span>
    );
  }

  if (state === "reconnecting" || state === "connecting") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
        aria-live="polite"
      >
        <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
        {state === "connecting" ? "Connecting" : "Reconnecting"}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-live/35 bg-live-soft px-2.5 py-1 text-[11px] font-semibold text-red-400"
      aria-live="polite"
      title={
        offlineSnapshotAt
          ? `Last synced at ${new Date(offlineSnapshotAt).toLocaleTimeString()}`
          : "Disconnected from server"
      }
    >
      <WifiOff className="h-3 w-3" aria-hidden="true" />
      Offline
      {offlineSnapshotAt
        ? ` · ${new Date(offlineSnapshotAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        : ""}
    </span>
  );
}

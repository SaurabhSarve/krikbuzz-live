import type { BallItem, ChatMessageItem, WsConnectionState } from "./types";
import { api } from "./api";

export interface MatchWsCallbacks {
  onStatusChange: (state: WsConnectionState) => void;
  onBall: (ball: BallItem) => void;
  onCommentary: (payload: { ballId: string; seq: number; text: string; source: string }) => void;
  onChat: (msg: ChatMessageItem) => void;
  onMatchState: () => void;
  onPredictionsScored: () => void;
  onSync?: (info: { lastSeq: number; replayCount: number }) => void;
}

function resolveWsBaseUrl(): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) return configured.replace(/\/$/, "");
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws`;
}

/**
 * Resilient WebSocket client implementing:
 * - lastSeq tracking
 * - deduplication of already-processed sequence numbers
 * - automatic gap recovery via GET /api/matches/:id/balls?since=<lastSeq>
 * - exponential backoff reconnection
 * - browser online/offline awareness
 */
export class MatchWebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private attempt = 0;
  private closedByUser = false;
  private lastSeq = 0;
  private recoveringGap = false;

  constructor(
    private readonly matchId: string,
    initialSince: number,
    private readonly callbacks: MatchWsCallbacks
  ) {
    this.lastSeq = initialSince;
  }

  public start(): void {
    this.closedByUser = false;
    window.addEventListener("online", this.handleOnline);
    window.addEventListener("offline", this.handleOffline);

    if (!navigator.onLine) {
      this.callbacks.onStatusChange("offline");
      return;
    }
    this.connect();
  }

  public stop(): void {
    this.closedByUser = true;
    window.removeEventListener("online", this.handleOnline);
    window.removeEventListener("offline", this.handleOffline);
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  public updateKnownSeq(seq: number): void {
    if (seq > this.lastSeq) this.lastSeq = seq;
  }

  private handleOnline = () => {
    if (this.closedByUser) return;
    this.attempt = 0;
    this.connect();
  };

  private handleOffline = () => {
    this.callbacks.onStatusChange("offline");
  };

  private connect(): void {
    if (this.closedByUser) return;

    this.callbacks.onStatusChange(this.attempt === 0 ? "connecting" : "reconnecting");
    const url = `${resolveWsBaseUrl()}?matchId=${encodeURIComponent(this.matchId)}&since=${this.lastSeq}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.callbacks.onStatusChange("live");
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 20_000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as Record<string, unknown>;
        const type = msg.type;

        if (type === "ball" && typeof msg.seq === "number") {
          const seq = msg.seq;
          // Deduplicate stale or repeated balls safely
          if (seq <= this.lastSeq) return;

          // Detect sequence gap & trigger authoritative HTTP recovery
          if (this.lastSeq > 0 && seq > this.lastSeq + 1) {
            void this.recoverGap();
          }

          this.lastSeq = seq;
          this.callbacks.onBall(msg as unknown as BallItem);
        } else if (type === "commentary") {
          this.callbacks.onCommentary({
            ballId: String(msg.ballId ?? ""),
            seq: Number(msg.seq ?? 0),
            text: String(msg.text ?? ""),
            source: String(msg.source ?? "fallback"),
          });
        } else if (type === "chat" && msg.message) {
          this.callbacks.onChat(msg.message as ChatMessageItem);
        } else if (type === "match_state") {
          this.callbacks.onMatchState();
        } else if (type === "predictions_scored") {
          this.callbacks.onPredictionsScored();
        } else if (type === "sync") {
          const serverLastSeq = typeof msg.lastSeq === "number" ? msg.lastSeq : this.lastSeq;
          if (serverLastSeq > this.lastSeq) this.lastSeq = serverLastSeq;
          this.callbacks.onSync?.({
            lastSeq: this.lastSeq,
            replayCount: typeof msg.replayCount === "number" ? msg.replayCount : 0,
          });
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.closedByUser) return;
      if (!navigator.onLine) {
        this.callbacks.onStatusChange("offline");
        return;
      }
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      // onclose handles retry
    };
  }

  private async recoverGap(): Promise<void> {
    if (this.recoveringGap) return;
    this.recoveringGap = true;
    try {
      const res = await api.getBallsSince(this.matchId, this.lastSeq);
      for (const ball of res.balls) {
        if (ball.seq > this.lastSeq) {
          this.lastSeq = ball.seq;
          this.callbacks.onBall(ball);
        }
      }
    } catch {
      // Next reconnect will replay cleanly
    } finally {
      this.recoveringGap = false;
    }
  }

  private scheduleReconnect(): void {
    this.attempt += 1;
    const delay = Math.min(10_000, 600 * Math.pow(1.6, this.attempt - 1));
    this.callbacks.onStatusChange("reconnecting");
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }
}

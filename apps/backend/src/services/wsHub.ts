import type { Server as HttpServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { URL } from "node:url";
import { prisma } from "../db/prisma.js";
import { getEventBus } from "./eventBus.js";
import { isAllowedOrigin } from "../middleware/security.js";
import { logger } from "../utils/logger.js";

export interface BallWireEvent {
  type: "ball";
  seq: number;
  ballId: string;
  matchId: string;
  innings: number;
  over: number;
  ballInOver: number;
  overLabel: string;
  isLegal: boolean;
  runsBat: number;
  runsExtra: number;
  runsTotal: number;
  extraType: string;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayerId: string | null;
  dismissedPlayerName: string | null;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
  scoreAfterRuns: number;
  scoreAfterWickets: number;
  scoreAfterLegal: number;
  outcomeCode: string;
  cycleNumber: number;
  commentary?: string | null;
  commentarySource?: string | null;
  createdAt: string;
  replayed?: boolean;
  [key: string]: unknown;
}

type ClientMode = "BUFFERING" | "LIVE";

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  matchId: string;
  since: number;
  lastSentSeq: number;
  mode: ClientMode;
  buffer: Array<Record<string, unknown>>;
  isAlive: boolean;
  connectedAt: number;
}

export type ReplayBallFetcher = (matchId: string, sinceSeq: number) => Promise<BallWireEvent[]>;

export async function defaultFetchBallsSince(
  matchId: string,
  sinceSeq: number
): Promise<BallWireEvent[]> {
  const rows = await prisma.ball.findMany({
    where: {
      matchId,
      seq: { gt: sinceSeq },
    },
    orderBy: { seq: "asc" },
    include: {
      striker: { select: { name: true } },
      nonStriker: { select: { name: true } },
      bowler: { select: { name: true } },
      dismissedPlayer: { select: { name: true } },
      commentary: { select: { text: true, source: true } },
    },
  });

  return rows.map((row) => ({
    type: "ball",
    seq: row.seq,
    ballId: row.id,
    matchId: row.matchId,
    innings: row.inningsNumber,
    over: row.overNumber,
    ballInOver: row.ballInOver,
    overLabel: row.overLabel,
    isLegal: row.isLegal,
    runsBat: row.runsBat,
    runsExtra: row.runsExtra,
    runsTotal: row.runsTotal,
    extraType: row.extraType,
    isBoundaryFour: row.isBoundaryFour,
    isBoundarySix: row.isBoundarySix,
    isWicket: row.isWicket,
    wicketType: row.wicketType,
    dismissedPlayerId: row.dismissedPlayerId,
    dismissedPlayerName: row.dismissedPlayer?.name ?? null,
    strikerId: row.strikerId,
    strikerName: row.striker.name,
    nonStrikerId: row.nonStrikerId,
    nonStrikerName: row.nonStriker.name,
    bowlerId: row.bowlerId,
    bowlerName: row.bowler.name,
    scoreAfterRuns: row.scoreAfterRuns,
    scoreAfterWickets: row.scoreAfterWickets,
    scoreAfterLegal: row.scoreAfterLegal,
    outcomeCode: row.outcomeCode,
    cycleNumber: row.cycleNumber,
    commentary: row.commentary?.text ?? null,
    commentarySource: row.commentary?.source ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

let clientCounter = 0;

/**
 * Race-free WebSocket Hub implementing:
 * 1. Immediate registration in BUFFERING mode BEFORE any async DB query.
 * 2. Replay query for every persisted ball with seq > client.since.
 * 3. Synchronous drain of buffered live events, deduplicating by seq <= lastSentSeq.
 * 4. Atomic flip to LIVE mode with zero gap between replay and live delivery.
 */
export class WebSocketHub {
  private wss: WebSocketServer | null = null;
  private rooms = new Map<string, Set<ConnectedClient>>();
  private unsubscribeBus: (() => void) | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private fetchReplayBalls: ReplayBallFetcher;

  constructor(fetchReplayBalls: ReplayBallFetcher = defaultFetchBallsSince) {
    this.fetchReplayBalls = fetchReplayBalls;
  }

  public attach(server: HttpServer): void {
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

    server.on("upgrade", (req, socket, head) => {
      try {
        const origin = typeof req.headers.origin === "string" ? req.headers.origin : undefined;
        if (!isAllowedOrigin(origin)) {
          socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
          socket.destroy();
          return;
        }

        const parsedUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
        if (parsedUrl.pathname !== "/ws") {
          socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
          socket.destroy();
          return;
        }

        const matchId = parsedUrl.searchParams.get("matchId") ?? "demo";
        if (!/^[a-zA-Z0-9_-]{1,64}$/.test(matchId)) {
          socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
          socket.destroy();
          return;
        }

        const sinceRaw = parsedUrl.searchParams.get("since");
        const parsedSince = sinceRaw !== null ? Number.parseInt(sinceRaw, 10) : 0;
        const since = Number.isFinite(parsedSince) && parsedSince >= 0 ? parsedSince : 0;

        this.wss!.handleUpgrade(req, socket, head, (ws) => {
          void this.handleConnection(ws, matchId, since);
        });
      } catch {
        socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
        socket.destroy();
      }
    });

    this.unsubscribeBus = getEventBus().subscribe((envelope) => {
      this.deliverToRoom(envelope.matchId, envelope.payload);
    });

    // Heartbeat ping/pong to prune dead connections cleanly
    this.heartbeatTimer = setInterval(() => {
      for (const room of this.rooms.values()) {
        for (const client of room) {
          if (!client.isAlive) {
            client.ws.terminate();
            this.removeClient(client);
            continue;
          }
          client.isAlive = false;
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping();
          }
        }
      }
    }, 25_000);
    this.heartbeatTimer.unref();

    logger.info("WebSocket hub attached at /ws");
  }

  public async handleConnection(ws: WebSocket, matchId: string, since: number): Promise<void> {
    const client: ConnectedClient = {
      id: `ws-${++clientCounter}`,
      ws,
      matchId,
      since,
      lastSentSeq: since,
      mode: "BUFFERING",
      buffer: [],
      isAlive: true,
      connectedAt: Date.now(),
    };

    // STEP 1: Register BEFORE any await so no live event emitted during replay is lost.
    this.addClient(client);

    ws.on("pong", () => {
      client.isAlive = true;
    });

    ws.on("message", (data) => {
      // Allow lightweight client ping control frames
      try {
        const parsed = JSON.parse(data.toString()) as { type?: string };
        if (parsed?.type === "ping") {
          this.sendJson(client, { type: "pong", ts: Date.now() });
        }
      } catch {
        // Ignore malformed client messages safely
      }
    });

    ws.on("close", () => this.removeClient(client));
    ws.on("error", () => this.removeClient(client));

    // STEP 2: Fetch durable replay events from PostgreSQL.
    let replayedBalls: BallWireEvent[] = [];
    try {
      replayedBalls = await this.fetchReplayBalls(matchId, since);
    } catch (err) {
      logger.error("Failed to fetch replay balls for WebSocket client", {
        matchId,
        since,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    if (ws.readyState !== WebSocket.OPEN) {
      this.removeClient(client);
      return;
    }

    // STEP 3: Send replay events strictly in monotonic order.
    let replayCount = 0;
    for (const ball of replayedBalls) {
      if (ball.seq > client.lastSentSeq) {
        this.sendJson(client, { ...ball, replayed: true });
        client.lastSentSeq = ball.seq;
        replayCount += 1;
      }
    }

    // STEP 4 & 5: SYNCHRONOUS drain of buffered events + atomic transition to LIVE.
    // No await occurs here, guaranteeing zero race window.
    const ballBuffer: Array<Record<string, unknown>> = [];
    const nonBallBuffer: Array<Record<string, unknown>> = [];
    for (const event of client.buffer) {
      if (event.type === "ball" && typeof event.seq === "number") {
        ballBuffer.push(event);
      } else {
        nonBallBuffer.push(event);
      }
    }
    ballBuffer.sort((a, b) => (a.seq as number) - (b.seq as number));

    let drainedBallCount = 0;
    for (const ball of ballBuffer) {
      const seq = ball.seq as number;
      if (seq > client.lastSentSeq) {
        this.sendJson(client, ball);
        client.lastSentSeq = seq;
        drainedBallCount += 1;
      }
    }

    for (const other of nonBallBuffer) {
      this.sendJson(client, other);
    }

    client.buffer = [];
    client.mode = "LIVE";

    this.sendJson(client, {
      type: "sync",
      matchId,
      since,
      lastSeq: client.lastSentSeq,
      replayCount,
      drainedCount: drainedBallCount,
      ts: Date.now(),
    });
  }

  public deliverToRoom(matchId: string, payload: Record<string, unknown>): void {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    const isBall = payload.type === "ball" && typeof payload.seq === "number";
    const ballSeq = isBall ? (payload.seq as number) : -1;

    for (const client of room) {
      if (client.ws.readyState !== WebSocket.OPEN) {
        this.removeClient(client);
        continue;
      }

      if (client.mode === "BUFFERING") {
        // Guard against unbounded buffer growth on slow/stalled DB queries
        if (client.buffer.length < 2000) {
          client.buffer.push(payload);
        }
        continue;
      }

      if (isBall) {
        // Deduplicate: never send an already-sent or stale sequence
        if (ballSeq <= client.lastSentSeq) continue;
        client.lastSentSeq = ballSeq;
      }

      this.sendJson(client, payload);
    }
  }

  public async publishMatchEvent(matchId: string, payload: Record<string, unknown>): Promise<void> {
    await getEventBus().publish(matchId, payload);
  }

  public getStats() {
    let totalClients = 0;
    const byMatch: Record<string, number> = {};
    for (const [matchId, room] of this.rooms.entries()) {
      byMatch[matchId] = room.size;
      totalClients += room.size;
    }
    return {
      totalClients,
      rooms: byMatch,
      eventBusMode: getEventBus().mode,
    };
  }

  public async close(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.unsubscribeBus) {
      this.unsubscribeBus();
      this.unsubscribeBus = null;
    }
    for (const room of this.rooms.values()) {
      for (const client of room) {
        try {
          client.ws.close(1001, "Server shutting down");
        } catch {
          // ignore
        }
      }
      room.clear();
    }
    this.rooms.clear();

    if (this.wss) {
      await new Promise<void>((resolve) => this.wss!.close(() => resolve()));
      this.wss = null;
    }
  }

  private addClient(client: ConnectedClient): void {
    let room = this.rooms.get(client.matchId);
    if (!room) {
      room = new Set();
      this.rooms.set(client.matchId, room);
    }
    room.add(client);
  }

  private removeClient(client: ConnectedClient): void {
    const room = this.rooms.get(client.matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) {
      this.rooms.delete(client.matchId);
    }
  }

  private sendJson(client: ConnectedClient, payload: Record<string, unknown>): void {
    if (client.ws.readyState !== WebSocket.OPEN) return;
    try {
      client.ws.send(JSON.stringify(payload));
    } catch {
      this.removeClient(client);
    }
  }
}

export const wsHub = new WebSocketHub();

import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import http from "node:http";
import { WebSocketHub, type BallWireEvent } from "./wsHub.js";

function makeBall(seq: number): BallWireEvent {
  return {
    type: "ball",
    seq,
    ballId: `b-${seq}`,
    matchId: "demo",
    innings: 1,
    over: Math.floor((seq - 1) / 6),
    ballInOver: ((seq - 1) % 6) + 1,
    overLabel: `${Math.floor((seq - 1) / 6)}.${((seq - 1) % 6) + 1}`,
    isLegal: true,
    runsBat: 1,
    runsExtra: 0,
    runsTotal: 1,
    extraType: "NONE",
    isBoundaryFour: false,
    isBoundarySix: false,
    isWicket: false,
    wicketType: null,
    dismissedPlayerId: null,
    dismissedPlayerName: null,
    strikerId: "s1",
    strikerName: "Striker",
    nonStrikerId: "ns1",
    nonStrikerName: "NonStriker",
    bowlerId: "bw1",
    bowlerName: "Bowler",
    scoreAfterRuns: seq,
    scoreAfterWickets: 0,
    scoreAfterLegal: seq,
    outcomeCode: "1",
    cycleNumber: 1,
    commentary: null,
    commentarySource: null,
    createdAt: new Date().toISOString(),
  };
}

describe("WebSocketHub Race-Free Replay-to-Live Handoff", () => {
  it("delivers replay, overlapping buffered live events, and subsequent live events with ZERO gaps or duplicates", async () => {
    let resolveReplay!: (balls: BallWireEvent[]) => void;
    const replayGate = new Promise<BallWireEvent[]>((res) => {
      resolveReplay = res;
    });

    const hub = new WebSocketHub(async (_matchId, _since) => replayGate);
    const server = http.createServer();
    hub.attach(server);

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address() as { port: number };

    const received: number[] = [];
    const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?matchId=demo&since=2`);

    const syncDone = new Promise<void>((resolve, reject) => {
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
        if (msg.type === "ball" && typeof msg.seq === "number") {
          received.push(msg.seq);
        }
        if (msg.type === "sync") resolve();
      });
      ws.on("error", reject);
    });

    await new Promise<void>((resolve) => ws.on("open", () => resolve()));
    // Wait briefly so handleConnection reaches the suspended DB replay query
    await new Promise((r) => setTimeout(r, 30));

    // Deliberately emit overlapping + new live balls WHILE replay DB query is STILL in flight!
    hub.deliverToRoom("demo", makeBall(4)); // overlaps replay
    hub.deliverToRoom("demo", makeBall(5)); // overlaps replay
    hub.deliverToRoom("demo", makeBall(6)); // NEW live ball emitted during replay!
    hub.deliverToRoom("demo", makeBall(7)); // NEW live ball emitted during replay!

    // Now finish the delayed DB replay with seq 3, 4, 5 (missing 6 & 7!)
    resolveReplay([makeBall(3), makeBall(4), makeBall(5)]);
    await syncDone;

    // Emit duplicate stale ball + fresh live balls after transition to LIVE
    hub.deliverToRoom("demo", makeBall(5)); // duplicate - MUST be dropped
    hub.deliverToRoom("demo", makeBall(7)); // duplicate - MUST be dropped
    hub.deliverToRoom("demo", makeBall(8)); // fresh live
    hub.deliverToRoom("demo", makeBall(9)); // fresh live

    await new Promise((r) => setTimeout(r, 60));

    expect(received).toEqual([3, 4, 5, 6, 7, 8, 9]);

    ws.close();
    await hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
});

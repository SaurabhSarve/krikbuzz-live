import { WebSocket } from "ws";

const WS_URL = process.env.WS_URL || "ws://localhost:4000/ws";
const MATCH_ID = process.env.MATCH_ID || "demo";
const CLIENT_COUNT = Number.parseInt(process.env.CLIENT_COUNT || "50", 10);
const DURATION_MS = Number.parseInt(process.env.DURATION_MS || "16000", 10);
const SINCE_SEQ = Number.parseInt(process.env.SINCE_SEQ || "0", 10);

interface ClientMetrics {
  id: number;
  connected: boolean;
  receivedSeqs: number[];
  duplicates: number;
  orderingViolations: number;
  latenciesMs: number[];
  errors: number;
  reconnectedOnce: boolean;
}

async function runLoadTest() {
  console.log(`\nKrikbuzz Live 50-Client WebSocket Load Test`);
  console.log(`Target: ${WS_URL}?matchId=${MATCH_ID}&since=${SINCE_SEQ}`);
  console.log(`Clients: ${CLIENT_COUNT} | Duration: ${DURATION_MS}ms\n`);

  const startMem = process.memoryUsage();
  const sockets: WebSocket[] = [];
  const metrics: ClientMetrics[] = [];

  const connectClient = (m: ClientMetrics, since: number) =>
    new Promise<void>((resolve) => {
      const url = `${WS_URL}?matchId=${encodeURIComponent(MATCH_ID)}&since=${since}`;
      const ws = new WebSocket(url);
      sockets[m.id] = ws;

      const timer = setTimeout(() => resolve(), 5000);
      timer.unref();

      ws.on("open", () => {
        m.connected = true;
        clearTimeout(timer);
        resolve();
      });

      ws.on("message", (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            seq?: number;
            createdAt?: string;
            replayed?: boolean;
          };
          if (msg.type === "ball" && typeof msg.seq === "number") {
            const prev = m.receivedSeqs[m.receivedSeqs.length - 1];
            if (m.receivedSeqs.includes(msg.seq)) {
              m.duplicates += 1;
              return;
            }
            if (prev !== undefined && msg.seq <= prev) {
              m.orderingViolations += 1;
            }
            m.receivedSeqs.push(msg.seq);

            if (!msg.replayed && msg.createdAt) {
              const latency = Date.now() - Date.parse(msg.createdAt);
              if (Number.isFinite(latency) && latency >= 0 && latency < 60_000) {
                m.latenciesMs.push(latency);
              }
            }
          }
        } catch {
          m.errors += 1;
        }
      });

      ws.on("error", () => {
        m.errors += 1;
        clearTimeout(timer);
        resolve();
      });
    });

  // Connect all clients simultaneously
  const connectStart = Date.now();
  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, id) => {
      const m: ClientMetrics = {
        id,
        connected: false,
        receivedSeqs: [],
        duplicates: 0,
        orderingViolations: 0,
        latenciesMs: [],
        errors: 0,
        reconnectedOnce: false,
      };
      metrics.push(m);
      return connectClient(m, SINCE_SEQ);
    })
  );
  const connectElapsed = Date.now() - connectStart;

  // Test mid-stream disconnect & reconnect replay on 5 clients
  setTimeout(() => {
    for (let i = 0; i < Math.min(5, CLIENT_COUNT); i++) {
      const m = metrics[i];
      const oldWs = sockets[i];
      if (!oldWs) continue;
      oldWs.once("close", () => {
        const lastSeq = m.receivedSeqs[m.receivedSeqs.length - 1] ?? SINCE_SEQ;
        setTimeout(() => {
          m.reconnectedOnce = true;
          void connectClient(m, lastSeq);
        }, 2600);
      });
      oldWs.close();
    }
  }, Math.floor(DURATION_MS / 3));

  // Wait for live balls to stream
  await new Promise((r) => setTimeout(r, DURATION_MS));

  // Close all sockets cleanly
  for (const ws of sockets) {
    try {
      ws.close();
    } catch {
      // ignore
    }
  }

  // Analyze results
  const connectedCount = metrics.filter((m) => m.connected).length;
  const totalDuplicates = metrics.reduce((s, m) => s + m.duplicates, 0);
  const totalOrderingViolations = metrics.reduce((s, m) => s + m.orderingViolations, 0);
  const totalErrors = metrics.reduce((s, m) => s + m.errors, 0);

  const allSeqSet = new Set<number>();
  for (const m of metrics) for (const s of m.receivedSeqs) allSeqSet.add(s);
  const sortedGlobal = Array.from(allSeqSet).sort((a, b) => a - b);

  // Measure missing events per client relative to each client's own min..max span
  let totalMissing = 0;
  for (const m of metrics) {
    if (m.receivedSeqs.length === 0) continue;
    const minS = m.receivedSeqs[0];
    const maxS = m.receivedSeqs[m.receivedSeqs.length - 1];
    for (let s = minS; s <= maxS; s++) {
      if (!m.receivedSeqs.includes(s)) totalMissing += 1;
    }
  }

  const allLatencies = metrics.flatMap((m) => m.latenciesMs).sort((a, b) => a - b);
  const avgLatency =
    allLatencies.length > 0
      ? Math.round(allLatencies.reduce((a, b) => a + b, 0) / allLatencies.length)
      : 0;
  const p95Latency =
    allLatencies.length > 0
      ? allLatencies[Math.min(allLatencies.length - 1, Math.floor(allLatencies.length * 0.95))]
      : 0;
  const maxLatency = allLatencies.length > 0 ? allLatencies[allLatencies.length - 1] : 0;

  const endMem = process.memoryUsage();
  const report = {
    clientsRequested: CLIENT_COUNT,
    clientsConnected: connectedCount,
    connectTimeMs: connectElapsed,
    uniqueBallsObserved: sortedGlobal.length,
    seqRange: sortedGlobal.length ? `${sortedGlobal[0]}..${sortedGlobal[sortedGlobal.length - 1]}` : "none",
    reconnectedClientsTested: metrics.filter((m) => m.reconnectedOnce).length,
    totalDuplicates,
    totalMissing,
    totalOrderingViolations,
    totalErrors,
    liveDeliveryLatencyMs: { avg: avgLatency, p95: p95Latency, max: maxLatency },
    clientHeapMB: {
      start: Number((startMem.heapUsed / 1024 / 1024).toFixed(2)),
      end: Number((endMem.heapUsed / 1024 / 1024).toFixed(2)),
    },
  };

  console.log("LOAD TEST RESULTS:");
  console.log(JSON.stringify(report, null, 2));

  if (connectedCount < CLIENT_COUNT || totalOrderingViolations > 0 || totalMissing > 0 || totalDuplicates > 0) {
    process.exitCode = 1;
  }
}

runLoadTest().catch((err) => {
  console.error("Load test failed:", err);
  process.exit(1);
});

# Krikbuzz Live — System Architecture

## 1. High-Level System Diagram

```mermaid
flowchart LR
  subgraph Client["React 18 + Vite PWA"]
    UI["Scoreboard / Tabs / Charts"]
    WSClient["MatchWebSocketClient\n(lastSeq + Dedup + Gap Recovery)"]
    Cache["LocalStorage Offline Snapshot\n+ Service Worker Shell"]
  end

  subgraph Backend["Node.js 20 + Express + ws"]
    API["REST API (/api/*)"]
    Auth["JWT + RBAC Middleware"]
    Engine["Pure Cricket Scoring Engine"]
    Sim["Always-Live Demo Simulator\n(DB Lease Lock)"]
    Hub["Race-Free WebSocket Hub\n(/ws?matchId=...&since=...)"]
    Bus["EventBus\n(In-Memory or Redis Pub/Sub)"]
    AI["Modular AI Services\n(Commentary | Moderation | Ask)"]
  end

  subgraph Data["Persistence & External"]
    PG[("PostgreSQL 16\n(Prisma ORM, 15 Models)")]
    Redis[("Redis 7 Pub/Sub\n(Optional Multi-Instance)")]
    Gemini["Google Gemini API\n(@google/genai)"]
  end

  UI -->|HTTPS / Bearer JWT| API
  UI <--> Cache
  WSClient <-->|WSS| Hub
  API --> Auth --> PG
  API --> Engine --> PG
  Sim --> Engine --> PG
  Sim --> Bus
  API --> Bus
  Bus -.->|Optional REDIS_URL| Redis
  Bus --> Hub
  AI -->|Timeout + Retry + Fallback| Gemini
  API --> AI
  Hub -->|Replay Query| PG
```

---

## 2. Race-Free WebSocket Replay-to-Live Handoff

A naive implementation that queries old balls first and subscribes to live broadcasts afterward loses any ball published between the query returning and the subscription registering.

Krikbuzz Live eliminates this race completely inside `apps/backend/src/services/wsHub.ts`:

```mermaid
sequenceDiagram
  participant C as WebSocket Client
  participant H as WebSocketHub
  participant DB as PostgreSQL

  C->>H: Connect /ws?matchId=demo&since=10
  H->>H: 1. Register client in BUFFERING mode (lastSentSeq=10)
  H->>DB: 2. SELECT balls WHERE matchId='demo' AND seq > 10 ORDER BY seq ASC
  Note over H: Live ball #13 arrives during DB query -> appended to client.buffer
  DB-->>H: Returns balls #11, #12
  H->>C: 3. Send replayed #11, #12 (advance lastSentSeq=12)
  H->>H: 4. Synchronously sort & drain client.buffer (skip seq <= lastSentSeq)
  H->>C: Send live #13 (advance lastSentSeq=13)
  H->>H: 5. Atomically flip mode = LIVE (zero awaits!)
  H->>C: Send { type: "sync", lastSeq: 13 }
  Note over H,C: Subsequent balls stream directly in LIVE mode with dedup guard
```

Because Node.js executes steps 4 and 5 synchronously in a single event-loop turn, **no live ball can slip through the handoff boundary**, **duplicates are dropped by `seq <= lastSentSeq`**, and **ordering is strictly monotonic**.

---

## 3. Database Entity-Relationship Diagram

```mermaid
erDiagram
  USER ||--o{ PREDICTION : places
  USER ||--o{ LEADERBOARD_ENTRY : ranks
  USER ||--o{ CHAT_MESSAGE : sends
  USER ||--o| USER_STATISTICS : tracks
  TEAM ||--o{ PLAYER : has
  MATCH ||--o{ INNINGS : contains
  MATCH ||--o{ BALL : records
  MATCH ||--|| CHAT_ROOM : owns
  INNINGS ||--o{ BALL : includes
  BALL ||--o| COMMENTARY : describes
  PREDICTION ||--o| PREDICTION_RESULT : scores
  CHAT_ROOM ||--o{ CHAT_MESSAGE : stores
  AI_CONVERSATION ||--o{ AI_MESSAGE : logs
```

---

## 4. Always-Live Demo Simulator Architecture

- Runs on a backend `setInterval` inside `DemoSimulatorService` — completely independent of connected browsers.
- **Distributed Lease Lock**: Before ticking, the instance runs an atomic `updateMany` checking `simLeaseOwner IS NULL OR simLeaseOwner = self OR simLeaseExpiresAt < now()`. Only the single leaseholder may generate the next ball.
- **Monotonic Sequencing**: Inside a PostgreSQL transaction, `match.lastSeq` is incremented atomically and written with `@@unique([matchId, seq])` on `Ball`.
- **Automatic Cycle Rollover**: When the 2nd innings concludes, the simulator pauses briefly to display the result and automatically starts the next cycle (preserving monotonic `seq` numbers across cycles so reconnecting clients never see sequence resets).

---

## 5. Grounded AI Pipeline

```
User Question
   ↓
Intent Classification (blocks out-of-scope topics like weather, crypto, winner odds)
   ↓
Structured PostgreSQL Query (via getMatchScorecard)
   ↓
Verified Match Facts JSON + Deterministic Reference Answer
   ↓
Google Gemini Rephrasing (optional, timeout-bounded)
   ↓
Numerical Fact Validation (verifies every DB integer/decimal appears unmodified)
   ↓
Final {"answer": "..."} Response
```

Ball-by-ball commentary runs **asynchronously** via `setImmediate(...)` *after* the ball is committed and broadcast over WebSocket, ensuring AI latency or failure can never slow down the scoreboard.

---

## 6. Scaling Toward 100,000 Concurrent Users

*Note: Current measured verification targets 50 concurrent WebSocket clients on a single node instance. Below is the proposed horizontal scaling roadmap for 100,000 concurrent fans:*

1. **Stateless WebSocket Gateway Tier** — Deploy ~20 horizontal Node/ws pods behind a sticky-free L4/L7 load balancer (~5,000 idle sockets per 2 vCPU pod).
2. **Redis Pub/Sub / Streams Fan-Out** — Replace in-memory `EventBus` with Redis Pub/Sub (already abstracted in `src/services/eventBus.ts` via `REDIS_URL`), or Kafka/NATS for multi-region replay durability.
3. **Read Caching & Coalesced Replay** — Cache recent balls (`seq > N - 200`) in Redis sorted sets (`ZRANGEBYSCORE`) so a 20,000-user reconnect storm does not hit PostgreSQL simultaneously.
4. **PostgreSQL Scaling** — Write primary for transactions + PgBouncer connection pooling + read replicas for scorecards/leaderboards + monthly range partitioning on `Ball` and `ChatMessage`.
5. **Distributed Rate Limiting** — Move the 5-msg/10s sliding-window chat limiter from process memory to a Redis Lua script so limits hold uniformly across all pods.
6. **Edge CDN & Static Offloading** — Serve Vite frontend, icons, and service worker globally on Vercel Edge; push static match snapshots to CDN when offline.

---

## 7. Key Architectural Trade-Offs

- **Single authoritative scorecard projection vs. client-side accumulation**: Clients refetch the projected scorecard on each ball pulse (fast, guaranteed consistent with DB, never drifts on missed/extra deliveries) rather than maintaining a brittle duplicate cricket engine in React.
- **Buffer-before-query vs. snapshot isolation cursors**: In-process buffering + `seq` deduplication is simple, race-free, and zero-overhead on PostgreSQL compared to holding open `REPEATABLE READ` transactions during socket sends.
- **Deterministic fallback policies**: Every AI surface degrades gracefully without throwing 500s or silently disabling moderation.

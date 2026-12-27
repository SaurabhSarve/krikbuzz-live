# Krikbuzz Live — Architecture Overview

For the original full architectural deep-dive, see also [../ARCHITECTURE.md](../ARCHITECTURE.md).

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser — React 18 + Vite PWA"]
    UI["Pages & Match Centre\n(React Router 7, Tailwind CSS)"]
    WS["MatchWebSocketClient\n(lastSeq + Dedup + Gap Recovery)"]
    Cache["Offline Snapshot\n(localStorage + Service Worker)"]
  end

  subgraph Server["Node.js 20 + Express + ws"]
    API["REST API (/api/*)"]
    Auth["JWT Auth + RBAC + Rate Limiters"]
    Engine["Pure Cricket Scoring Engine"]
    Sim["Always-Live Demo Simulator\n(PostgreSQL Lease Lock)"]
    Hub["Race-Free WebSocket Hub\n(/ws?matchId=...&since=...)"]
    Bus["EventBus\n(Redis Pub/Sub or In-Memory)"]
    AI["Gemini AI Services\n(Commentary | Ask | Moderation)"]
  end

  subgraph Infra["Data & External"]
    PG[("PostgreSQL 16\n(Prisma ORM, 15 Models)")]
    Redis[("Redis 7 Pub/Sub\n(krikbuzz:match-events)")]
    Gemini["Google Gemini API\n(gemini-3.5-flash-lite)"]
  end

  UI -->|HTTPS / Bearer JWT| API
  UI <--> Cache
  WS <-->|WS / WSS| Hub
  API --> Auth --> PG
  API --> Engine --> PG
  Sim --> Engine --> PG
  Sim --> Bus
  API --> Bus
  Bus --> Redis --> Hub
  AI -->|Timeout + Retry + Fallback| Gemini
  API --> AI
  Hub -->|Replay Query| PG
```

## Key Design Decisions

1. **Authoritative Database Truth**: Every ball is inserted into PostgreSQL with a monotonically increasing integer `seq` (`@@unique([matchId, seq])`) *before* being published to Redis Pub/Sub / WebSocket clients.
2. **Race-Free Replay-to-Live Handoff** (`apps/backend/src/services/wsHub.ts`): Clients register in `BUFFERING` mode *before* querying missed balls (`seq > since`). Replay frames send in order, then buffered live frames drain synchronously with deduplication (`seq <= lastSentSeq`) before flipping atomically to `LIVE`.
3. **Single Persistent Socket per Match** (`apps/frontend/src/hooks/useLiveMatch.ts`): WebSocket lifecycle is scoped to `[matchId, queryClient]`; incoming HTTP scorecards only advance the deduplication watermark without reconnecting.
4. **Distributed Demo Simulator Lease** (`apps/backend/src/services/simulatorService.ts`): Conditional atomic `updateMany` against `simLeaseOwner` / `simLeaseExpiresAt` ensures multiple backend instances never emit duplicate deliveries.
5. **Grounded AI Pipeline** (`apps/backend/src/services/ai/askMatch.ts`): Classifies intent → queries PostgreSQL facts → optional Gemini phrasing → validates every required number appears intact → returns `{"answer":"..."}` with deterministic fallbacks.
6. **Lazy-Loaded Performance**: Route-level `React.lazy` code splitting + lazy-loaded Recharts (`MatchCharts`) keep initial JS small and match opening responsive on mobile devices.

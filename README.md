# Krikbuzz Live

> **Your Cricket. Your Moment. Live.**

A full-stack, real-time cricket match centre featuring an authoritative server-side cricket scoring engine, an always-live backend demo simulator (`id: "demo"`), race-free WebSocket replay and recovery, over-by-over fan predictions with deterministic leaderboard tie-breakers, rate-limited AI-moderated fan chat, and fact-grounded Gemini AI insights.

Built by **Saurabh Sarve** (`SaurabhSarve/krikbuzz-live`) for the AccioJob AI Open Round 2 Full Stack Developer Build challenge.

---

## Core Features

- **Always-Live Demo Match (`demo`)** — Runs autonomously on the backend with PostgreSQL lease locking so multiple server instances never emit duplicate deliveries. Persists every ball, increments monotonic integer `seq`, transitions innings, completes matches, and automatically starts fresh cycles.
- **Race-Free WebSocket Streaming (`/ws?matchId=<id>&since=<seq>`)** — Registers clients in `BUFFERING` mode *before* querying PostgreSQL for replay events, streams missed balls in sequence order, synchronously drains buffered live events with deduplication, and flips to `LIVE` with zero missed balls or ordering violations.
- **Authoritative Cricket Scoring Engine** — Pure, unit-tested engine supporting dots, 1s, 2s, 3s, 4s, 6s, wides, no-balls, byes, leg byes, wickets (bowled, caught, LBW, run out, stumped, hit wicket), strike rotation, bowler rotation, partnerships, fall of wickets, target chases, CRR/RRR, SR, and economy.
- **Predictions & Leaderboard** — Predict `0-5`, `6-10`, or `11+` runs before each over begins. Locks atomically when the first ball (even a wide/no-ball) of that over is bowled. Scores after over completion (`10` exact, `3` adjacent, `0` miss) inside a PostgreSQL transaction.
- **Fan Chat & Moderation** — Real-time match chat with a server-side sliding-window rate limit (`5` messages / `10` seconds per user, HTTP `429`) and AI + deterministic fallback moderation blocking abuse with HTTP `422` before saving or broadcasting.
- **Grounded Gemini AI Suite** —
  1. **Async Ball-by-Ball Commentary** (never delays live scoreboard or WS broadcast; deterministic fallback).
  2. **Ask the Match** (`POST /api/matches/:id/ask`): Intent classification → PostgreSQL facts → Gemini phrasing → Numerical fact validation → `{"answer":"..."}`. Refuses unsupported questions cleanly.
  3. **AI Chat Moderation** (separate structured JSON safety classifier + deterministic fallback).
  4. **Bonus: AI Innings Highlights** (`GET /api/matches/:id/summary`).
- **Premium Responsive PWA Frontend** — Midnight navy & emerald broadcast aesthetic, Recharts Manhattan & Worm visualizations, mobile bottom navigation (tested 360px–1440px+), browser wicket alerts, voice Ask-the-Match, and honest offline scorecard snapshots showing the exact last sync timestamp.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, React Router, TanStack Query, Recharts |
| Backend | Node.js 20, Express, TypeScript, `ws`, Zod, JWT, `bcryptjs`, Helmet, CORS, `express-rate-limit` |
| Database | PostgreSQL 16 + Prisma ORM (`15` normalized models) |
| Realtime Scaling | Modular EventBus (In-Memory default + optional Redis Pub/Sub via `REDIS_URL`) |
| AI | Google Gemini (`@google/genai`, default `gemini-3.5-flash-lite`) + deterministic fallbacks |
| Testing | Vitest, React Testing Library, Supertest, `embedded-postgres` integration suite, 50-client WS load test |

---

## Local Setup

### 1. Install Dependencies
```powershell
git clone https://github.com/SaurabhSarve/krikbuzz-live.git
cd krikbuzz-live
npm install
```

### 2. Configure Environment
Copy `.env.example` to `apps/backend/.env` and `apps/frontend/.env` and update values. Never commit `.env` files.

### 3. Start PostgreSQL
Option A — Docker Compose:
```powershell
docker compose up -d postgres redis
```
Option B — Built-in local PostgreSQL (no Docker required):
```powershell
npx tsx apps/backend/scripts/start-local-db.ts
```

### 4. Apply Schema & Seed
```powershell
npm run db:generate
npx prisma db push --schema=apps/backend/prisma/schema.prisma
npm run db:seed
```

### 5. Run Development Servers
```powershell
npm run dev:backend   # http://localhost:4000 (WS: ws://localhost:4000/ws)
npm run dev:frontend  # http://localhost:5173
```

---

## Demo & Admin Accounts

| Role | Email | Notes |
| --- | --- | --- |
| Fan (seeded) | `fan@krikbuzz.live` | Password configured via `DEMO_FAN_PASSWORD` (default in `.env.example`: `KrikbuzzFan!2026`). |
| Admin | Provisioned securely | Public signup **never** grants admin. Run `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:bootstrap --workspace=apps/backend`. |

---

## Testing & Verification

```powershell
# Unit & race-condition tests (backend + frontend)
npm test

# Full PostgreSQL + Supertest + WebSocket integration suite
$env:RUN_INTEGRATION_TESTS="true"
$env:DATABASE_URL="postgresql://krikbuzz:krikbuzz_dev_password@127.0.0.1:5433/krikbuzz_live?schema=public"
npm run test:backend

# 50-Client Simultaneous WebSocket Load & Replay Test
npm run load-test
```

---

## Official API Contract Summary

- `GET /api/health` → `{"status":"ok"}`
- `POST /api/auth/signup` → `{"token":"...","user":{...}}`
- `POST /api/auth/login` → `{"token":"...","user":{...}}`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>` → `{"balls":[...]}`
- `WS /ws?matchId=<id>&since=<seq>` → ball events with `{"type":"ball","seq":<int>,...}`
- `POST /api/matches/:id/predictions` (`0-5` | `6-10` | `11+`)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` (5 msgs/10s; HTTP `422` moderated)
- `POST /api/matches/:id/ask` → `{"answer":"..."}`
- `POST /api/matches/:id/simulate` (admin only)

See [API.md](./API.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE.md](./DATABASE.md), and [WALKTHROUGH.md](./WALKTHROUGH.md) for complete documentation.

---

## Feature Completion Table

| Requirement | Status | Evidence |
| --- | --- | --- |
| Auth & Roles (fan/admin, JWT, bcrypt) | Complete | `authService.ts`, `middleware/auth.ts`, `integration.test.ts` |
| Normalized PostgreSQL Schema (15 models) | Complete | `prisma/schema.prisma`, `DATABASE.md` |
| Cricket Scoring Engine (all delivery types) | Complete | `engine/cricketEngine.ts`, `cricketEngine.test.ts` |
| Always-Live `demo` Simulator (DB lease lock) | Complete | `services/simulatorService.ts` |
| Race-Free WebSocket Hub & Replay | Complete | `services/wsHub.ts`, `wsHub.test.ts`, `scripts/load-test.ts` |
| Predictions & Leaderboard Tie-Breakers | Complete | `services/predictionService.ts`, `predictionService.test.ts` |
| Fan Chat (5/10s + HTTP 422 moderation) | Complete | `services/chatService.ts`, `ai/moderation.ts` |
| Gemini AI Commentary, Ask & Moderation | Complete | `services/ai/*`, `ai.test.ts` |
| Responsive Broadcast Frontend + PWA | Complete | `apps/frontend/src/*` |
| Bonus: Offline Snapshot, Wicket Alerts, AI Summary, Voice Ask, Redis Bus | Complete | `offlineCache.ts`, `sw.js`, `inningsSummary.ts`, `eventBus.ts` |

---

## AI Usage Log

- Google Gemini (`@google/genai`, configurable via `GEMINI_MODEL`, default `gemini-3.5-flash-lite`) powers:
  - Async one-line ball-by-ball commentary (strictly grounded in ball payload).
  - Ask the Match natural-language rephrasing over verified PostgreSQL facts (with numerical validation guard).
  - Structured JSON chat moderation classifier.
  - 3-bullet innings highlight summaries.
- Deterministic fallbacks keep every feature functional if `GEMINI_API_KEY` is omitted, throttled, or experiencing an outage.

---

## Known Limitations

- Deployment URLs require external Vercel/Render/PostgreSQL credentials to publish publicly.
- Single-instance in-memory chat rate limiting resets on server restart; for multi-instance production, move the sliding window counter into Redis sorted sets.
- Current measured capacity is verified for 50 concurrent WebSocket clients; 100,000-user scaling requires the horizontal architecture detailed in [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## Measured Verification Results (Local Embedded PostgreSQL)

- **Backend unit + race-condition tests:** 14 passed, 0 failed (`cricketEngine.test.ts`, `wsHub.test.ts`, `ai.test.ts`, `predictionService.test.ts`)
- **Frontend component tests:** 2 passed, 0 failed (`App.test.tsx`)
- **Full PostgreSQL + Supertest + WS integration tests:** 7 passed, 0 failed (`integration.test.ts`, 846ms)
- **50-client simultaneous WebSocket load & reconnect replay test** (`scripts/load-test.ts`):
  - Connected: `50 / 50` in `123 ms`
  - Sequence span observed: `1..26` (26 unique balls)
  - Reconnected mid-stream clients tested: `5`
  - Missing events: `0` | Duplicates: `0` | Ordering violations: `0` | Errors: `0`
  - Live delivery latency: avg `12 ms`, p95 `18 ms`, max `19 ms`

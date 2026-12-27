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

## Local Setup (Windows PowerShell & CMD)

### Prerequisites
- Node.js 20+ and npm 10+
- Docker Desktop running (`krikbuzz-postgres` on port `5432`, `krikbuzz-redis` on port `6379`)
- Note: Do **not** use a separate local Windows PostgreSQL instance on port `5433`; this app targets Docker PostgreSQL on port `5432`.

### 1. Install Dependencies
```powershell
git clone https://github.com/SaurabhSarve/krikbuzz-live.git
cd krikbuzz-live
npm install
```

### 2. Start Docker PostgreSQL 16 & Redis 7
```powershell
docker compose up -d postgres redis
docker ps
```

Verify both containers report `(healthy)` and test connectivity:
```powershell
docker exec krikbuzz-redis redis-cli ping
```

### 3. Configure Environment Files (IMPORTANT for npm workspaces)
Prisma CLI reads `.env` from the **workspace directory** (`apps/backend/.env`), **not** the repository root. Never commit real `.env` files.

Create `apps/backend/.env` (UTF-8 **without BOM**):
```env
NODE_ENV=development
PORT=4000
HOST=0.0.0.0
DATABASE_URL=postgresql://krikbuzz:YOUR_URL_ENCODED_PASSWORD@localhost:5432/krikbuzz_live?schema=public
REDIS_URL=redis://localhost:6379
JWT_SECRET=YOUR_STRONG_64_CHAR_RANDOM_SECRET
JWT_EXPIRES_IN=7d
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SIMULATOR_ENABLED=true
SIMULATOR_INTERVAL_MS=2800
SIMULATOR_LEASE_MS=15000
SIMULATOR_RESTART_DELAY_MS=12000
ADMIN_EMAIL=
ADMIN_PASSWORD=
ADMIN_NAME=Match Admin
DEMO_FAN_EMAIL=fan@krikbuzz.live
DEMO_FAN_PASSWORD=YOUR_SECURE_DEMO_PASSWORD
DEMO_FAN_NAME=Demo Fan
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_MS=8000
GEMINI_MAX_RETRIES=2
LOG_LEVEL=info
```

Create `apps/frontend/.env`:
```env
VITE_API_URL=http://localhost:4000
VITE_WS_URL=ws://localhost:4000/ws
```

### 4. Generate Prisma Client, Migrate & Seed
```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
```
To inspect migration status, run inside `apps/backend` so Prisma loads `apps/backend/.env`:
- **PowerShell:**
  ```powershell
  Set-Location apps\backend; npx prisma migrate status
  ```
- **CMD:**
  ```cmd
  cd apps\backend && npx prisma migrate status
  ```

### 5. Run Development Servers
Open two terminals at the repo root:
```powershell
npm run dev:backend   # http://localhost:4000 (WS: ws://localhost:4000/ws)
npm run dev:frontend  # http://localhost:5173 (falls back to 5174 if 5173 is busy)
```

### Troubleshooting
- **`Environment variable not found: DATABASE_URL`** — Ensure `.env` exists at `apps/backend/.env` (not only repo root) and run Prisma commands via root npm scripts (`npm run db:migrate`) or from inside `apps/backend`.
- **`Error code: P1012: URL must start with postgresql://`** — Check for a doubled prefix (`DATABASE_URL=DATABASE_URL=postgresql://...`), surrounding quotes, or a UTF-8 BOM written by PowerShell 5.1 `Set-Content -Encoding UTF8`. Write UTF-8 without BOM.
- **Database auth fails when password contains `@`, `#`, `:`, `/`** — URL-encode special characters in `DATABASE_URL` (e.g., `@` → `%40`).
- **Port `5173` already in use** — Vite automatically switches to `5174`; backend development CORS allows any `http://localhost:<port>`.
- **Redis unreachable** — Backend logs a warning and gracefully falls back to in-memory `EventBus` for single-instance mode.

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
- **50-client simultaneous WebSocket load & reconnect replay test (Live Docker PostgreSQL 16 + Redis 7 Pub/Sub + Gemini)** (`ws://localhost:4000/ws`):
  - Connected: `50 / 50` in `145 ms`
  - Sequence span observed: `1..32` (32 unique balls)
  - Reconnected mid-stream clients tested: `5`
  - Missing events: `0` | Duplicates: `0` | Ordering violations: `0` | Errors: `0`
  - Live delivery latency: avg `45 ms`, p95 `240 ms`, max `241 ms`
- **Legacy local embedded PostgreSQL 50-client benchmark** (`scripts/verify-e2e.ts`):
  - Connected: `50 / 50` in `123 ms` | Sequence span: `1..26` | 0 missing / 0 duplicates / 0 ordering violations | avg `12 ms`, p95 `18 ms`, max `19 ms`

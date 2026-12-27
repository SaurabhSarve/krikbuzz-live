# Krikbuzz Live

> **Cricket never stops.** — Every ball. Every boundary. Every moment. Follow the game live.

A real-time, full-stack cricket match centre built with **React 18 + TypeScript**, **Node.js + Express**, **PostgreSQL 16 + Prisma ORM**, **Redis 7 Pub/Sub**, **WebSockets**, and **Google Gemini AI**.

---

## Live Production Deployment (₹0 Free-Tier Stack)

| Resource | URL / Endpoint |
| --- | --- |
| **Live Web App (Vercel Hobby)** | https://krikbuzz-live-flame-ten.vercel.app/ |
| **Backend API (Render Free)** | https://krikbuzz-live-api-f4sv.onrender.com/ |
| **Health Check** | https://krikbuzz-live-api-f4sv.onrender.com/api/health |
| **Always-Live Demo Match** | https://krikbuzz-live-api-f4sv.onrender.com/api/matches/demo |
| **WebSocket Stream** | `wss://krikbuzz-live-api-f4sv.onrender.com/ws?matchId=demo&since=0` |

> **Cold-start & free-tier note:** The backend runs on **Render Free Web Service** (paired with **Neon Free PostgreSQL**, **Upstash Free Redis**, and **Google Gemini Free Tier**). After 15 minutes of inactivity, Render sleeps the backend; the first request after idle takes ~**45–60 seconds** to wake cleanly.  
> **AI quota conservation:** Live commentary calls Gemini selectively for priority events (wickets, boundaries, end of over, milestones) with caching, throttling, and a 60s `429` circuit-breaker cooldown so routine deliveries never exhaust free-tier RPM/RPD quotas. When Gemini is rate-limited or unavailable, deterministic fact-faithful fallbacks keep every feature working with truthful `provider`/`source` metadata.

---

## Demo Video

- **Script & Recording Guide:** [docs/SHOWCASE_SCRIPT.md](./docs/SHOWCASE_SCRIPT.md)
- **Interactive Browser Showcase Player:** [docs/showcase/index.html](./docs/showcase/index.html)
- **Production Report & Metadata:** [docs/showcase/recording-report.md](./docs/showcase/recording-report.md) · [docs/showcase/video-metadata.txt](./docs/showcase/video-metadata.txt)
- **Rendered MP4 (local artifact, gitignored):** `docs/showcase/krikbuzz-live-demo.mp4` (`1920×1080`, 30 fps, H.264/AAC, `en-IN-PrabhatNeural` narration, `00:02:40.08`, `23.11 MB`). Upload to YouTube (Unlisted) or a GitHub Release when sharing publicly.

---

## Screenshots

*Actual screenshots captured from the running application (`http://localhost:5174/` connected to Docker PostgreSQL 16, Redis 7 Pub/Sub, and Gemini AI).*

| Desktop Homepage | Featured Broadcast & Match Centre |
| --- | --- |
| ![Desktop Homepage](./docs/screenshots/homepage-desktop.png) | ![Featured Broadcast](./docs/screenshots/featured-broadcast.png) |

| Live Scoreboard | Broadcast Commentary Timeline |
| --- | --- |
| ![Live Scoreboard](./docs/screenshots/live-scoreboard.png) | ![Commentary Timeline](./docs/screenshots/commentary-timeline.png) |

| Scorecard | Ask the Match AI |
| --- | --- |
| ![Scorecard](./docs/screenshots/scorecard.png) | ![Ask AI](./docs/screenshots/ask-ai.png) |

| Mobile Homepage (`390×844`) | Mobile Live Match (`390×844`) |
| --- | --- |
| ![Mobile Homepage](./docs/screenshots/homepage-mobile.png) | ![Mobile Live Match](./docs/screenshots/live-match-mobile.png) |

---

## Key Features

- **Live Cricket Scores & Always-Live Demo Match (`demo`)** — Runs autonomously on the backend with PostgreSQL lease locking so multiple server instances never emit duplicate deliveries. Preserves monotonic integer `seq` across innings and cycles.
- **Race-Free WebSocket Streaming (`/ws?matchId=<id>&since=<seq>`)** — Registers clients in `BUFFERING` mode *before* querying replay events from PostgreSQL, streams missed balls in order, synchronously drains buffered live events with deduplication, and flips atomically to `LIVE`.
- **Vertical Broadcast Commentary Timeline** — Real-time Gemini commentary (async, non-blocking, deterministic fallback), `SIX!` / `FOUR` / `WICKET` callouts, `Auto-scroll On / Paused` toggle, and floating **Jump to Latest** button.
- **Full Scorecards, Squads & Stats** — Authoritative batting/bowling cards, active striker/bowler highlights, extras, partnerships, fall of wickets, real 11-player rosters with captain badges, and lazy-loaded Recharts Manhattan/Worm graphs.
- **Over-by-Over Predictions & Leaderboard** — Predict `0-5`, `6-10`, or `11+` runs before each over begins (server-side lock on first delivery). Scored atomically (`10` exact, `3` adjacent, `0` miss) with deterministic tie-breakers.
- **Fan Community Chat & Moderation** — Real-time match chat with a `5` messages / `10` seconds rate limit (`429`) and pre-persistence AI + deterministic fallback moderation (`422`).
- **Grounded Ask the Match AI (`POST /api/matches/:id/ask`)** — Classifies intent, fetches verified PostgreSQL facts, optionally phrases with Gemini (`gemini-3.5-flash-lite`), validates every required number, refuses out-of-scope questions, and protects quota with a dedicated `20 req/min` limiter.
- **Authentication & RBAC** — `bcrypt` password hashing, signed JWT Bearer tokens, public signup hardcoded to `fan`, and server-side admin verification on `POST /api/matches/:id/simulate`.
- **Offline PWA Support** — Service worker caches app shell; `localStorage` stores last synchronized scorecard snapshot and honestly labels offline timestamps.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 6, React Router 7, Tailwind CSS, Framer Motion, Lucide React, TanStack Query, Recharts |
| Backend | Node.js 20, Express 4, TypeScript, `ws`, Zod 4, JWT, `bcryptjs`, Helmet, CORS, `express-rate-limit` |
| Database & Cache | PostgreSQL 16, Prisma ORM 6 (`15` normalized models), Redis 7 Pub/Sub (`ioredis`) |
| AI | Google Gemini (`@google/genai`, default `gemini-3.5-flash-lite`) + deterministic fallbacks |
| Testing | Vitest 4, jsdom 29, React Testing Library, Supertest, `embedded-postgres` isolated integration suite, 50-client WS load test |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["React 18 + Vite PWA"]
    UI["Pages & Match Centre"]
    WS["MatchWebSocketClient\n(lastSeq + Dedup + Gap Recovery)"]
  end

  subgraph Backend["Node.js 20 + Express + ws"]
    API["REST API (/api/*)"]
    Engine["Pure Cricket Scoring Engine"]
    Sim["Always-Live Simulator\n(DB Lease Lock)"]
    Hub["Race-Free WebSocket Hub\n(/ws?matchId=...&since=...)"]
    Bus["EventBus\n(Redis Pub/Sub or In-Memory)"]
    AI["Gemini AI Services"]
  end

  subgraph Infra["Data & External"]
    PG[("PostgreSQL 16\n(Prisma ORM)")]
    Redis[("Redis 7 Pub/Sub")]
    Gemini["Google Gemini API"]
  end

  UI -->|HTTPS / Bearer JWT| API
  WS <-->|WS / WSS| Hub
  API --> Engine --> PG
  Sim --> Engine --> PG
  Sim --> Bus
  API --> Bus
  Bus --> Redis --> Hub
  AI --> Gemini
  API --> AI
  Hub -->|Replay Query| PG
```

---

## Local Setup (Windows PowerShell & CMD)

### Prerequisites
- Node.js 20+ and npm 10+
- Docker Desktop running (`postgres:16-alpine` on port `5432`, `redis:7-alpine` on port `6379`)
- Note: Do **not** point this app at a separate local Windows PostgreSQL service on port `5433`.

### 1. Install Dependencies
```powershell
npm install
```

### 2. Start Docker PostgreSQL 16 & Redis 7
```powershell
docker compose up -d postgres redis
docker ps
```

### 3. Configure Environment Files
Prisma CLI loads `.env` from the backend workspace directory (`apps/backend/.env`), **not** the repository root. Never commit real `.env` files.

Create `apps/backend/.env` (UTF-8 **without BOM**; see [.env.example](./.env.example)):
- Set `DATABASE_URL` (URL-encode special characters like `@` → `%40`).
- Set `REDIS_URL=redis://localhost:6379`.
- Set a strong random `JWT_SECRET` (64+ hex characters recommended).
- Optionally set `GEMINI_API_KEY` (server-side only; deterministic fallbacks remain active if unset).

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
To check migration status, run from `apps/backend`:
- **PowerShell:** `Set-Location apps\backend; npx prisma migrate status`
- **CMD:** `cd apps\backend && npx prisma migrate status`

### 5. Run Development Servers
```powershell
npm run dev:backend   # http://localhost:4000 (WS: ws://localhost:4000/ws)
npm run dev:frontend  # http://localhost:5173 (falls back to 5174 if 5173 is in use)
```

---

## Environment Variables

| Variable | Scope | Description |
| --- | --- | --- |
| `NODE_ENV` | Backend | `development`, `test`, or `production` |
| `PORT` / `HOST` | Backend | Server listen address (defaults `4000` / `0.0.0.0`) |
| `DATABASE_URL` | Backend | PostgreSQL connection string (URL-encode password special chars) |
| `REDIS_URL` | Backend | Optional Redis Pub/Sub URL (`redis://localhost:6379`) |
| `JWT_SECRET` | Backend | Strong secret for JWT signing (prod rejects dev placeholder) |
| `JWT_EXPIRES_IN` | Backend | Token lifetime (default `7d`) |
| `CORS_ORIGINS` | Backend | Comma-separated exact allowed origins |
| `SIMULATOR_ENABLED` | Backend | Toggle always-live `demo` simulator (`true` / `false`) |
| `SIMULATOR_INTERVAL_MS` | Backend | Delivery interval in ms (default `2800`) |
| `DEMO_FAN_EMAIL` / `DEMO_FAN_PASSWORD` | Backend | Seeded demo fan account credentials |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Backend | Optional admin bootstrap (never assigned via signup) |
| `GEMINI_API_KEY` | Backend | Optional Google Gemini API key (never expose to frontend) |
| `GEMINI_MODEL` | Backend | Default `gemini-3.5-flash-lite` |
| `VITE_API_URL` | Frontend | Public backend API base URL |
| `VITE_WS_URL` | Frontend | Public WebSocket endpoint URL |

---

## Testing

```powershell
# Typecheck, production build, and unit/race tests
npm run typecheck
npm run build:frontend
npm test

# Isolated PostgreSQL + Supertest + WebSocket integration & 50-client load test
# (Spins up ephemeral embedded Postgres — never mutates live Docker DB)
Set-Location apps\backend
npx tsx scripts/verify-e2e.ts
```

---

## Security

See [docs/SECURITY.md](./docs/SECURITY.md) for full details.

### Dependency Remediation (`npm audit`)
Controlled upgrades completed without `--force`:
- `react-router-dom` `6.30.6` → **`7.18.8`** (resolved 1 high + 1 moderate prod advisory)
- `zod` `3.25.76` → **`4.6.7`** (resolved 1 high prod advisory)
- `vitest` `3.2.7` → **`4.1.12`** (resolved 2 critical + 1 moderate dev advisories)
- `jsdom` `26.1.0` → **`29.1.1`** (resolved 1 high dev advisory)

| Metric | Before | After |
| --- | --- | --- |
| Critical | `2` (dev) | **`0`** |
| High | `8` | **`4`** (CLI-only `prisma` → `@prisma/config` → `deepmerge-ts`/`effect`) |
| Moderate | `2` | **`0`** |
| Total | `12` | **`4`** |

Accepted remaining exception: `prisma` CLI transitive advisories (`@prisma/config`, `deepmerge-ts`, `effect`) are retained intentionally while keeping `prisma` and `@prisma/client` aligned on `6.19.3` (not executed in the runtime Express query path).

---

## Documentation Index

- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System design & diagrams
- [docs/API.md](./docs/API.md) — Endpoint summary (full spec in [API.md](./API.md))
- [docs/SECURITY.md](./docs/SECURITY.md) — Controls, admin provisioning & audit exceptions
- [docs/TESTING.md](./docs/TESTING.md) — Unit, isolated DB integration & 50-client load tests
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Production hosting, migrations, monitoring & tiers
- [DATABASE.md](./DATABASE.md) — 15-model PostgreSQL schema & transactions
- [WALKTHROUGH.md](./WALKTHROUGH.md) — 20-minute technical walkthrough guide

---

## License

No open-source license has been declared yet for this repository. All rights reserved by the author unless a license file is added.

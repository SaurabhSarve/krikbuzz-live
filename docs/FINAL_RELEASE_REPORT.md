# Krikbuzz Live — Final Production Audit & Release Report

**Date:** 2026-12-27  
**Repository:** `https://github.com/SaurabhSarve/krikbuzz-live` (**PRIVATE** — verified via `gh repo view`, unchanged)  
**Baseline Commit:** `24c25f7` (`main`)  
**Release Classification:** **CONDITIONAL GO** (Local Demo & Technical Submission: **GO** · Public Cloud Deployment: **BLOCKED — external hosting authentication & production secrets required**)

---

## 1. Executive Summary

Krikbuzz Live passed its full local production-readiness audit, security hardening pass, automated unit and integration test suites, isolated PostgreSQL E2E run, live 50-client WebSocket load test, and responsive browser QA across all five target viewports (`360×800`, `390×844`, `768×1024`, `1366×768`, `1920×1080`).

During this audit, process-local rate limiters were upgraded to **shared Redis-backed Lua limiters** with safe bounded in-memory fallbacks, WebSocket upgrade origin/`matchId` validation was added, production `/api/health/details` topology redaction was implemented, `render.yaml` was switched from `prisma db push` to `prisma migrate deploy`, and an ambiguous `"Live"` connection pill on scheduled matches was changed to `"Connected"`.

Public deployment was **not** executed because no hosting provider CLIs or tokens (`vercel`, `render`, `railway`, `flyctl`, `netlify`, `doctl`) are authenticated in this environment, and paid/production resource provisioning plus secret entry (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, rotated `GEMINI_API_KEY`, `CORS_ORIGINS`, `VITE_API_URL`, `VITE_WS_URL`) require explicit owner action.

---

## 2. Preservation & Baseline Check

| Check | Result |
| --- | --- |
| Git branch & baseline | `main` at `24c25f7`, up to date with `origin/main` |
| GitHub visibility | `PRIVATE` (`isPrivate: true`) — untouched |
| Pre-existing working tree deletions | `docs/showcase/index.html`, `docs/showcase/recording-report.md`, `docs/showcase/video-metadata.txt` were already deleted before audit began — **left untouched & uncommitted** pending owner preference |
| Docker `krikbuzz-postgres` (`5432`) | Healthy; `prisma migrate status` reports `1 migration found — Database schema is up to date!`; `legacy_20261226` preserved |
| Docker `krikbuzz-redis` (`6379`) | Healthy; connected for both EventBus Pub/Sub and shared rate limiting |
| Unrelated services (`documind-qdrant` `6333–6334`, Windows PG `5433`) | Untouched |
| Secret & localhost scan | 0 tracked `.env` files, 0 secret pattern matches, 0 `localhost` strings in `apps/frontend/src/`, `index.html`, or `public/` |

---

## 3. Hardening & Fixes Applied in This Audit

| File | Change | Reason |
| --- | --- | --- |
| `apps/backend/src/services/redisClient.ts` | Added shared `ioredis` client (`initializeRedisClient`, `getRedisClient`, `getRedisStatus`, `closeRedisClient`) | Enables shared cross-instance rate limiting and Redis health reporting without unhandled error crashes |
| `apps/backend/src/services/rateLimitStore.ts` | Added `HybridRateLimitStore` (`INCR`+`PEXPIRE` Lua) and `HybridSlidingWindowLimiter` (ZSET Lua, `5/10s`) with bounded in-memory fallback | Eliminates process-local rate-limit gap while never disabling abuse protection if Redis drops |
| `apps/backend/src/middleware/security.ts` | Wired `generalApiLimiter`, `authLimiter`, `aiLimiter` to `HybridRateLimitStore`; exported `isAllowedOrigin` | Multi-instance rate limiting + shared origin validation |
| `apps/backend/src/services/chatService.ts` | Switched `postChatMessage` to `checkChatRateLimitAsync` (`HybridSlidingWindowLimiter`) | Shared `5 msg / 10s` sliding-window limit across instances (legacy sync helper retained for unit tests) |
| `apps/backend/src/services/eventBus.ts` | Added Redis `pub`/`sub` `error` event handlers, retry strategy, and `closeEventBus()` | Prevents unhandled `'error'` crashes on transient Redis hiccups; clean shutdown |
| `apps/backend/src/services/wsHub.ts` | Added `Origin` allowlist check (`403`) and `matchId` regex check (`400`) on HTTP upgrade | Prevents Cross-Site WebSocket Hijacking (CSWSH) while still allowing non-browser clients without `Origin` |
| `apps/backend/src/routes/health.ts` | Added `redis` status; redacted `instanceId`, `rooms`, `model`, `matchId`, `intervalMs` in production unless caller is `admin` | Keeps `GET /api/health` exact (`{"status":"ok"}`) while preventing internal topology leakage in prod |
| `apps/backend/src/config/env.ts` | Enforced `JWT_SECRET.length >= 32` (and non-`dev-only-`) in `production` | Prevents weak production signing keys |
| `apps/backend/src/server.ts` | Initialized & closed shared Redis client and EventBus during startup/shutdown | Clean lifecycle management |
| `render.yaml` | Switched `startCommand` to `prisma migrate deploy`; added `HOST`, `REDIS_URL`, `DEMO_FAN_PASSWORD`, `LOG_LEVEL` | Production-safe schema migrations and explicit env contract |
| `apps/frontend/src/components/layout/ConnectionBadge.tsx` + `Scoreboard.tsx` | Added `connectedLabel` (`"Connected"` when match is not `LIVE`) and status-specific `aria-label` | Removes ambiguous `"Live"` badge on upcoming `/matches/che-vs-del` fixtures |
| `apps/backend/src/services/rateLimitStore.test.ts` | Added 5 unit tests covering Redis Lua, in-memory fallback, error recovery, and `5/10s` window expiry | Regression coverage for new shared limiter layer |

---

## 4. Security & Dependency Audit

### `npm audit` & `npm audit --omit=dev`
- **Result:** **4 high, 0 critical, 0 moderate, 0 low** (reduced from 12 in earlier milestone).
- **Affected chain:** `prisma@6.19.3` → `@prisma/config` →
  - `deepmerge-ts` `<8.0.0` (`GHSA-ggr8-5vv4-36mx`): stack exhaustion on recursive object graphs.
  - `effect` `<=3.22.0` (`GHSA-7589-6fvf-x4pw`): ReDoS in `Schema.TemplateLiteral`.
- **Note on `--omit=dev`:** `@prisma/client` declares an optional peer dependency on `prisma`, causing npm to include the CLI chain in production audit output. Neither advisory is invoked on untrusted HTTP/WebSocket inputs at runtime.
- **Decision:** Retained `prisma@6.19.3` (no `--force`, no breaking Prisma 7/8 migration). Plan Prisma 7+ upgrade separately.

### Live Security Probes (`http://localhost:4000` / `ws://localhost:4000`)
| Probe | Result |
| --- | --- |
| `WS` with rogue `Origin: https://evil.example.com` | `HTTP 403` (blocked) |
| `WS` with malformed `matchId=bad!id$here` | `HTTP 400` (blocked) |
| `WS` with no `Origin` header (non-browser test/client) | `OPEN` (allowed) |
| `POST /api/matches/demo/simulate` without auth | `401` |
| `POST /api/matches/demo/predictions` without auth | `401` |
| `POST /api/matches/demo/chat` without auth | `401` |
| `POST /api/matches/demo/ask` with empty question | `400` |
| Security headers on `GET /api/health` | `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `X-Powered-By: absent`, `HSTS: max-age=31536000; includeSubDomains`, `CORP: cross-origin` |
| Live Redis rate-limit key verification | `krikbuzz:rl:api:127.0.0.1` confirmed present in `krikbuzz-redis` |

### Action Required — Gemini API Key
- A `GEMINI_API_KEY` (`len=53`) is set in gitignored `apps/backend/.env` only. If that key was ever exposed outside this machine (e.g., previously pasted into `.env.example` or chat), **rotate it in Google AI Studio** before configuring production.

---

## 5. Automated Testing & Release Gate Results

| Check | Exact Command | Result |
| --- | --- | --- |
| TypeScript check (backend + frontend) | `npm run typecheck` | **PASS** (0 errors) |
| Backend compile | `npx tsc -p apps/backend/tsconfig.json` | **PASS** (0 errors) |
| Frontend production build | `npm run build:frontend` | **PASS** (`11.96s`; entry `370.40 kB` / `119.90 kB` gzip; `MatchCentrePage` `77.25 kB` / `19.84 kB` gzip; lazy `MatchCharts` `409.03 kB` / `111.63 kB` gzip) |
| Unit tests (backend + frontend) | `npm test` | **PASS** — Backend `19 passed, 7 skipped` (`integration.test.ts` runs via `verify-e2e.ts`); Frontend `2 passed` (`21 passed, 0 failed` total) |
| Isolated PostgreSQL E2E | `npx tsx scripts/verify-e2e.ts` (embedded PG port `5441`) | **PASS** — `7/7` integration tests (`886 ms`); `50/50` WS clients (`90 ms` connect), `25` unique balls (`1..25`), `5` reconnects, `0` duplicates/missing/ordering/errors, avg `12 ms`, p95 `21 ms`, max `25 ms` |
| Live Docker-backed 50-client WS load test | `npx tsx scripts/load-test.ts` (`ws://localhost:4000/ws`, `since=2560`) | **PASS** — `50/50` connected (`155 ms`), `35` unique balls (`2598..2632`), `5` reconnects, `0` duplicates/missing/ordering/errors, avg `31 ms`, p95 `37 ms`, max `37 ms` |
| Live health diagnostics | `GET /api/health` & `/api/health/details` | **PASS** — `{"status":"ok"}`, `database: "ok"`, `redis: "connected"`, `eventBusMode: "redis"`, `simulator.running: true`, `ai.provider: "gemini"` |

---

## 6. Responsive & Functional Browser QA

Audited `http://localhost:5174/` (read-only) across **`360×800`**, **`390×844`**, **`768×1024`**, **`1366×768`**, and **`1920×1080`**:
- **Console errors:** `0`
- **Failed HTTP requests (`>=400`):** `0`
- **Broken images:** `0` (`/icon.svg`, `/hero-stadium.jpg`, `/match-banner.jpg` all HTTP `200`)
- **Horizontal overflow:** `0` page-level overflow on all 5 viewports across `/`, `/matches`, `/matches/demo` (Overview, Commentary, Scorecard, Ask AI), `/matches/demo?tab=ask`, and `/matches/che-vs-del`
- **Defect found & fixed:** Scheduled fixture `/matches/che-vs-del` showed no fake `0/0` score, but its top-right WS pill displayed `"Live"` next to `"UPCOMING"` — updated to `"Connected"` (and updated landmark `aria-label`).

---

## 7. Deployment Status & Exact Remaining Blockers

**Hosting status:** **Not yet deployed publicly.** Local checks confirmed:
- `VERCEL_TOKEN`, `RENDER_API_KEY`, `RAILWAY_TOKEN`, `FLY_API_TOKEN`, `SUPABASE_ACCESS_TOKEN`: all unset.
- `vercel`, `render`, `railway`, `flyctl`, `netlify`, `doctl`: none installed locally.

### Provider Options & Cost Disclosure (Owner Approval Required)
1. **Frontend — Vercel Hobby (Free tier):** Static SPA hosting (`apps/frontend`, `vercel.json` included). Free for personal/non-commercial projects.
2. **Backend — Render Web Service (`render.yaml`):**
   - Free tier (`$0/mo`): spins down after inactivity (pauses simulator between requests; ~30–60s cold start).
   - Starter tier (~`$7/mo`): always-on persistent WebSocket & uninterrupted `demo` simulator.
3. **PostgreSQL — Render Managed PG or Neon:** Free tier available for evaluation (with limits/expiry); paid tiers start ~`$7/mo`+ with automated backups.
4. **Redis — Upstash Redis (Free tier):** Up to `10k` commands/day serverless or Render Key Value (~`$10/mo` for production persistent Redis). *Note:* Keep an eye on `demo` simulator + rate-limit command counts against Upstash free-tier quotas.

### Required Owner Steps to Deploy Publicly
1. Approve hosting providers & tier (free vs always-on paid).
2. Connect private GitHub repo `SaurabhSarve/krikbuzz-live` inside **Render** (select `render.yaml`) and **Vercel** (root directory `apps/frontend`, Vite preset).
3. Enter production secrets **in provider dashboards only** (never in chat/Git):
   - Backend: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` (32+ random chars), rotated `GEMINI_API_KEY`, `CORS_ORIGINS=https://<your-vercel-app>`, `DEMO_FAN_PASSWORD`, optional `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
   - Frontend: `VITE_API_URL=https://<your-render-api>`, `VITE_WS_URL=wss://<your-render-api>/ws`.
4. After first backend boot runs `prisma migrate deploy`, run `npm run db:seed` once to seed initial teams/players/`demo` match.
5. Run live HTTPS/WSS smoke tests (`GET /api/health`, login/signup, WS replay via `wss://`, Ask AI, `load-test.ts`) and update `README.md` with the verified public URLs.

---

## 8. Residual Risks & Recommendations

1. **Prisma CLI transitive advisories (4 high):** Plan scheduled Prisma 7+ upgrade when convenient.
2. **Stateless JWT logout:** Add a Redis revocation denylist or short-lived access/refresh tokens if instant server-side logout is needed.
3. **Gemini API key rotation:** Rotate the local key in Google AI Studio prior to production rollout if it was ever exposed externally.
4. **Deleted `docs/showcase/*` working-tree files:** Confirm whether `index.html`, `recording-report.md`, and `video-metadata.txt` should be restored from `HEAD` (`git restore docs/showcase/`) or removed in a separate cleanup commit.
5. **Render free-tier spin-down:** Choose an always-on instance (`$7/mo` Starter or equivalent) if the `demo` simulator must run continuously without cold starts during live evaluation.

# Krikbuzz Live — Deployment Readiness Guide

> This project is prepared for deployment via `render.yaml` and `apps/frontend/vercel.json`, but is **not yet deployed publicly** (requires external Render/Vercel/PostgreSQL credentials).

## Recommended Hosting Stack

| Component | Recommended Service | Requirement |
| --- | --- | --- |
| Frontend (Static PWA) | Vercel (`apps/frontend`, Vite preset) | SPA rewrite rules (included in `apps/frontend/vercel.json`) |
| Backend API + WebSocket | Render Web Service (`render.yaml`, `prisma migrate deploy`) or Railway/Fly.io | Must support **persistent WebSocket connections** & long-running simulator process |
| PostgreSQL | Render Managed PostgreSQL / Neon / Supabase | PostgreSQL 16+ with automated backups |
| Redis Pub/Sub & Rate Limits | Upstash Redis / Render Key Value | Shared Pub/Sub WS fan-out + cross-instance rate limiting (`HybridRateLimitStore` / Lua ZSET) |
| AI | Google Gemini API (`gemini-3.5-flash-lite`) | Server-side `GEMINI_API_KEY` only; deterministic fallbacks active if unset |

## Required Production Environment Variables

### Backend
- `NODE_ENV=production`
- `PORT=10000` (or platform-assigned)
- `DATABASE_URL=postgresql://...` (URL-encode special chars in password)
- `REDIS_URL=rediss://...` (optional for single instance; required for multi-instance WS fan-out)
- `JWT_SECRET=<cryptographically-random-64+-char-secret>` (backend refuses startup with dev secret in production)
- `CORS_ORIGINS=https://your-frontend.vercel.app` (exact allowlist — never `*`)
- `SIMULATOR_ENABLED=true`
- `GEMINI_API_KEY=<server-side-key>`
- `GEMINI_MODEL=gemini-3.5-flash-lite`
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (optional bootstrap; better to run `admin:bootstrap` CLI once)

### Frontend (`apps/frontend`)
- `VITE_API_URL=https://your-backend.onrender.com`
- `VITE_WS_URL=wss://your-backend.onrender.com/ws`

## Migration & Seed Procedure

1. Apply versioned migrations:
   ```bash
   npx prisma migrate deploy --schema=apps/backend/prisma/schema.prisma
   ```
2. Run idempotent seed once:
   ```bash
   npm run db:seed
   ```
3. Verify health & WebSocket:
   - `GET https://<backend>/api/health` → `{"status":"ok"}`
   - `GET https://<backend>/api/health/details` → confirm `database: "ok"`, `simulator.running: true`, `eventBusMode`
   - Re-run `scripts/load-test.ts` against `wss://<backend>/ws`

## Operational Readiness Checklist
- **HTTPS / WSS enforced** via hosting platform TLS termination.
- **JWT rotation**: Updating `JWT_SECRET` invalidates prior tokens; schedule planned rotations.
- **Backups**: Enable daily automated PostgreSQL snapshots / point-in-time recovery.
- **Monitoring & Logging**: Backend emits structured JSON logs (`stdout`/`stderr`) without stack leaks; attach platform alerts on `/api/health` `5xx`.
- **Gemini usage control**: `aiLimiter` caps `POST /api/matches/:id/ask` at `20 req/min` per IP; monitor Google AI Studio quota alerts.

## Readiness Tiers

| Tier | Status | Notes |
| --- | --- | --- |
| Local Demo | **Ready (GO)** | Docker PG 16 + Redis 7 (Pub/Sub + rate limits) + live Gemini + simulator verified |
| Evaluation / Submission | **Ready (GO)** | Docs, screenshots, isolated PG E2E, 50-client WS load test, security & UX fixes verified |
| Public Production | **CONDITIONAL (Blocked on Auth/Secrets)** | `render.yaml` & `vercel.json` ready; requires external Render/Vercel/PG/Redis account login, cost approval, and secret provisioning |

# Krikbuzz Live — Security Posture & Audit

## Implemented Security Controls

| Control | Implementation |
| --- | --- |
| Password hashing | `bcryptjs` (cost `10` dev/prod, `4` in test env, `12` for admin bootstrap) |
| Authentication | Signed JWT Bearer tokens (`JWT_SECRET` validated via Zod; prod rejects dev placeholder) |
| Authorization (RBAC) | Server-side `requireAuth` + `requireRole("admin")` on `POST /api/matches/:id/simulate` (`401`/`403`) |
| Signup privilege restriction | `signupUser` hardcodes `role: "fan"`, ignoring any client-supplied role |
| Rate limiting | Redis-backed shared rate limiters (with safe bounded in-memory fallback when Redis is unavailable): Global API (`300/min`), Auth (`30/min`), Ask AI (`20/min` via `aiLimiter`), Fan Chat (`5/10s` sliding window via Lua ZSET → `429`) |
| Input validation | Zod schemas on env, auth, predictions, chat, ask, and admin simulation; `256kb` JSON body limit |
| Chat moderation | Pre-persistence deterministic + Gemini structured moderation returning HTTP `422` before DB write or WS broadcast |
| Security headers & CORS | Helmet enabled; `x-powered-by` disabled; strict origin allowlist (wildcard `*` rejected with credentials); clean CORS denial without `500` |
| WebSocket security | Upgrade origin allowlist matching CORS policy (allows missing `Origin` for non-browser clients/tests; rejects disallowed browser origins with `403`); `matchId` validated against `/^[a-zA-Z0-9_-]{1,64}$/` (`400`) |
| Health diagnostics | `GET /api/health` returns `{"status":"ok"}`; `GET /api/health/details` redacts internal topology (`instanceId`, `rooms`, `model`) in production unless caller provides an `admin` Bearer JWT |
| JWT production guard | Production startup fails if `JWT_SECRET` starts with `dev-only-` or is shorter than `32` characters |
| SQL safety | Prisma ORM parameterized queries throughout |
| Secret hygiene | `.gitignore` blocks `.env`, `.env.*` (except `!.env.example`), `.pgdata*`, keys, dumps; `GEMINI_API_KEY` stays strictly server-side |

## Admin Provisioning

Public signup **never** grants `admin`. Provision an admin explicitly via CLI:
```powershell
$env:ADMIN_EMAIL="admin@yourdomain.com"
$env:ADMIN_PASSWORD="StrongPassword123!"
npm run admin:bootstrap --workspace=apps/backend
```

## Known Security Limitations & Dependency Audit Notes

- **Redis-backed rate limiting with safe fallback**: `HybridRateLimitStore` (`express-rate-limit`) and `HybridSlidingWindowLimiter` (fan chat) share state across multiple backend instances via atomic Redis Lua scripts (`INCR`+`PEXPIRE` / ZSET sliding window). If Redis is unconfigured or temporarily drops, they transparently fall back to bounded process-local memory rather than disabling abuse protection.
- **Stateless JWT logout**: Clearing client tokens logs users out; server-side token revocation requires a Redis denylist or short-lived access + refresh tokens.
- **Dependency audit status (re-verified Dec 27, 2026)**: `npm audit` and `npm audit --omit=dev` both report **4 high, 0 critical, 0 moderate, 0 low** — solely in the Prisma 6 CLI config transitive chain (`prisma@6.19.3` → `@prisma/config` → `deepmerge-ts` `GHSA-ggr8-5vv4-36mx`, `effect` `GHSA-7589-6fvf-x4pw`). Neither advisory is reachable from untrusted HTTP/WebSocket inputs at runtime. Both packages are intentionally kept pinned on Prisma `6.19.3` until a planned Prisma 7+ migration.
- **Key hygiene**: If a real `GEMINI_API_KEY` was ever pasted into an example file or shared outside your machine, rotate it immediately in Google AI Studio.

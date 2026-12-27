# Krikbuzz Live — Security Posture & Audit

## Implemented Security Controls

| Control | Implementation |
| --- | --- |
| Password hashing | `bcryptjs` (cost `10` dev/prod, `4` in test env, `12` for admin bootstrap) |
| Authentication | Signed JWT Bearer tokens (`JWT_SECRET` validated via Zod; prod rejects dev placeholder) |
| Authorization (RBAC) | Server-side `requireAuth` + `requireRole("admin")` on `POST /api/matches/:id/simulate` (`401`/`403`) |
| Signup privilege restriction | `signupUser` hardcodes `role: "fan"`, ignoring any client-supplied role |
| Rate limiting | Global API (`300/min`), Auth (`30/min`), Ask AI (`20/min` via `aiLimiter`), Fan Chat (`5/10s` sliding window → `429`) |
| Input validation | Zod schemas on env, auth, predictions, chat, ask, and admin simulation; `256kb` JSON body limit |
| Chat moderation | Pre-persistence deterministic + Gemini structured moderation returning HTTP `422` before DB write or WS broadcast |
| Security headers & CORS | Helmet enabled; `x-powered-by` disabled; strict origin allowlist (wildcard `*` rejected with credentials); clean CORS denial without `500` |
| Error sanitization | Centralized `errorHandler` hides internal stack traces from HTTP clients |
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

- **In-memory rate limiters** (`aiLimiter`, `authLimiter`, chat sliding window): Reset on server restart and are per-process. For multi-instance production deployments, migrate counters to Redis.
- **Stateless JWT logout**: Clearing client tokens logs users out; server-side token revocation requires a Redis denylist or short-lived access + refresh tokens.
- **Dependency audit status**: See the final audit report in [README.md](../README.md#security) for exact remaining `npm audit` findings after upgrading `react-router-dom` (`7.x`), `zod` (`4.x`), `vitest`, and `jsdom`. `prisma` CLI transitive advisories (`@prisma/config` → `deepmerge-ts`/`effect`) are retained intentionally while keeping `@prisma/client` and `prisma` pinned together on `6.x` until a planned Prisma major migration.
- **Key hygiene**: If a real `GEMINI_API_KEY` was ever pasted into an example file or shared outside your machine, rotate it immediately in Google AI Studio.

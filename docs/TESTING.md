# Krikbuzz Live — Testing Guide

## Test Suites

| Suite | File(s) | Purpose |
| --- | --- | --- |
| Cricket Scoring Engine | `apps/backend/src/engine/cricketEngine.test.ts` | Dots, 1–6, wides, no-balls, byes, leg-byes, wickets, strike/bowler rotation, FOW, chases, prediction buckets |
| Race-Free WebSocket Hub | `apps/backend/src/services/wsHub.test.ts` | Simulates delayed DB replay overlapping live events; verifies zero gaps, zero duplicates, monotonic order |
| AI Grounding & Moderation | `apps/backend/src/services/ai/ai.test.ts` | Deterministic commentary, profanity/threat/leetspeak/spam blocking, intent classification, out-of-scope refusal, numerical fact validation |
| Predictions & Chat Rate Limit | `apps/backend/src/services/predictionService.test.ts` | Deterministic leaderboard tie-breakers, 5/10s sliding-window rate limiter |
| Full E2E DB + API + WS | `apps/backend/src/integration.test.ts` | Health contract, auth/RBAC, prediction lock & scoring, replay + live WS, chat `422`/`429`, grounded Ask AI |
| Frontend UI | `apps/frontend/src/App.test.tsx` | `BallIndicator` outcomes and `ConnectionBadge` states |
| 50-Client WS Load Test | `apps/backend/scripts/load-test.ts` | 50 simultaneous clients + 5 mid-stream disconnect/reconnect replay clients; measures latency, gaps, dupes, order |

## Running Tests

### 1. Typecheck, Build & Unit Tests
```powershell
npm run typecheck
npm run build:frontend
npm test
```

### 2. Isolated PostgreSQL Integration Suite (Does NOT touch live Docker DB)
`apps/backend/scripts/verify-e2e.ts` spins up a disposable embedded PostgreSQL instance on port `5441`, pushes the schema, seeds `demo`, runs all 7 `integration.test.ts` tests, launches a test server on port `4201`, and runs the 50-client load test:
```powershell
Set-Location apps\backend
npx tsx scripts/verify-e2e.ts
```

Note: Running `npm test` without `RUN_INTEGRATION_TESTS=true` intentionally skips `integration.test.ts` (7 tests) so it never mutates your active live `demo` match database.

### 3. Live 50-Client WebSocket Load Test
```powershell
Set-Location apps\backend
$env:WS_URL="ws://localhost:4000/ws"
$env:MATCH_ID="demo"
$env:CLIENT_COUNT="50"
$env:DURATION_MS="12000"
npx tsx scripts/load-test.ts
```

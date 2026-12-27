# Krikbuzz Live — 20-Minute Technical Walkthrough Guide

Use this structured timeline during the technical evaluation walkthrough.

---

## 0:00 – 2:00 · Product Overview & Live Demo
- Open `/` and `/matches/demo`.
- Highlight the broadcast midnight navy + emerald UI, animated score counter, recent ball ribbon, live sequence indicator (`Seq #...`), and mobile bottom navigation.
- Show the `LIVE FEED` badge turning `RECONNECTING` → `LIVE FEED` when toggling network or restarting backend, catching up cleanly with zero lost balls.

## 2:00 – 5:00 · Architecture & Data Model
- Show `ARCHITECTURE.md` and `apps/backend/prisma/schema.prisma`.
- Emphasize PostgreSQL as the **durable source of truth** (15 normalized models).
- Explain monotonic integer `seq` with `@@unique([matchId, seq])` and why `Ball` is committed *before* publishing over WebSocket.

## 5:00 – 7:30 · Pure Cricket Scoring Engine
- Walk through `apps/backend/src/engine/cricketEngine.ts`.
- Show how wides/no-balls increment `runsExtra` without incrementing `legalBalls`, how byes/leg-byes count as legal balls excluded from `bowlerRunsConceded`, how `RUN_OUT` is excluded from bowler wickets, and how strike/bowler rotation works on odd runs and over ends.
- Run `cricketEngine.test.ts` mentally (all delivery types and edge cases covered).

## 7:30 – 9:30 · Always-Live Demo Simulator
- Walk through `apps/backend/src/services/simulatorService.ts`.
- Show `acquireLease()` using atomic conditional `updateMany` against `simLeaseOwner`/`simLeaseExpiresAt` in PostgreSQL so horizontal replicas never emit duplicate balls.
- Explain automatic cycle restart preserving strictly increasing `seq` across cycles.

## 9:30 – 12:30 · Race-Free WebSocket Replay (Top Weighted Criterion)
- Walk through `apps/backend/src/services/wsHub.ts`.
- Highlight the 5-step handoff:
  1. Register in `BUFFERING` mode *before* any `await`.
  2. Query persisted balls with `seq > since` from PostgreSQL.
  3. Stream replay events sequentially advancing `lastSentSeq`.
  4. Synchronously sort & drain `buffer` (dropping `seq <= lastSentSeq`).
  5. Flip `mode = LIVE` atomically with zero gap.
- Mention `wsHub.test.ts` (deliberately injects overlapping + new live balls while the replay DB query is paused!) and `scripts/load-test.ts` (50 simultaneous clients + mid-stream reconnect replay).

## 12:30 – 14:30 · Predictions & Deterministic Leaderboard
- Show `apps/backend/src/services/predictionService.ts`.
- Highlight over-locking (first ball *including wide/no-ball* locks that over), composite unique constraint preventing double submissions, transactional scoring (`10 / 3 / 0`), and explicit tie-breaker order (`totalPoints DESC, exactPredictions DESC, accuracy DESC, lastPointsAt ASC, userId ASC`).

## 14:30 – 16:00 · Fan Chat, Rate Limit & Moderation
- Show `apps/backend/src/services/chatService.ts` and `apps/backend/src/services/ai/moderation.ts`.
- Explain sliding-window rate limiting (`5` messages / `10s` per user → HTTP `429`), fast deterministic pre-filter + Gemini structured JSON moderation returning HTTP `422` *before* DB write or WS broadcast.

## 16:00 – 18:00 · Grounded AI Pipeline
- Walk through `apps/backend/src/services/ai/askMatch.ts` and `commentary.ts`.
- Emphasize why numbers never come from Gemini: `classifyQuestion` → SQL scorecard → verified facts JSON → Gemini phrasing → `validateAnswerAgainstFacts` checks every integer/decimal.
- Emphasize async commentary (`setImmediate`) never blocking the live scoreboard.

## 18:00 – 20:00 · Security, Deployment & 100K Scaling Trade-Offs
- Auth: `bcrypt`, JWT Bearer tokens, public signup hardcoded to `fan`, admin provisioned via `bootstrap-admin.ts`, Helmet, CORS, sanitized errors (no stack leaks).
- Scaling to 100k concurrent users: stateless WS pods + Redis Pub/Sub (`eventBus.ts`) + Redis replay cache + PgBouncer/read replicas + partitioned `Ball` table + distributed Redis rate limiter.
- Clearly distinguish measured 50-client results from proposed 100k architecture.

# Krikbuzz Live — Database Documentation

Engine: **PostgreSQL 16** via **Prisma ORM 6** (`apps/backend/prisma/schema.prisma`)

## Models Overview (15 Normalized Models)

| Model | Purpose | Key Unique Constraints / Indexes |
| --- | --- | --- |
| `User` | Authenticated fans and admins | `@unique(email)`, `@@index(role)`, `@@index(createdAt)` |
| `Team` | Cricket franchises | `@unique(name)`, `@unique(shortName)` |
| `Player` | Squad players with role & batting order | `@@unique([teamId, name])`, `@@index([teamId, battingOrder])` |
| `Match` | Match metadata, status, monotonic `lastSeq`, simulator lease fields (`simLeaseOwner`, `simLeaseExpiresAt`) | `@id` (supports exact `"demo"`), `@unique(slug)`, `@@index(status)`, `@@index(isDemo)` |
| `Innings` | Authoritative innings score, extras breakdown, crease pointers, partnership, fall of wickets JSON | `@@unique([matchId, inningsNumber])`, `@@index([matchId, status])` |
| `Ball` | Immutable ball-by-ball event log with strictly monotonic `seq` | `@@unique([matchId, seq])`, `@unique(eventId)`, `@@index([matchId, inningsNumber, overNumber])` |
| `Commentary` | One-line AI or deterministic fallback commentary per ball | `@unique(ballId)` |
| `Prediction` | Fan prediction per match/innings/over (`0-5`, `6-10`, `11+`) | `@@unique([userId, matchId, inningsNumber, overNumber])`, `@@index([matchId, inningsNumber, overNumber, status])` |
| `PredictionResult` | Audited scoring output (`10`, `3`, `0` pts) | `@unique(predictionId)`, `@@index([matchId, userId])` |
| `LeaderboardEntry` | Aggregated match score, accuracy, recent outcomes, `lastPointsAt` for deterministic tie-breaks | `@@unique([matchId, userId])`, `@@index([matchId, totalPoints DESC, exactPredictions DESC, accuracy DESC])` |
| `ChatRoom` | Match-specific fan chat room | `@unique(matchId)` |
| `ChatMessage` | Approved moderated messages with moderation provider metadata | `@@index([roomId, createdAt DESC])`, `@@index([userId, createdAt DESC])` |
| `AIConversation` | Ask-the-Match conversation sessions | `@@index([matchId, createdAt DESC])`, `@@index(userId)` |
| `AIMessage` | Individual prompts, responses, intents, and verified DB facts JSON | `@@index([conversationId, createdAt])` |
| `UserStatistics` | Cross-match lifetime totals (points, streaks, chats, AI queries) | `@unique(userId)` |

## Transaction Guarantees

1. **Ball Recording (`recordDelivery`)** — Atomically increments `Match.lastSeq`, inserts `Ball` with unique `(matchId, seq)`, updates `Innings` totals/strike/bowler/FOW, handles innings transition or match completion, and commits *before* publishing to WebSocket.
2. **Prediction Submission (`submitPrediction`)** — Checks over-lock status inside a transaction (checking both `legalBalls` and existence of any wide/no-ball in the target over) and relies on the unique composite constraint to eliminate concurrent double submissions.
3. **Over Scoring (`scoreCompletedOverPredictions`)** — Aggregates `runsTotal` across all balls of the completed over, scores every pending prediction, upserts `PredictionResult`, recalculates `LeaderboardEntry` accuracy and `lastPointsAt`, and updates `UserStatistics` atomically.
4. **Signup (`signupUser`)** — Creates `User` (hardcoded `role: "fan"`) and `UserStatistics` atomically.
5. **Distributed Simulator Lock (`acquireLease`)** — Atomic conditional `updateMany` guarantees at most one simulator instance advances `demo` at any moment.

## Migration Strategy

- Development/initial setup: `npx prisma db push --schema=apps/backend/prisma/schema.prisma`
- Production versioned migrations: `npx prisma migrate dev --name <change>` → committed SQL under `prisma/migrations/` → applied on deploy via `prisma migrate deploy`.
- Seed script (`prisma/seed.ts`) is completely idempotent (`upsert` + existence checks for `demo`).

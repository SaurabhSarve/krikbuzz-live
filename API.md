# Krikbuzz Live — API Documentation

Base URL (local): `http://localhost:4000`
WebSocket URL (local): `ws://localhost:4000/ws?matchId=<id>&since=<seq>`

Authentication uses Bearer JWT tokens:
```
Authorization: Bearer <token>
```

---

## Health

### `GET /api/health`
- **Auth:** None
- **Response `200`:**
```json
{ "status": "ok" }
```

### `GET /api/health/details`
- **Auth:** None
- **Response `200` / `503`:** Extended diagnostics (DB status, `demoLastSeq`, WebSocket client counts, simulator state, AI provider mode).

---

## Authentication

### `POST /api/auth/signup`
- **Auth:** None (rate-limited)
- **Request:**
```json
{ "email": "user@example.com", "password": "password123", "name": "User" }
```
- **Response `201`:**
```json
{
  "token": "<jwt>",
  "user": { "id": "...", "email": "user@example.com", "name": "User", "role": "fan", "avatarUrl": null, "createdAt": "..." }
}
```
- **Errors:** `400` validation error, `409` duplicate email. Public signup **always** assigns `role: "fan"`.

### `POST /api/auth/login`
- **Auth:** None (rate-limited)
- **Request:**
```json
{ "email": "user@example.com", "password": "password123" }
```
- **Response `200`:** `{ "token": "<jwt>", "user": { ... } }`
- **Errors:** `401` invalid credentials.

### `GET /api/auth/me`
- **Auth:** Bearer token required
- **Response `200`:** `{ "user": {...}, "statistics": {...}, "recentPredictions": [...] }`

---

## Matches & Live Feed

### `GET /api/matches`
- **Auth:** None
- **Response `200`:** `{ "matches": [ ... ] }`

### `GET /api/matches/:id` (and `/api/matches/:id/scorecard`)
- **Auth:** None
- **Response `200`:** Full authoritative scorecard (teams, innings, batting/bowling cards, extras, partnership, fall of wickets, Manhattan/Worm chart arrays, recent balls).
- **Errors:** `404` match not found.

### `GET /api/matches/:id/balls?since=<seq>`
- **Auth:** None
- **Response `200`:** Returns every ball with `seq > since` ordered ascending by `seq`.
```json
{
  "balls": [
    {
      "id": "...",
      "seq": 1,
      "matchId": "demo",
      "innings": 1,
      "over": 0,
      "ballInOver": 1,
      "overLabel": "0.1",
      "runsBat": 4,
      "runsExtra": 0,
      "runsTotal": 4,
      "extraType": "NONE",
      "isBoundaryFour": true,
      "isBoundarySix": false,
      "isWicket": false,
      "outcomeCode": "4",
      "scoreAfterRuns": 4,
      "scoreAfterWickets": 0,
      "commentary": "...",
      "createdAt": "..."
    }
  ]
}
```

---

## WebSocket Endpoint

### `WS /ws?matchId=<id>&since=<seq>`
Streams every persisted ball with `seq > since` in strict monotonic order, then transitions seamlessly to live delivery.
Every ball frame includes:
```json
{ "type": "ball", "seq": 1, "matchId": "demo", "overLabel": "0.1", "outcomeCode": "4", ... }
```
Additional event types: `sync`, `commentary`, `chat`, `match_state`, `predictions_scored`, `pong`.

---

## Predictions & Leaderboard

### `POST /api/matches/:id/predictions`
- **Auth:** Bearer token required (`fan` or `admin`)
- **Request:**
```json
{ "innings": 1, "over": 0, "bucket": "0-5" }
```
- **Allowed buckets:** `"0-5"`, `"6-10"`, `"11+"`
- **Scoring (after over finishes):** Exact = `10` pts, Adjacent = `3` pts, Otherwise = `0` pts.
- **Errors:** `400` invalid bucket/over, `401` unauthenticated, `409` duplicate submission or over already locked.

### `GET /api/matches/:id/predictions/me`
- **Auth:** Bearer token required
- **Response `200`:** `{ "predictions": [ ... ] }`

### `GET /api/matches/:id/leaderboard`
- **Auth:** None
- **Response `200`:** Ranked list with deterministic tie-breaker (`totalPoints DESC, exactPredictions DESC, accuracy DESC, lastPointsAt ASC, userId ASC`).

---

## Fan Chat & Moderation

### `GET /api/matches/:id/chat?limit=60`
- **Auth:** None
- **Response `200`:** `{ "messages": [ ... ] }`

### `POST /api/matches/:id/chat`
- **Auth:** Bearer token required
- **Request:** `{ "text": "Great shot!" }`
- **Rate limit:** `5` messages per `10` seconds per user (`429`).
- **Moderation:** Blocks abusive content **before** saving or broadcasting with HTTP `422`.
- **Response `201`:** Persisted approved message payload.

---

## Ask the Match & AI Highlights

### `POST /api/matches/:id/ask`
- **Auth:** Optional Bearer token (authenticated queries saved to user's history)
- **Request:** `{ "question": "Who is the top scorer?" }`
- **Response `200`:**
```json
{
  "answer": "Rohan Verma (MUM) is the top scorer with 34 runs off 18 balls...",
  "intent": "TOP_SCORER",
  "provider": "deterministic"
}
```

### `GET /api/matches/:id/summary?innings=1`
- **Auth:** None
- **Response `200`:** 3 concise grounded highlights for the innings.

---

## Admin Simulation

### `POST /api/matches/:id/simulate`
- **Auth:** Bearer token required + **`admin` role strictly enforced on server**
- **Request:**
  - Empty `{}` or `{ "action": "step", "count": 1 }` — advances match by 1..36 deliveries.
  - `{ "action": "step", "delivery": { "runsBat": 4, "extraType": "NONE" } }` — deterministic test delivery.
  - `{ "action": "pause" | "resume" | "restart" }` — simulator control.
- **Errors:** `401` unauthenticated, `403` fan role forbidden, `404` match not found.

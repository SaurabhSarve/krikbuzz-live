# Krikbuzz Live — API Reference

See the complete contract specification in [../API.md](../API.md).

## Quick Endpoint Summary

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | None | Exact `{"status":"ok"}` |
| `GET` | `/api/health/details` | None | DB, WS rooms, Redis mode, simulator, AI model diagnostics |
| `POST` | `/api/auth/signup` | None (`30/min`) | Creates `fan` user; returns `{ token, user }` (`201`) |
| `POST` | `/api/auth/login` | None (`30/min`) | Returns `{ token, user }` (`200`) |
| `GET` | `/api/auth/me` | Bearer JWT | Profile, statistics, recent predictions |
| `GET` | `/api/matches` | None | Match list with toss info & innings summaries |
| `GET` | `/api/matches/:id` | None | Full authoritative scorecard, squads, toss, recent balls |
| `GET` | `/api/matches/:id/balls?since=<seq>` | None | Returns `{ balls: [...] }` where `seq > since` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | None | Race-free replay + live ball stream (`{ type: "ball", seq }`) |
| `POST` | `/api/matches/:id/predictions` | Bearer JWT | `{ innings, over, bucket: "0-5" \| "6-10" \| "11+" }` |
| `GET` | `/api/matches/:id/predictions/me` | Bearer JWT | User's predictions & scored results |
| `GET` | `/api/matches/:id/leaderboard` | None | Deterministic tie-breaker ranking |
| `GET` | `/api/matches/:id/chat` | None | Approved chat history |
| `POST` | `/api/matches/:id/chat` | Bearer JWT | `5/10s` limit (`429`), moderated (`422`) |
| `POST` | `/api/matches/:id/ask` | Optional JWT (`20/min`) | Grounded `{ answer }` over PostgreSQL facts |
| `GET` | `/api/matches/:id/summary` | None | 3 grounded innings highlights |
| `POST` | `/api/matches/:id/simulate` | Bearer JWT (`admin`) | `401` unauth, `403` fan; steps/pauses/resumes/restarts |

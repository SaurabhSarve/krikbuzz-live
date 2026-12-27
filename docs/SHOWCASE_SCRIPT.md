# Krikbuzz Live — 2:30 Cinematic Product Showcase Script & Recording Guide

**Voice:** Professional male, neutral Indian English  
**Tone:** Confident, engaging, modern technology product presentation  
**Target Duration:** ~2 minutes 30 seconds  
**Resolution:** `1920 × 1080`, 60 fps (or 30 fps)  
**Interactive Auto-Play Player:** Open [showcase/index.html](./showcase/index.html) in Chrome/Edge and press **Play + Fullscreen** to preview or record directly.

---

## Pre-Recording Checklist
1. Confirm Docker `krikbuzz-postgres` and `krikbuzz-redis` are `(healthy)`.
2. Confirm backend is running on `http://localhost:4000` (`GET /api/health` → `{"status":"ok"}`).
3. Confirm frontend is running on `http://localhost:5174/`.
4. Set browser zoom to `100%`, hide bookmarks bar (`Ctrl+Shift+B`), close unrelated tabs.
5. Sign in once with the demo fan account (`fan@krikbuzz.live`) before recording Scene 5 if you want to show live prediction submission and fan chat.

---

## Scene-by-Scene Voiceover & Shot List

### Scene 1 — Opening (`0:00–0:15`, 15s)
- **Screen cue:** Start on `http://localhost:5174/` (stadium hero visible, slowly zoom/push toward `CRICKET NEVER STOPS.`).
- **Music:** Soft cinematic synth swell enters at `0:00`.
- **Voiceover:**
  > Welcome to Krikbuzz Live.
  > Experience cricket beyond the scoreboard.
  > A modern cricket platform bringing real-time match updates, intelligent AI insights and fan engagement together in one seamless experience.

### Scene 2 — Homepage (`0:15–0:40`, 25s)
- **Screen cue:** Smooth scroll from hero → **Featured Broadcast** → **Match Centre** filter chips (`Live` / `Upcoming` / `Completed`) → quick search (`Mumbai`) → clear.
- **Voiceover:**
  > Discover a beautifully designed cricket experience.
  > Explore live broadcasts, upcoming fixtures and completed matches through an intuitive interface.
  > Find the matches that matter, follow your favourite teams and access important match information instantly.

### Scene 3 — Live Match Centre (`0:40–1:15`, 35s)
- **Screen cue:** Open `http://localhost:5174/matches/demo`. Let at least 2–3 real WebSocket ball updates arrive showing the animated score flash, `CRR / RRR / Target` tiles, `THIS SPELL` ribbon, and vertical **Commentary** timeline (`SIX!`, `FOUR`, `WICKET`). Brief cut to **Scorecard** & **Squads**.
- **Voiceover:**
  > At the heart of Krikbuzz Live is its real-time match centre.
  > Follow live scores, run rates, targets and match statistics.
  > Every important moment comes alive through ball-by-ball commentary, including boundaries, sixes and wickets.
  > Powered by WebSockets and Redis, the platform delivers live match events with reliable replay and reconnection support.

### Scene 4 — AI Match Assistant (`1:15–1:40`, 25s)
- **Screen cue:** Click **Ask AI** (or click a Homepage Spotlight prompt chip like *"Who is the top scorer?"*). Show the typing dots, grounded answer, and `VERIFIED SCORECARD DATA` / `Copy` controls.
- **Voiceover:**
  > Cricket is more than numbers.
  > With the AI-powered match assistant, users can ask questions about the game in natural language.
  > Understand match situations, explore recent overs and get intelligent insights powered by Google Gemini.

### Scene 5 — Fan Engagement (`1:40–2:05`, 25s)
- **Screen cue:** Quick smooth tour across **Predict** (`/predictions`), **Ranks** (`/leaderboard`), and **Fan Zone** (`/fan-zone`).
- **Voiceover:**
  > The excitement doesn't stop with live scores.
  > Make match predictions, compete through leaderboards and connect with fellow cricket fans in the community.
  > Krikbuzz Live brings the cricket experience closer to its fans.

### Scene 6 — Technology & Closing (`2:05–2:30`, 25s)
- **Screen cue:** Show tech stack overlay card / repo `README.md`, then fade back into the cinematic stadium hero logo + tagline.
- **Music:** Fade out cleanly over the final 4 seconds.
- **Voiceover:**
  > Built with React, TypeScript, Node.js, Express, PostgreSQL, Prisma, Redis and WebSockets, with Google Gemini AI integration.
  > Krikbuzz Live combines modern engineering with the excitement of live cricket.
  > Krikbuzz Live.
  > Cricket never stops.

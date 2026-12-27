# Krikbuzz Live — Demo Video Production Report

- **Output Video:** `docs/showcase/krikbuzz-live-demo.mp4` (`23.11 MB`)
- **Separate Voiceover Track:** `docs/showcase/krikbuzz-live-voiceover.mp3` (`3.75 MB`)
- **Metadata File:** `docs/showcase/video-metadata.txt`
- **Duration:** `00:02:40.08` (`160.08s`, natural unclipped pacing across all 6 scenes)
- **Resolution & FPS:** `1920 × 1080` (`16:9`), `30 fps`, H.264 (`High` profile, `yuv420p`, `+faststart`)
- **Audio:** AAC-LC stereo, `44100 Hz`, `193 kb/s` (narration loudness-normalized to `-16 LUFS` + subtle ducked stereo ambient synth bed fading in/out)
- **Narration Voice:** Microsoft Neural `en-IN-PrabhatNeural` (neutral Indian English male) via `edge-tts`
- **Capture Method:** Headless Google Chrome via Playwright (`1920×1080`) recording the **real running application** (`http://localhost:5174/`, Docker PostgreSQL 16, Redis 7 Pub/Sub, live Gemini AI) + FFmpeg (`v9.0.2`) Ken Burns intro & closing plates

## Scene Completion Table

| Scene | Time Range | Duration | Content Recorded | Status |
| --- | --- | --- | --- | --- |
| 1. Opening | `0:00.0 – 0:19.6` | `19.62s` | Cinematic stadium zoom-in (`hero-stadium.jpg`), `KRIKBUZZ LIVE`, `CRICKET NEVER STOPS.` | Complete |
| 2. Homepage | `0:19.6 – 0:44.6` | `25.00s` | Real `/` hero, Featured Broadcast, Match Centre filters (`Live`, `Upcoming`, `All`), Ask AI Spotlight | Complete |
| 3. Live Match Centre | `0:44.6 – 1:19.6` | `35.00s` | Real `/matches/demo` live WS updates (`37/1`, wicket banner, `FOUR`), Commentary timeline, Scorecard, Squads | Complete |
| 4. Gemini AI | `1:19.6 – 1:44.6` | `25.00s` | Real `/ask` prompt click + typed follow-up showing verified DB answers | Complete |
| 5. Predictions & Fan Zone | `1:44.6 – 2:09.6` | `25.00s` | Real `/predictions`, `/leaderboard`, and `/fan-zone` tour | Complete |
| 6. Technology & Closing | `2:09.6 – 2:40.1` | `30.46s` | 6-pill tech stack card, `KRIKBUZZ LIVE`, `EXPERIENCE EVERY BALL. LIVE EVERY MOMENT.`, repo URL | Complete |

## QA Verification Results
- **MP4 exists & non-empty:** Verified (`24,228,369` bytes / `23.11 MB`, bitrate `1210 kb/s`).
- **Stream integrity:** H.264 `1920×1080` `30 fps` + AAC `44100 Hz` stereo verified via FFmpeg.
- **Visual frame inspection:** Extracted 7 frames spanning Scenes 1–6 and inspected directly. Initial pass caught oversized `libass` subtitles overlapping Scene 6 tagline; fixed (`FontSize=9`, `MarginV=10`) and shifted Scene 6 layout up, then re-rendered and re-verified clean single-line subtitles with zero clipping or overlap.
- **Security & privacy:** Zero API keys, passwords, JWT tokens, terminals, or DevTools appear in any frame.

## Limitations & Hosting Recommendation
- Because the user was not signed in during Scene 5 capture, `/predictions` and `/fan-zone` display their authentic sign-in prompt and empty leaderboard rather than fabricated entries.
- `krikbuzz-live-demo.mp4` (`23.11 MB`) and `krikbuzz-live-voiceover.mp3` (`3.75 MB`) are **excluded from Git** via `.gitignore` to keep the repository lightweight. Upload the MP4 to **YouTube (Unlisted)** or a **GitHub Release** asset and link it in `README.md`.

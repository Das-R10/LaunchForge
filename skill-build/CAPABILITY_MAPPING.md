# LaunchForge AI -> Agensi Capability Mapping

This document maps every verified capability found in the LaunchForge AI source code (`d:\launchy`) to portable agent instructions and Agensi-compatible tool categories, including explicit fallback behavior when a tool category is absent in the buyer's environment.

---

## 1. Capability-to-Tool Mapping

| LaunchForge Source Capability | Source Reference | Reproduction Mode in Agensi Skill | Agensi / Agent Tool Category | Fallback When Tool Is Unavailable |
|---|---|---|---|---|
| **GitHub Repo Metadata, Tree, README & Manifest Analysis** | [src/lib/ingest/github.ts](d:\launchy\src\lib\ingest\github.ts) | Native instruction workflow + Web/Search or Repo tool | **Web / Search** (or workspace file read if local repo) | Ask the user to paste the README, `package.json`/`pyproject.toml`, or directory structure; never guess unverified repository internals. |
| **Public Website Crawl & Brand Signal Extraction** | [src/lib/ingest/website.ts](d:\launchy\src\lib\ingest\website.ts) | Native instruction workflow + Web/Search | **Web / Search** | Use user-supplied product URL copy/paste or manual product brief; restrict claims strictly to supplied text. |
| **Public UI Screenshot Capture (Desktop 1440x900 / Mobile 390x844)** | [src/lib/ingest/screenshot.ts](d:\launchy\src\lib\ingest\screenshot.ts) | Delegated browser capture | **Browser** (where available) | Do NOT bypass login walls or fabricate UI. Ask user to upload screenshots OR output clean UI/architecture visual direction cards and screenshot capture instructions. |
| **Product Intelligence Extraction & Grounding** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts) | **100% Native** (LLM reasoning using extracted rubric + JSON schema) | None (Native LLM reasoning) | Deterministic structured template synthesis strictly from supplied facts. |
| **Auto Creative Direction & Visual Style Selection** | `selectRecommendedDirectionAndStyle` in [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts) | **100% Native** | None (Native LLM reasoning) | Applies documented deterministic decision tree (`16:9` default, `20s` default, 1 of 5 styles). |
| **Storyboard Generation & Single-Scene Regeneration** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts) | **100% Native** | None (Native LLM reasoning) | Deterministic 5-scene pacing template (`[3,4,6,4,3]` for 20s) with scene-by-scene regeneration rules. |
| **7-Dimension Creative Quality Evaluation** | `evaluateCreativeQuality` in [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts) | **100% Native** | None (Native LLM reasoning) | Exact rubric scoring (`local-creative-rubric-v2`) with 0–100 scores, issues, and auto-polish loop before delivery. |
| **Campaign Copy & Hashtag Generation** | `generateCampaignCopy` in [src/lib/ai\engine.ts](d:\launchy\src\lib\ai\engine.ts) | **100% Native** | None (Native LLM reasoning) | Uses extracted `CampaignCopyOutputSchema` constraints (`<=60 char` PH tagline, 3 hooks, IG/LinkedIn/YT copy). |
| **Visual Backdrops & Campaign Thumbnail** | `generateImageAsset` in [src/lib/providers/media-adapters.ts](d:\launchy\src\lib\providers\media-adapters.ts) | Connected Image tool | **Image** | Deliver scene-by-scene image generation prompts + brand hex/SVG composition specs; never claim an image file is a video clip. |
| **Motion Video Clips (B-roll / Dynamic Backgrounds)** | `generateMotionVideoAsset` in [src/lib/providers/media-adapters.ts](d:\launchy\src\lib\providers\media-adapters.ts) | Connected Video tool | **Video** | Deliver exact per-scene motion prompts, camera movement, spring physics, and duration specs (`durationSec`). |
| **Voiceover Narration Audio** | `generateVoiceoverAsset` in [src/lib/providers/media-adapters.ts](d:\launchy\src\lib\providers\media-adapters.ts) | Connected Voice tool | **Voice** | Deliver finalized time-aligned voiceover script (~2.3 words/sec) annotated with scene timestamps `[startSec - endSec]`, pace, and delivery tone. |
| **Background Music Underscore** | `generateMusicAsset` in [src/lib/providers/media-adapters.ts](d:\launchy\src\lib\providers\media-adapters.ts) | Connected Music tool | **Music** | Deliver tempo (`slow | medium | fast`), mood key (`cinematic-ambient | energetic-synth | upbeat-tech | minimal-pulse`), fade-in/out timings, and ducking level (`0.24–0.25` behind voice). |
| **Final MP4 Compositing, Transition Rendering & Audio Muxing** | [src/lib/worker/render-worker.ts](d:\launchy\src\lib\worker\render-worker.ts), [src/remotion/AdComposition.tsx](d:\launchy\src\remotion\AdComposition.tsx) | Connected Video Editing / Rendering tool (e.g., Remotion / FFmpeg / Cloud Render tool if present) | **Video Assembly / Rendering** (if available) | Deliver all generated assets (if any) plus an exact timestamped **Video Assembly & Render Spec** (layer timings, typography, hex colors, spring curve targets, transition cues, audio ducking & fade envelope). **Explicitly report that no rendered `.mp4` was compiled.** |

---

## 2. SaaS App Components Intentionally Excluded (Not Reproduced)

| Source Component | Reason Excluded |
|---|---|
| `src/lib/db/*`, `supabase/migrations/*`, PostgreSQL / PGlite | App-specific persistence infrastructure; portable agent sessions operate on files/artifacts rather than LaunchForge's SaaS database. |
| `src/lib/auth/*`, `src/app/api/*`, signed session cookies | SaaS authentication and multi-tenant API routing; Agensi handles host execution & user tools directly. |
| `src/worker/index.ts`, `render_jobs` heartbeat/crash recovery | LaunchForge background daemon infrastructure tied to its Next.js/Postgres backend. |
| Legacy `subscriptions` / `usage_transactions` DDL tables | Billing/credits/Stripe were removed from LaunchForge AI; excluded completely from the skill. |
| Hardcoded API env vars (`OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `RUNWAY_API_KEY`, `REPLICATE_API_TOKEN`) | The buyer's agent uses Agensi-connected tools and credentials cleanly without asking the buyer to configure LaunchForge's server `.env`. |

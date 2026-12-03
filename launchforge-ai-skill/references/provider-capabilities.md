# Agensi Tool Integration & Fallback Guide

Map LaunchForge capabilities strictly to whatever tools are actually present in the user's connected agent session. Never invent tool availability and never require the buyer to enter raw backend API keys to use Agensi-connected tools.

---

## Tool Category Matrix

| Capability | Preferred Agensi Tool Category | What to Request from Tool | Honest Fallback When Unavailable |
|---|---|---|---|
| **Repo & Website Discovery** | **Web / Search** (or workspace repo reader) | Fetch public repo README, package manifests, file tree, and public site pages (`/features`, `/pricing`, `/product`, `/docs`). | Ask user to paste README / manifest / product description or URL copy. |
| **Live Product UI Screenshots** | **Browser** | Open public product URL(s), capture desktop (`1440x900`) and mobile (`390x844`) views of landing/docs/public UI. Never bypass login/auth/CAPTCHA. | Ask user for screenshots OR design `DashboardShowcase` / `ProductReveal` using verified workflow cards instead of fabricated screenshots. |
| **Scene Backdrops & Thumbnail** | **Image** | Generate `16:9` (`1792x1024`), `9:16` (`1024x1792`), or `1:1` (`1024x1024`) studio visuals matching the selected Visual Style tokens + brand hex palette. | Provide copy-ready image prompts + visual style color/grid specifications. |
| **Scene Motion Clips / B-Roll** | **Video** | Generate short `durationSec` motion clips matching scene visual description, visual style, and camera direction. | Provide per-scene motion choreography specs (camera zoom %, spring feel, visual layers). Do NOT call static images a video. |
| **Spoken Voiceover** | **Voice** | Synthesize concatenated or per-scene narration at natural speed (~2.3 wps) matching brand tone. | Provide time-coded voiceover script (`[startSec–endSec]`) with pacing word counts and delivery notes. |
| **Background Underscore** | **Music** | Generate instrumental track matching `durationSec`, mood (`cinematic-ambient | energetic-synth | upbeat-tech | minimal-pulse`), and tempo (`slow | medium | fast`), no vocals. | Provide music specification (`mood`, `tempo`, `durationSec`, `0.8s` fade-in, `1.5s` fade-out, `0.24` ducking behind voice). |
| **Final MP4 Render & Muxing** | **Video Assembly / Rendering** | Composite scenes in order, overlay typography & screenshots per Visual Style tokens, apply transitions, mix voice (`1.0`) + ducked music (`0.24`), encode H.264/AAC MP4 (`1920x1080` default). | Deliver all produced assets (voice/music/images/screenshots if created) plus a complete timestamped **Video Assembly Guide** cleanly stating that no rendered `.mp4` was compiled. |

---

## Capability Disclosure Rule

At the end of every run, explicitly distinguish:
1. **Delivered Text & Structural Artifacts** (Product Intelligence, Creative Direction, Storyboard, Quality Report, Campaign Copy)
2. **Generated Media Files** (only list files actually produced by real tools in the session)
3. **Manual Steps / Assembly Needed** (if Browser, Image, Voice, Music, or Video Assembly tools were unavailable)

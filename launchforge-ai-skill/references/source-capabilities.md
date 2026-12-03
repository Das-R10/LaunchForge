# LaunchForge Source Capabilities & Architecture Summary

This reference captures the verified capabilities extracted from the LaunchForge AI source codebase so the agent stays strictly within proven workflows and never claims nonexistent functionality.

## Core Pipeline Capabilities Extracted
1. **Multi-Source Product Discovery**
   - Public GitHub repository inspection (metadata, README, package manifest, file tree, representative source files, implemented vs. roadmap hints).
   - Public website inspection (`title`, `og:title`, meta description, headings `h1-h3`, feature/benefit callouts, pricing text, brand hex colors, key internal subpages `/features`, `/pricing`, `/product`, `/about`, `/docs`, `/solutions`).
   - Manual product brief ingestion (product name, category, audience, problem solved, key features, USP, tone, CTA URL).
   - Real public website UI capture when a Browser tool is available (desktop `1440x900` + optional mobile `390x844`, strictly respecting login/auth boundaries).

2. **Evidence-Grounded Product Intelligence**
   - Produces a structured `ProductIntelligenceReport` identifying `mostCompellingFeature`, `primaryTargetCustomer`, buyer personas, USP, differentiators, verified core features with explicit evidence citations, roadmap-vs-implemented separation, brand colors/tone, and marketing angles.

3. **Autonomous Creative Direction**
   - Three proven creative archetypes: `cinematic-launch`, `problem-solution`, `fast-saas-showcase`.
   - Automatic selection heuristic picks **one recommended concept**, **one visual style** (from the 5 defined themes), default `16:9` aspect ratio (unless another format is requested), and default `20s` runtime (`15s`, `20s`, or `30s`).

4. **Timed Storyboard Studio Methodology**
   - Converts the chosen concept into 5–6 timed scenes (editable from 3–12 scenes) whose `durationSec` sum exactly to `targetDurationSec` (`min 2s` on generation, `min 1s` on manual edits).
   - Coordinates 7 scene layout templates (`TextAnimation`, `LogoReveal`, `ProductReveal`, `DashboardShowcase`, `FeatureHighlight`, `CTAEnding`, `CinematicBackground`), 6 animation tokens, and 5 transition types.
   - Supports single-scene regeneration while preserving timeline slot duration and neighboring cohesion.

5. **7-Dimension Creative Quality Evaluation & Polish**
   - Scores every storyboard (0–100) across `hookStrength`, `productClarity`, `visualVariety`, `pacing`, `brandConsistency`, `ctaEffectiveness`, and `evidenceGrounding`, producing `overallScore`, `verdict`, actionable `issues[]`, and `recommendations[]`.

6. **Media Production & Campaign Launch Kit**
   - Coordinates connected Image, Video, Voice, Music, and Video Assembly tools—or produces complete production prompts, narration timing sheets, and audio/compositing specifications when automated tools are unavailable.
   - Generates multi-channel launch copy (`alternativeHooks[3]`, Instagram Reel caption, LinkedIn launch post, YouTube title/description, `<=60` char Product Hunt tagline, 3–15 hashtags, short description).

## Capabilities Requiring Connected Tools or External Runtimes
- **Rendering an actual H.264/AAC `.mp4` video** requires a connected Video Assembly / Rendering tool. Without it, the agent delivers asset files/prompts + a complete frame-accurate assembly specification and explicitly states no MP4 was rendered.
- **Playwright headless browser screenshots** require a connected Browser tool and are strictly limited to unauthenticated public pages.
- **Voice, Music, Image, Video generation** depend on connected Agensi tools in the respective categories.

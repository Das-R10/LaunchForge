# LaunchForge AI — Agensi Skill Package

This skill reverse-engineers the core AI creative intelligence, storyboard engineering, visual design system, creative quality evaluation, and campaign copywriting methodology of **LaunchForge AI** into a standalone, portable Agensi-compatible skill (`launchforge-ai-skill`).

---

## 1. What Was Extracted From the LaunchForge Source

Every workflow rule, prompt contract, scoring threshold, and theme token in this skill was extracted directly from the inspected LaunchForge AI repository (`d:\launchy`):

- **Product Intelligence Methodology** ([references/product-intelligence.md](references/product-intelligence.md)): Multi-source GitHub repo (`README`, manifests, file paths) + SSRF-safe website extraction, untrusted-input isolation, implemented-vs-roadmap separation (`implemented` / `beta` vs `roadmap`), and `mostCompellingFeature` / `primaryTargetCustomer` extraction (`src/lib/ai/engine.ts`, `src/lib/ai/prompts/versions.ts`, `src/lib/ingest/*`).
- **Auto Creative Direction & Visual Style System** ([references/creative-director.md](references/creative-director.md), [references/visual-styles.md](references/visual-styles.md)): Deterministic auto-selection decision tree (`selectRecommendedDirectionAndStyle`), anti-cliché rules, 3 ad concepts (`cinematic-launch`, `problem-solution`, `fast-saas-showcase`), and all 5 theme specifications (`cinematic-dark`, `minimal-premium`, `modern-saas`, `high-energy-startup`, `corporate-enterprise`) from `src/remotion/styles.ts`.
- **Timed Storyboard Engine** ([references/storyboard-engine.md](references/storyboard-engine.md)): `15s`/`20s`/`30s` timing allocation weights, cumulative timestamps, `~2.3 words/sec` narration budgeting, consecutive template diversity rules (`TextAnimation`, `LogoReveal`, `ProductReveal`, `DashboardShowcase`, `FeatureHighlight`, `CTAEnding`, `CinematicBackground`), and single-scene regeneration (`regenerateSingleScene`).
- **7-Dimension Quality Evaluator** ([references/quality-evaluation.md](references/quality-evaluation.md)): Complete 0–100 rubric across `hookStrength`, `productClarity`, `visualVariety`, `pacing`, `brandConsistency`, `ctaEffectiveness`, and `evidenceGrounding`, including exact penalty/bonus math and `launch-ready` (`>=82`) / `needs-polish` (`>=65`) / `weak` (`<65`) thresholds.
- **Motion Choreography & Audio Envelope** ([references/video-production.md](references/video-production.md)): Transitions (`crossfade`, `whip-slide`, `zoom-cut`, `iris-reveal`, `hard-cut`), camera dolly zoom ranges, spring physics, and FFmpeg/Remotion audio mixing (`voiceVolume: 1.0`, ducked `musicVolume: 0.24`, `0.8s` fade-in, `1.5s` fade-out).
- **Multi-Channel Campaign Copy** ([references/campaign-copy.md](references/campaign-copy.md)): 3 hooks, Instagram caption, LinkedIn launch post, YouTube title/description, `<=60` char Product Hunt tagline, hashtags, short description, and `16:9` thumbnail spec.

---

## 2. What This Skill Can Actually Do

- Analyze any public GitHub URL, public website URL, or manual product brief with zero feature fabrication.
- Produce a validated `ProductIntelligenceReport` separating shipped features from roadmap checklists.
- Automatically select 1 recommended creative concept + 1 matching visual style (`16:9`, `20s` defaults).
- Output a frame-timed multi-scene storyboard with exact narration timing, headlines, transitions, and asset slot instructions.
- Audit the storyboard with the 7-dimension quality checker and automatically polish weak scenes to `>= 82` before delivery.
- Generate channel-ready launch copy for Instagram, LinkedIn, YouTube, and Product Hunt.
- Coordinate Agensi-connected tools (Web/Search, Browser, Image, Video, Voice, Music, Video Assembly) when available, or provide crisp fallback prompts and a frame-accurate assembly blueprint without claiming unrendered outputs.

---

## 3. Capability Matrix: Native vs. Tool-Dependent vs. Excluded

| Capability | Requirement |
|---|---|
| Product Intelligence, Creative Direction, Storyboard, 7D Quality Check, Scene Regeneration, Campaign Copy | **Runs natively** with any standard LLM agent |
| GitHub / Web Discovery | Uses **Web / Search** tool (or pasted user content fallback) |
| Public UI Screenshot Capture | Uses **Browser** tool (respects auth walls; skips or uses feature cards if unavailable) |
| Visuals / Video Clips / Voiceover / Background Music | Uses Agensi **Image / Video / Voice / Music** tool categories (prompts/specs fallback if absent) |
| Programmatic `.mp4` Rendering (`@remotion/renderer` + FFmpeg muxing) | Requires an Agensi **Video Assembly / Rendering** tool; not generated natively without a rendering tool |
| Next.js SaaS UI, PostgreSQL/PGlite DB, Auth Sessions, Background Worker Daemon, Legacy Billing Tables | **Intentionally excluded** — the skill is 100% portable with zero backend or `.env` dependencies |

---

## 4. How to Upload to Agensi

1. Locate `launchforge-ai-agensi.zip` (generated alongside the repository root / build package).
2. Confirm its contents extract to a single top-level folder named `launchforge-ai-skill/` containing `SKILL.md` (where frontmatter `name: launchforge-ai-skill` matches the folder name).
3. In **Agensi**, open your Skills Library / Workspace upload page and upload `launchforge-ai-agensi.zip`.
4. Trigger the skill cleanly in chat with any GitHub repo URL, public website URL, or product description (e.g., *"Use launchforge-ai-skill to create a 20-second launch advertisement and campaign kit for https://github.com/vercel/swr"*).

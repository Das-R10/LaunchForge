# LaunchForge AI — Full Source Code Audit (`d:\launchy`)

> **Audit Scope & Methodology:** Every entry below is grounded directly in inspected files inside `d:\launchy` (AI engine, prompt registry, GitHub/website/Playwright ingestion, Remotion compositions/themes, media provider adapters, FFmpeg/Remotion worker, Zod schemas, database SQL schema, API routes, and test suites). Nothing is invented or inferred beyond observed source code.

---

## 1. Repository & Capability Inventory

| Capability Area | Actual Source Modules | Implementation Reality |
|---|---|---|
| **GitHub Repository Ingestion** | [src/lib/ingest/github.ts](d:\launchy\src\lib\ingest\github.ts) | Pure REST + raw fetch ingestion (`parseGithubRepoUrl`, `ingestGithubRepository`). Fetches repo metadata, language breakdown, git recursive tree, README, `package.json` / `pyproject.toml`, and up to 5 representative source snippets. Zero code execution/cloning. Falls back to public HTML + `raw.githubusercontent.com` `HEAD` fetch on anonymous 403 rate limits. |
| **Website Crawling** | [src/lib/ingest/website.ts](d:\launchy\src\lib\ingest\website.ts), [src/lib/security/ssrf.ts](d:\launchy\src\lib\security\ssrf.ts) | SSRF-protected HTML fetch (`safePublicFetch`, blocking private/loopback/link-local CIDRs and internal hostnames) parsed with `cheerio`. Extracts `<title>`, `og:title`, meta description, `theme-color` + up to 6 hex colors, `h1-h3` headings, feature/benefit list items, pricing signals, nav links, and crawls up to 2 internal subpages matching `/(features|pricing|product|about|docs|solutions)/i`. |
| **Playwright UI Screenshot Capture** | [src/lib/ingest/screenshot.ts](d:\launchy\src\lib\ingest\screenshot.ts), [src/app/api/projects/[id]/screenshots/route.ts](d:\launchy\src\app\api\projects\[id]\screenshots\route.ts) | Headless Chromium via `playwright-core` using host-installed Chrome/Edge (`findBrowserExecutable`). Captures 1440x900 desktop and optional 390x844 mobile (`deviceScaleFactor: 2`) PNG screenshots, aborts private subresources, checks horizontal overflow (`responsiveOk`), and explicitly skips auth walls (`status 401/403` or `/login|signin|sign-in|auth` redirect). |
| **Product Intelligence Extraction** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts), [src/lib/ai/prompts/versions.ts](d:\launchy\src\lib\ai\prompts\versions.ts), [src/lib/security/sanitize.ts](d:\launchy\src\lib\security\sanitize.ts) | Wraps untrusted repo/web text in `<untrusted_product_evidence>` after prompt-injection regex scrubbing (`sanitizeUntrustedText`). Calls OpenAI JSON mode (`gpt-4o-mini` default) validated by `ProductIntelligenceReportSchema`, or runs `deterministicIntelligenceFallback`. Separates `implemented`/`beta` features from `roadmap` items (`extractRoadmapLines`). |
| **Creative Concept Generation** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts), [src/app/api/projects/[id]/concepts/route.ts](d:\launchy\src\app\api\projects\[id]\concepts\route.ts) | Produces exactly 3 distinct concepts (`cinematic-launch`, `problem-solution`, `fast-saas-showcase`) validated by `CreativeConceptsBundleSchema`, or `deterministicConceptsFallback`. Enforce anti-cliché rules and ~2.3 words/sec spoken narration. |
| **Auto Direction & Style Selection** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts), [src/app/api/projects/[id]/generate-ad/route.ts](d:\launchy\src\app\api\projects\[id]\generate-ad\route.ts) | `selectRecommendedDirectionAndStyle(report, requestedAspectRatio)` deterministically selects 1 `visualStyle` + 1 `recommendedConceptKey`, defaulting to `16:9` aspect ratio and `20`s duration, then creates concept, storyboard, scenes, and initial quality report in a single call. |
| **Storyboard Generation & Editing** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts), [src/app/api/projects/[id]/storyboard/route.ts](d:\launchy\src\app\api\projects\[id]\storyboard\route.ts), [src/app/api/projects/[id]/storyboard/scene/route.ts](d:\launchy\src\app\api\projects\[id]\storyboard\scene\route.ts) | Generates 5–6 timed scenes (or 3–12 when edited) normalized by `normalizeSceneTimings` so `durationSec` sums to target (`15`, `20`, or `30`s) with minimum `2`s/scene on generation (`min(1)` on schema edit). Supports full PUT updates (audio volumes/fades, aspect ratio, FPS, visual style, reordered scenes) and single-scene AI/fallback regeneration (`regenerateSingleScene`). |
| **Visual Style System (5 Styles)** | [src/remotion/styles.ts](d:\launchy\src\remotion\styles.ts) | Implements 5 complete themes in `VISUAL_STYLE_THEMES`: `cinematic-dark`, `minimal-premium`, `modern-saas`, `high-energy-startup`, and `corporate-enterprise`, each specifying colors, typography, tracking, case transform, card radius, spring damping/stiffness, camera zoom max, film vignette, and energy streaks. |
| **Remotion Compositions** | [src/remotion/Root.tsx](d:\launchy\src\remotion\Root.tsx), [src/remotion/AdComposition.tsx](d:\launchy\src\remotion\AdComposition.tsx), [src/remotion/components/*.tsx](d:\launchy\src\remotion\components) | 3 compositions (`LaunchForgeAd-16-9`, `LaunchForgeAd-9-16`, `LaunchForgeAd-1-1`), 7 mapped `templateComponent` names (`TextAnimation`, `LogoReveal`, `ProductReveal`, `DashboardShowcase`, `FeatureHighlight`, `CTAEnding`, `CinematicBackground` — note `CinematicBackground` in `AdComposition.tsx` renders `<TextAnimation />` over the ambient `<CinematicBackground />`), 6 `animationType` enums, and 5 `transitionType` implementations (`crossfade`, `whip-slide`, `zoom-cut`, `iris-reveal`, `hard-cut`) plus continuous dolly zoom. |
| **7-Dimension Quality Evaluation** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts), [src/app/api/projects/[id]/storyboard/quality/route.ts](d:\launchy\src\app\api\projects\[id]\storyboard\quality\route.ts) | `evaluateCreativeQuality` scores `hookStrength`, `productClarity`, `visualVariety`, `pacing`, `brandConsistency`, `ctaEffectiveness`, and `evidenceGrounding` (0–100) via OpenAI JSON or `local-creative-rubric-v2` deterministic rubric, computing equal-weight `overallScore` and verdict (`launch-ready` >= 82, `needs-polish` >= 65, `weak` < 65). |
| **Media & Audio Providers** | [src/lib/providers/media-adapters.ts](d:\launchy\src\lib\providers\media-adapters.ts), [src/app/api/projects/[id]/assets/route.ts](d:\launchy\src\app\api\projects\[id]\assets\route.ts), [src/app/api/projects/[id]/assets/auto/route.ts](d:\launchy\src\app\api\projects\[id]\assets\auto\route.ts) | Modular adapters with strict explicit-provider failure (`ProviderExecutionError`): Image (`openai` -> `local-procedural-studio` SVG), Video (`runway` Gen-4 Turbo -> `replicate` minimax/video-01 -> `local-ffmpeg-motion` `geq` shader MP4), Voice (`openai-tts` -> `elevenlabs` -> `local-windows-sapi-tts` / `local-silent-cadence`), Music (`replicate-musicgen` -> `local-ffmpeg-ambient-synth` chord `aevalsrc`), plus FFmpeg `mixAudioTracks`. |
| **Video Rendering Worker** | [src/lib/worker/render-worker.ts](d:\launchy\src\lib\worker\render-worker.ts), [src/worker/index.ts](d:\launchy\src\worker\index.ts), [src/app/api/projects/[id]/render/route.ts](d:\launchy\src\app\api\projects\[id]\render\route.ts) | Queues `render_jobs`, runs inline (`setImmediate`) or via dedicated CLI worker (`src/worker/index.ts`), supports atomic job claim (`claimNextQueuedJob`), 10s heartbeats, 90s stale recovery (`recoverStaleRenderJobs`), Remotion H.264 rendering, FFmpeg AAC audio muxing (`+faststart`), and thumbnail extraction at `1.5s`. |
| **Campaign Copy & Export** | [src/lib/ai/engine.ts](d:\launchy\src\lib\ai\engine.ts), [src/app/api/projects/[id]/campaign/route.ts](d:\launchy\src\app\api\projects\[id]\campaign\route.ts) | Generates 3 alternative hooks, Instagram caption, LinkedIn announcement, YouTube title & description, Product Hunt tagline, hashtags, short description, plus ensures a `16:9` campaign thumbnail asset exists. |
| **Billing / Subscriptions / Credits** | `src/lib/billing/` **(REMOVED)**, `src/lib/db/schema-sql.ts` *(legacy tables only)* | Application-level billing, Stripe routes, plan tiers, credit balances, and usage enforcement have been **completely removed** from the app. `subscriptions` and `usage_transactions` exist only as unused legacy DDL tables in `schema-sql.ts`. Render outputs are hardcoded to `watermarked = FALSE` and `resolution = '1080p'`. |

---

## 2. Detailed Prompts & Generation Logic

All prompt templates are versioned in `src/lib/ai/prompts/versions.ts`:
- `intelligence@v2.0.0` (`INTELLIGENCE_SYSTEM_PROMPT`): Treats `<untrusted_product_evidence>` strictly as data, forbids hallucinated features, separates `implemented`/`beta` from `roadmap`, extracts `mostCompellingFeature` & `primaryTargetCustomer`, cites exact evidence paths/headings, bans filler (`"revolutionize"`, `"unlock the power of"`, `"seamless"`), outputs JSON.
- `concepts@v2.0.0` (`CONCEPTS_SYSTEM_PROMPT`): Generates 3 concepts (`cinematic-launch`, `problem-solution`, `fast-saas-showcase`), enforces grounding in Intelligence Report, bans clichés (`"unlock the power"`, `"game-changer"`, `"elevate your workflow"`, `"in today's fast-paced world"`), targets `~2.3 words/sec` narration.
- `storyboard@v2.0.0` (`STORYBOARD_SYSTEM_PROMPT`): Converts selected concept + report into scenes summing to `targetDurationSec` (`15 | 20 | 30`), cumulative `startSec`, alternating `templateComponent` across consecutive scenes, crisp `2-7 words` `onScreenText`, `~2.3 words/sec` narration.
- `quality@v2.0.0` (`QUALITY_CHECKER_SYSTEM_PROMPT`): Scores 7 dimensions (0–100) + `overallScore`, `verdict`, `issues[]`, `recommendations[]`.
- `scene@v2.0.0` (`SINGLE_SCENE_SYSTEM_PROMPT`): Regenerates a single scene keeping `sceneNumber`, `startSec`, `durationSec`, and `assetRefs` intact while matching neighbor transitions/flow.
- `campaign@v2.0.0` (`CAMPAIGN_SYSTEM_PROMPT`): Produces 3 alternative hooks, IG caption, LinkedIn post, YT title/description, Product Hunt tagline (`<= 60 chars`), hashtags (`3-15`), short description.

---

## 3. Input & Output Schemas (Zod)

Defined in `src/lib/types.ts`:
- **ManualProductInputSchema**: `productName`, `category`, `targetAudience`, `problemSolved`, `keyFeatures[]` (max 15), `usp`, `tone` (`cinematic | bold | minimal | technical | playful | executive`), `ctaUrl`.
- **BrandKitSchema**: `primaryColor` (`#7C5CFF`), `secondaryColor` (`#3B82F6`), `backgroundColor` (`#0B0D13`), `accentColor` (`#22D3EE`), `fontFamily` (`Inter`), `logoUrl?`, `domain?`.
- **ProductIntelligenceReportSchema**: `productName`, `tagline`, `productOverview`, `problemStatement`, `targetAudience`, `buyerPersonas[]`, `coreFunctionality[]` (`feature`, `description`, `evidence`, `status: implemented|beta|roadmap`), `uniqueSellingProposition`, `differentiators[]`, `brandIdentity`, `mainConversionObjective`, `mostCompellingFeature?`, `primaryTargetCustomer?`, `recommendedMarketingAngles[]`, `roadmapVsImplementedNotes?`.
- **CreativeConceptsBundleSchema**: `{ concepts: CreativeConceptSchema[3] }` (`estimatedDurationSec` 10–45).
- **StoryboardOutputSchema**: `{ title, scenes: StoryboardSceneInputSchema[3..12] }`.
- **CreativeQualityReportSchema**: 7 numeric 0–100 scores, `overallScore` (0–100), `verdict` (`launch-ready | needs-polish | weak`), `issues[]`, `recommendations[]`, `evaluatedBy?`.
- **CampaignCopyOutputSchema**: `alternativeHooks[3]`, `instagramCaption`, `linkedinAnnouncement`, `youtubeTitle`, `youtubeDescription`, `productHuntTagline`, `hashtags[3..15]`, `shortDescription`.

---

## 4. Internal Algorithms & Decision Rules

1. **Auto Visual Style & Concept Selection (`selectRecommendedDirectionAndStyle`)**:
   - Style decision tree (evaluated in exact `if / else if` order):
     1. `tone` includes `"minimal"`/`"clean"` OR `productOverview + tagline` includes `"design"` -> `minimal-premium`
     2. `tone` includes `"executive"` OR `targetAudience` includes `"enterprise"` OR `overview` includes `"security"`/`"compliance"` -> `corporate-enterprise`
     3. `tone` includes `"playful"`/`"bold"`/`"fast"` -> `high-energy-startup`
     4. `tone` includes `"cinematic"` -> `cinematic-dark`
     5. Default -> `modern-saas`
   - Concept decision tree:
     1. `problemStatement.length > 80` AND `!tone.includes("cinematic")` -> `"problem-solution"`
     2. Else if implemented feature count `>= 3` AND (`visualStyle === "modern-saas"` OR `"high-energy-startup"`) -> `"fast-saas-showcase"`
     3. Default -> `"cinematic-launch"`
   - Aspect Ratio & Duration defaults: `requestedAspectRatio || "16:9"`, `durationSec = 20`.

2. **Duration Allocation & Timing Normalization (`deterministicStoryboardFallback`, `normalizeSceneTimings`)**:
   - Scene weights for 5-scene baseline:
     - `15s`: `[3, 3, 4, 3, 2]`
     - `20s`: `[3, 4, 6, 4, 3]`
     - `30s`: `[5, 6, 8, 6, 5]`
   - Canonical 5-scene progression:
     `TextAnimation` (Hook, `spring-up`, `crossfade`) -> `LogoReveal` (`fade-scale`, `iris-reveal`) -> `DashboardShowcase` (`kinetic-zoom`, `whip-slide`) -> `FeatureHighlight` (`stagger-cards`, `zoom-cut`) -> `CTAEnding` (`glow-pulse`, `crossfade`).
   - `normalizeSceneTimings` scales durations proportionally so total equals `targetDurationSec`, enforces minimum `2`s per scene, and absorbs rounding delta into the final scene.

3. **Deterministic Quality Rubric (`local-creative-rubric-v2`)**:
   - Equal average of all 7 dimensions rounded to integer; each clamped to `[25, 99]`.
   - Baselines & exact deductions/bonuses:
     - `hookStrength`: starts at `82`; `-15` if Scene 1 `onScreenText > 9 words` or missing; `-10` if `durationSec > 4.5`.
     - `productClarity`: starts at `76`; `+14` if `productName` appears anywhere in scene copy; `-18` if no `DashboardShowcase` or `ProductReveal` scene exists.
     - `visualVariety`: starts at `90`; `-18` per consecutive repeated `templateComponent`; `-14` if `< 3` unique templates.
     - `pacing`: starts at `88`; `-12` for every scene where narration words/sec `> 3.2`.
     - `brandConsistency`: starts at `88`; `-12` per cliché match (`unlock the power`, `revolutionize`, `game-changer`, `in today's fast-paced`, `take your workflow to the next level`, `seamless synergy`).
     - `ctaEffectiveness`: starts at `84`; `-20` if final scene template `!== "CTAEnding"`.
     - `evidenceGrounding`: `92` if any implemented feature's first word appears in scene copy, else `74`.
   - Verdicts: `>= 82` -> `"launch-ready"`, `>= 65` -> `"needs-polish"`, `< 65` -> `"weak"`.

4. **Note on UI Typo / Dead Elements Observed**:
   - `AnimationType` defines `"slide-left"`, while `AdComposition.tsx` and child components animate via `theme.springDamping`/`springStiffness` and `transitionType` rather than switching on `scene.animationType` directly inside the Remotion JSX components (though `animationType` is stored in the storyboard schema and exposed in Studio UI).
   - `CinematicBackground` as a `templateComponent` maps to `<TextAnimation />` in `AdComposition.tsx`.

---

## 5. Execution Classification: Local vs. External vs. Agent-Irreproducible

### Works Locally (or inside an Agent Reasoning Loop)
- Product intelligence synthesis rules, GitHub/README/website evidence extraction patterns, roadmap vs. implemented separation.
- Creative direction selection (`selectRecommendedDirectionAndStyle`), 3 concept archetypes, anti-cliché rules, `~2.3 wps` narration budgeting.
- Storyboard structuring, scene timing normalization, template/transition sequencing, and 7-dimension quality scoring rubric.
- Campaign copy structure and channel formatting.
- Note in LaunchForge's app runtime: local PGlite DB, SVG procedural image fallback, Windows SAPI TTS / silent cadence audio fallback, FFmpeg `aevalsrc` chord synth, FFmpeg `geq` shader motion video, FFmpeg audio mixing, and local Remotion rendering all run locally **inside LaunchForge's server/worker runtime**.

### Requires External Services / Tools
- OpenAI Chat/Images/TTS (`OPENAI_API_KEY`), ElevenLabs TTS (`ELEVENLABS_API_KEY`), Runway Gen-4 Turbo (`RUNWAY_API_KEY`), Replicate `minimax/video-01` & `meta/musicgen` (`REPLICATE_API_TOKEN`), Supabase Auth/Storage/Postgres (`DATABASE_URL`, `SUPABASE_*`), GitHub OAuth / private repo access (`GITHUB_TOKEN`).
- Headless Chromium via Playwright for live rendered DOM/viewport screenshot capture.

### Cannot Be Reproduced Natively by a Standalone Agent Without Runtime/Tools
1. **Direct Programmatic MP4 Frame Rendering via `@remotion/renderer` + `@remotion/bundler`**: Without running the LaunchForge application / Remotion + FFmpeg render pipeline (or an Agensi-connected video rendering tool), a standalone text-only agent cannot output a compiled H.264/AAC `.mp4` binary file natively.
2. **FFmpeg `geq` Shader / `aevalsrc` Waveform Synthesis & `amix` Muxing**: Only possible if the agent has a shell/video/audio execution tool with FFmpeg installed or an Agensi media generation tool.
3. **Private GitHub Repo Access Without User Auth / Token**: Cannot inspect private repositories unless authenticated via the user's connected GitHub/MCP integration.
4. **Live Browser Screenshot Capture & Overflow Checks Without a Browser Tool**: Requires a Browser / Playwright tool (cannot bypass login walls in any environment).
5. **Persistent App Infrastructure**: PostgreSQL/PGlite state, signed JWT cookies, job queue heartbeats/stale recovery worker (`src/worker/index.ts`), and `@remotion/player` live web scrubber belong strictly to the web SaaS host, not a portable skill.

# Methodology C: Storyboard Engine & Scene Editing

Adapted from `STORYBOARD_SYSTEM_PROMPT`, `SINGLE_SCENE_SYSTEM_PROMPT`, `generateStoryboard`, `normalizeSceneTimings`, `regenerateSingleScene`, and `buildAdCompositionProps` in `src/lib/ai/engine.ts` and `src/lib/remotion-props.ts`.

---

## 1. Storyboard Timing Rules

- **Allowed Target Durations:** `15`, `20`, or `30` seconds (default `20s`).
- **Scene Count:** `5–6` scenes for initial generation (editable `3–12` scenes).
- **Exact Sum Invariant:** Sum of scene `durationSec` MUST equal `targetDurationSec` exactly.
- **Cumulative `startSec`:** `scene[0].startSec = 0`; each subsequent `scene[i].startSec = sum(scene[0..i-1].durationSec)`.
- **Minimum Scene Floor:** Minimum `2.0s` per generated scene (`1.0s` min on manual edit, `20.0s` max). Adjust final scene if proportional scaling creates rounding drift.

### Canonical 5-Scene Duration Allocations
| Target Duration | Scene 1 (Hook) | Scene 2 (Identity / Reveal) | Scene 3 (Product UI Showcase) | Scene 4 (Feature Proof) | Scene 5 (Closing CTA) |
|---|---|---|---|---|---|
| **15s** | `3s` | `3s` | `4s` | `3s` | `2s` |
| **20s** | `3s` | `4s` | `6s` | `4s` | `3s` |
| **30s** | `5s` | `6s` | `8s` | `6s` | `5s` |

---

## 2. Scene Progression & Template Grammar

Consecutive scenes MUST alternate `templateComponent` to maintain visual variety and avoid static slideshow pacing.

### Canonical 5-Scene Sequence
1. **Scene 1 — Hook (`TextAnimation`)**
   - `animationType`: `spring-up` | `transitionType`: `crossfade` | `backgroundStyle`: `charcoal-glow`
   - Purpose: Stop the scroll with `concept.hook` narration and a bold 2–7 word `onScreenText` statement + concise `subText` keywords.
2. **Scene 2 — Brand Reveal (`LogoReveal` or `ProductReveal`)**
   - `animationType`: `fade-scale` | `transitionType`: `iris-reveal` | `backgroundStyle`: `violet-nebula`
   - Purpose: Introduce `productName` explicitly in narration & visual mark + `tagline`. Attach uploaded logo if available.
3. **Scene 3 — Real Product UI Showcase (`DashboardShowcase` or `ProductReveal`)**
   - `animationType`: `kinetic-zoom` | `transitionType`: `whip-slide` | `backgroundStyle`: `grid-depth`
   - Purpose: Show the real product interface (attaching desktop screenshot for `16:9`/`1:1` or mobile screenshot for `9:16`) while narrating top 2 implemented features. If no screenshot exists, fall back to a 3-card structured workflow view using verified feature titles.
4. **Scene 4 — Feature Proof Trio (`FeatureHighlight`)**
   - `animationType`: `stagger-cards` | `transitionType`: `zoom-cut` | `backgroundStyle`: `blue-pulse`
   - Purpose: Display 3 short feature pillars separated by `" | "` in `subText` (e.g., `Commit Correlation | OpenTelemetry Tracing | Slack Alerts`) synced to narration of a third verified differentiator.
5. **Scene 5 — Closing Call to Action (`CTAEnding`)**
   - `animationType`: `glow-pulse` | `transitionType`: `crossfade` | `backgroundStyle`: `charcoal-glow`
   - Purpose: Clear CTA headline, pill button displaying `website_url` or `github_url` (protocol stripped cleanly), and concise closing subtext.

---

## 3. Allowed Vocabulary Enums (Strict)

- **Aspect Ratios (`aspectRatio`):** `16:9` (1920x1080), `9:16` (1080x1920), `1:1` (1080x1080) at `30 fps` (or `24 fps`).
- **`templateComponent`:** `TextAnimation` | `LogoReveal` | `ProductReveal` | `DashboardShowcase` | `FeatureHighlight` | `CTAEnding` | `CinematicBackground` *(note: in composition runtime `CinematicBackground` renders headline text over the animated backdrop)*.
- **`animationType`:** `spring-up` | `kinetic-zoom` | `slide-left` | `glow-pulse` | `stagger-cards` | `fade-scale`.
- **`transitionType`:** `crossfade` | `whip-slide` | `zoom-cut` | `iris-reveal` | `hard-cut`.
- **`backgroundStyle`:** `charcoal-glow` | `violet-nebula` | `grid-depth` | `blue-pulse`.

---

## 4. Single-Scene Regeneration & Editing Protocol

When regenerating a weak scene (from user feedback or Quality Evaluation fixes):
1. Preserve `sceneNumber`, `startSec`, `durationSec`, and existing `assetRefs` unless duration rebalancing is explicitly requested.
2. Inspect neighboring scenes (`sceneNumber - 1` and `sceneNumber + 1`) so `templateComponent` never repeats back-to-back.
3. Ensure `subText` is never identical to `onScreenText`.
4. Recalculate narration word count to stay near `~2.3 words/sec` for that scene's `durationSec`.
5. Re-run the 7-dimension quality check after applying edits.

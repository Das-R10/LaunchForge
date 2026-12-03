# Methodology D: Video Production, Motion Choreography & Audio Mixing

Extracted from `src/remotion/Root.tsx`, `src/remotion/AdComposition.tsx`, `src/remotion/components/*.tsx`, `src/lib/providers/media-adapters.ts`, and `src/lib/worker/render-worker.ts`.

---

## 1. Canvas Specifications

| Aspect Ratio | Full HD Resolution | Frame Rate Options | Intended Formats |
|---|---|---|---|
| **`16:9`** *(default)* | `1920 x 1080` | `30 fps` (default) or `24 fps` | Product websites, YouTube, Product Hunt, LinkedIn launch video |
| **`9:16`** *(vertical)* | `1080 x 1920` | `30 fps` or `24 fps` | Instagram Reels, YouTube Shorts, TikTok |
| **`1:1`** *(square)* | `1080 x 1080` | `30 fps` or `24 fps` | LinkedIn / X / social feed embeds |

---

## 2. Scene Transitions & Motion Grammar (`SceneTransitionWrapper`)

Transitions occur over `fadeFrames = min(10, floor(durationInFrames / 4))` frames (~0.33s at 30fps):
- **`crossfade`**: Smooth opacity ramp `0 -> 1 -> 1 -> 0` across entry and exit.
- **`whip-slide`**: Lateral translation `90px -> 0px` with directional blur `7px -> 0px` during entry. Best paired with entering `DashboardShowcase`.
- **`zoom-cut`**: Entry scale punch `1.08 -> 1.0` with `7px -> 0px` motion blur. Best paired with entering `FeatureHighlight`.
- **`iris-reveal`**: Circular clip-path expansion `18% -> 150%` from canvas center. Best paired with `LogoReveal`.
- **`hard-cut`**: Instant frame cut (`opacity = 1`, no fade).
- **Continuous Dolly Zoom:** Every scene smoothly scales `1.0 -> theme.cameraZoomMax` (`1.02` to `1.06`) across its duration.

---

## 3. Component Choreography Specs (For Video Tools or Assembly Guides)

1. **`TextAnimation`**
   - Splits `onScreenText` into individual words staggered by `3 frames` per word using theme `springDamping`/`springStiffness`.
   - Word reveal: `translateY(48px -> 0)`, blur `6px -> 0`.
   - Final word receives gradient highlight (`primaryColor -> secondaryColor`).
   - Expanding gradient accent divider bar (`0 -> 160px`) + delayed `subText` fade-in (frames 10–22).
2. **`LogoReveal`**
   - Central emblem container (`196x196` desktop / `172x172` vertical) with rotating conic halo (`0 -> 110deg`) on dark themes, logo image or monogram initials, diagonal specular light shimmer sweep, plus bold title + tagline.
3. **`ProductReveal`**
   - Upper badge (`projectName`), headline, `subText`, and large tilted UI showcase panel (`perspective(1300px) rotateX(7deg -> 0deg)`) with continuous dolly zoom and diagonal specular sweep. Uses attached screenshot (`objectPosition: top center`) or a minimal wireframe vector card.
4. **`DashboardShowcase`**
   - Browser/app window chrome bar (`#EF4444`, `#F59E0B`, `#10B981` window dots + `{projectName} — Live Product Interface` pill).
   - If real screenshot is attached: slow Ken Burns pan (`scale 1.0 -> 1.04`, `translateY 0 -> -8px`) plus an animated pulsing circular pointer (`primaryColor` halo traveling `28%,64% -> 62%,38% -> 48%,48%`).
   - Vertical mobile-first priority: prefer mobile screenshot for `9:16` and desktop screenshot for `16:9`/`1:1`.
   - Without screenshot: 3 staggered numbered cards (`01`, `02`, `03`) populated with top verified features.
5. **`FeatureHighlight`**
   - 3-column grid (1-column stacked in `9:16`) staggered by `5 frames` per card, highlighting the middle card (`idx === 1`) with `primaryColor` border glow and numbered mono indices (`01`, `02`, `03`).
6. **`CTAEnding`**
   - Centered headline, gently pulsing gradient CTA pill (`buttonPulse = 1 + sin(frame * 0.14) * 0.025`) displaying `ctaUrl` with internal shimmer sweep, and closing tagline.

---

## 4. Audio Synchronization & Mixing Envelope (`mixAudioTracks`)

- **Default Voiceover Level:** `1.0` (`44.1 kHz`, stereo, `192 kbps` MP3/AAC). Spoken cadence `~2.3 words/sec`.
- **Music Bed Ducking Level:**
  - When voiceover is present: **`0.24 – 0.25`** (`musicVolume`).
  - Music-only instrumental section: **`0.62`**.
- **Music Envelope:** Fade-in **`0.8s`** (`0 -> duration`) and fade-out **`1.5s`** at end of track.
- **Mood Keys:** `cinematic-ambient` | `energetic-synth` | `upbeat-tech` | `minimal-pulse`, tempo `slow` | `medium` | `fast`.

---

## 5. Honest Assembly Fallback (When No Video Assembly Tool Is Available)

If your connected environment has **no video rendering/editing tool**:
1. Deliver all generated assets (voice audio, music audio, screenshots, scene keyframes/video clips if generated).
2. Output a timestamped **Production & Assembly Blueprint** listing every frame/second boundary, resolution (`1920x1080` at `30fps`), hex palette, fonts, transitions, and audio ducking settings so the user can import assets directly into LaunchForge AI, Remotion, CapCut, Premiere, or DaVinci Resolve.
3. Explicitly state that no final rendered `.mp4` file was produced.

# Methodology B: Creative Director & Auto-Selection

Adapted from `INTELLIGENCE_SYSTEM_PROMPT`, `CONCEPTS_SYSTEM_PROMPT`, `selectRecommendedDirectionAndStyle`, and `generateCreativeConcepts` in `src/lib/ai/engine.ts` and `src/lib/ai/prompts/versions.ts`.

---

## 1. Intelligent Auto-Selection Rules (No Config Overwhelm)

Instead of asking the user to pick from multiple concepts, styles, and aspect ratios upfront, LaunchForge automatically chooses **one recommended creative direction**, **one visual style**, **`20s` duration**, and **`16:9` aspect ratio** (unless the user explicitly requests `9:16` for Reels/Shorts/TikTok, `1:1` for feeds, or `15s`/`30s`).

### Visual Style Selection Decision Tree
Evaluate in order against `report.brandIdentity.tone`, `report.targetAudience`, and `report.productOverview + report.tagline`:

1. If `tone` includes `"minimal"` or `"clean"`, OR overview/tagline includes `"design"` -> **`minimal-premium`**
2. Else if `tone` includes `"executive"`, OR `targetAudience` includes `"enterprise"`, OR overview/tagline includes `"security"` or `"compliance"` -> **`corporate-enterprise`**
3. Else if `tone` includes `"playful"`, `"bold"`, or `"fast"` -> **`high-energy-startup`**
4. Else if `tone` includes `"cinematic"` -> **`cinematic-dark`**
5. Else -> **`modern-saas`**

### Creative Concept Selection Decision Tree
1. If `report.problemStatement.length > 80` AND `tone` does NOT include `"cinematic"` -> **`problem-solution`**
2. Else if count of non-roadmap features in `report.coreFunctionality` is `>= 3` AND selected `visualStyle` is `"modern-saas"` or `"high-energy-startup"` -> **`fast-saas-showcase`**
3. Else -> **`cinematic-launch`**

*(Note: Generate 1 recommended direction cleanly by default. Only generate all 3 competing concepts if the user specifically asks to compare multiple angles.)*

---

## 2. The 3 Proven Creative Direction Archetypes

1. **`cinematic-launch` (Editorial Brand Film)**
   - **Structure:** Provocative thesis -> brand reveal -> crisp feature proof -> measured pacing -> authoritative CTA.
   - **Visual Direction:** Studio canvas with brand primary volumetric glow, serif/editorial kinetic typography, framed UI reveals.
   - **Hook style:** *"Meet {productName}. Built for teams that ship."*

2. **`problem-solution` (Concrete Pain-to-Proof Narrative)**
   - **Structure:** Open on the buyer's exact daily friction -> snap via whip-slide into the unified product workflow -> prove outcome with verified features -> direct trial CTA.
   - **Visual Direction:** High-contrast problem callout shifting cleanly into calm structured interface cards and spotlight callouts.
   - **Hook style:** Specific pain question derived from `problemStatement` (e.g., *"Still stitching fragmented tools together by hand?"*).

3. **`fast-saas-showcase` (Rapid Social-Feed UI Montage)**
   - **Structure:** Sub-3s sharp hook -> 3 rapid implemented feature beats (`01`, `02`, `03`) -> punchy action CTA. Tailored for feeds, Product Hunt, Reels, Shorts.
   - **Visual Direction:** Snappy kinetic zoom cuts, staggered feature badges, luminous UI frames, beat-synced pacing.
   - **Hook style:** Specific quantified or proof-led opener (e.g., *"3 reasons teams switch to {productName}."*).

---

## 3. Strict Copywriting & Anti-Cliché Rules

1. **Banned Buzzwords (Zero Tolerance):** Never use `"unlock the power"`, `"revolutionize"`, `"game-changer"`, `"seamless synergy"`, `"elevate your workflow"`, `"in today's fast-paced world"`, or `"take your workflow to the next level"`.
2. **Spoken Cadence Budget:** Write natural voiceover narration targeting **~2.3 words per second** (acceptable quality band: `2.0–2.6 wps`, hard warning threshold `> 3.2 wps`).
   - **15s spot:** ~32–38 words total narration
   - **20s spot:** ~42–50 words total narration
   - **30s spot:** ~62–75 words total narration
3. **100% Evidence Grounding:** Never reference roadmap/unchecked capabilities in headlines, narration, or CTAs. Anchor every benefit in verified features and concrete developer/user nouns.
4. **Crisp On-Screen Headlines:** Keep `onScreenText` to **2–7 words** per scene (`<= 9` words max on Scene 1) so motion viewers comprehend instantly.

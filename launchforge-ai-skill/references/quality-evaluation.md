# Methodology E: 7-Dimension Creative Quality Evaluation

Extracted directly from `QUALITY_CHECKER_SYSTEM_PROMPT` and `evaluateCreativeQuality` (`local-creative-rubric-v2`) in `src/lib/ai/prompts/versions.ts` and `src/lib/ai/engine.ts`.

---

## 1. The 7 Dimensions (Scored 0–100, Clamped `[25, 99]` in Local Rubric)

Every storyboard MUST be evaluated against its verified `ProductIntelligenceReport` across all 7 dimensions before final delivery:

### 1. `hookStrength` *(Baseline: 82)*
- **Criteria:** Does Scene 1 stop the scroll with a concrete, specific hook?
- **Deterministic Penalties:**
  - Scene 1 missing OR `onScreenText` word count **> 9 words**: **`-15`** *(Issue: opening headline > 9 words slows hook comprehension; target 3–7 punchy words)*.
  - Scene 1 `durationSec` **> 4.5s**: **`-10`** *(Recommendation: trim Scene 1 under 4s to hook immediately)*.

### 2. `productClarity` *(Baseline: 76)*
- **Criteria:** Will a first-time viewer immediately understand what the product is and what it does?
- **Deterministic Bonuses / Penalties:**
  - `report.productName` appears explicitly (case-insensitive) in scene headlines or narration: **`+14`**. If absent: flag missing product name and recommend adding it to Scene 1 or Scene 2.
  - At least one scene uses `DashboardShowcase` or `ProductReveal`: required. If absent: **`-18`** *(Issue: lacks `ProductReveal` or `DashboardShowcase`)*.

### 3. `visualVariety` *(Baseline: 90)*
- **Criteria:** Do consecutive scenes vary layout templates, transitions, and visual compositions?
- **Deterministic Penalties:**
  - Each pair of consecutive scenes sharing the same `templateComponent`: **`-18` per repeat**.
  - Fewer than **3 unique** `templateComponent` types across the whole storyboard: **`-14`**.

### 4. `pacing` *(Baseline: 88)*
- **Criteria:** Are scene durations balanced and spoken narration natural (`~2.0–2.6 words/sec`, target `~2.3 wps`)?
- **Deterministic Penalties:**
  - Any scene where `narrationWords / max(1, durationSec)` **> 3.2 wps**: **`-12` per dense scene** *(Recommendation: trim scene narration to `~round(durationSec * 2.3)` words)*.

### 5. `brandConsistency` *(Baseline: 88)*
- **Criteria:** Do copy tone, keywords, and visual direction match the brand identity cleanly without generic AI hype?
- **Deterministic Penalties:**
  - Each occurrence of banned cliché phrases across all scene copy: **`-12` per phrase match**:
    - `"unlock the power"`
    - `"revolutionize"`
    - `"game-changer"`
    - `"in today's fast-paced"`
    - `"take your workflow to the next level"`
    - `"seamless synergy"`

### 6. `ctaEffectiveness` *(Baseline: 84)*
- **Criteria:** Does the final scene present a clear, actionable CTA and destination?
- **Deterministic Penalties:**
  - Final scene missing OR final scene `templateComponent !== "CTAEnding"`: **`-20`**.

### 7. `evidenceGrounding` *(92 or 74)*
- **Criteria:** Are all claims strictly grounded in verified `implemented`/`beta` product evidence rather than roadmap items or invented claims?
- **Deterministic Check:**
  - At least one non-roadmap feature keyword from `report.coreFunctionality` appears directly in scene copy -> **`92`**; otherwise -> **`74`** (and recommend naming a verified feature directly in scene copy).

---

## 2. Overall Score & Verdict Thresholds

- **`overallScore` Formula:** Equal arithmetic mean of all 7 dimension scores, rounded to nearest integer:
  ```
  overallScore = round((hookStrength + productClarity + visualVariety + pacing + brandConsistency + ctaEffectiveness + evidenceGrounding) / 7)
  ```
- **Verdict Thresholds (Exact Source Logic):**
  - `overallScore >= 82` -> **`"launch-ready"`**
  - `65 <= overallScore < 82` -> **`"needs-polish"`**
  - `overallScore < 65` -> **`"weak"`**

---

## 3. Mandatory Pre-Delivery Polish Loop

If `verdict` is `"needs-polish"` or `"weak"` (i.e., `overallScore < 82`) or any issue is detected:
1. Identify the specific weak scene(s) from `issues[]`.
2. Regenerate only those affected scenes using Single-Scene Regeneration rules (preserving timeline duration and fixing word density, clichés, missing UI showcase, duplicate consecutive templates, or weak CTA).
3. Re-score all 7 dimensions and report the final verified `QualityReport` JSON alongside any edits made.

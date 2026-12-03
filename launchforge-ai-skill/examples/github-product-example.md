# Worked Example 1: GitHub Repository Product (`acme/pulsestack`)

*Grounded in LaunchForge test fixtures (`tests/github-and-ai.test.ts`, `tests/ai-pipeline.test.ts`).*

## Inputs Provided
- **GitHub URL:** `https://github.com/acme/pulsestack` (with `homepage: https://pulsestack.dev`)
- **Observed Evidence:**
  - `manifestSummary`: `pulsestack@1.2.0`, dependencies `["next", "pg", "zod", "opentelemetry"]`, scripts `["dev", "build"]`.
  - `implementedPaths`: `src/app/api/ingest/route.ts`, `src/lib/correlate.ts`.
  - `README` bullets (implemented): `"Real-time latency correlation"`, `"OpenTelemetry ingest"`, `"Automated Slack root-cause summaries"`.
  - `README ## Roadmap` unchecked items (`- [ ]`): `"Mobile alerting app"`.

---

## Step 1: Product Intelligence Summary (`product-intelligence.json`)

```json
{
  "productName": "PulseStack",
  "tagline": "OpenTelemetry incident correlation for TypeScript services",
  "productOverview": "PulseStack is a TypeScript observability platform powered by Next.js, PostgreSQL, Zod, and OpenTelemetry that correlates releases and latency anomalies in real time.",
  "problemStatement": "Engineers waste critical minutes stitching together traces, deploy logs, and Slack threads manually during production latency incidents.",
  "targetAudience": "TypeScript backend engineers, SREs, and technical founders operating production services",
  "primaryTargetCustomer": "TypeScript engineers & SRE teams",
  "mostCompellingFeature": "Real-Time Latency & Commit Correlation",
  "buyerPersonas": [
    {
      "role": "Lead SRE / Platform Engineer",
      "painPoint": "Manual root-cause triage across fragmented logs during incidents",
      "desiredOutcome": "Pinpoint the regressing release within seconds"
    }
  ],
  "coreFunctionality": [
    {
      "feature": "Real-time latency correlation",
      "description": "Correlates trace spans and release commits via src/lib/correlate.ts.",
      "evidence": "README & src/lib/correlate.ts",
      "status": "implemented"
    },
    {
      "feature": "OpenTelemetry ingest",
      "description": "Accepts telemetry streams at src/app/api/ingest/route.ts.",
      "evidence": "README & src/app/api/ingest/route.ts",
      "status": "implemented"
    },
    {
      "feature": "Automated Slack root-cause summaries",
      "description": "Dispatches concise incident diagnostics directly to Slack.",
      "evidence": "README (acme/pulsestack)",
      "status": "implemented"
    },
    {
      "feature": "Mobile pager alerting app",
      "description": "Planned mobile alerting application listed on README roadmap checklist.",
      "evidence": "README ## Roadmap (- [ ] Mobile alerting app)",
      "status": "roadmap"
    }
  ],
  "uniqueSellingProposition": "Correlate OpenTelemetry latency spikes back to the exact commit automatically.",
  "differentiators": [
    "Native TypeScript + Next.js + PostgreSQL stack",
    "Direct OpenTelemetry ingestion endpoint (src/app/api/ingest/route.ts)"
  ],
  "brandIdentity": {
    "tone": "technical",
    "visualAesthetic": "High-contrast dark developer telemetry studio",
    "primaryColor": "#7C5CFF",
    "secondaryColor": "#3B82F6",
    "keywords": ["PulseStack", "OpenTelemetry", "TypeScript", "Observability"]
  },
  "mainConversionObjective": "Inspect repository or launch trial at pulsestack.dev",
  "recommendedMarketingAngles": [
    {
      "angle": "Speed & Commit Attribution",
      "hook": "Stop digging through logs to find the breaking commit.",
      "idealChannel": "LinkedIn & Product Hunt"
    }
  ],
  "roadmapVsImplementedNotes": "Excluded 1 unchecked roadmap item ('Mobile pager alerting app') from ad claims; anchored campaign strictly in 3 verified implemented features."
}
```

---

## Step 2: Auto-Selected Creative Direction & Storyboard (`storyboard.json`)

- **Auto Selection:** `visualStyle: "modern-saas"` (default for `technical` SaaS tone), `recommendedConceptKey: "problem-solution"` (`problemStatement > 80 chars` and not `cinematic`), `aspectRatio: "16:9"`, `durationSec: 20`, `fps: 30`.

```json
{
  "autoSelection": {
    "recommendedConceptKey": "problem-solution",
    "visualStyle": "modern-saas",
    "aspectRatio": "16:9",
    "durationSec": 20,
    "fps": 30
  },
  "concept": {
    "conceptKey": "problem-solution",
    "title": "End Incident Guesswork with PulseStack",
    "rationale": "Opens on manual log triage friction before demonstrating PulseStack's verified OpenTelemetry correlation workflow.",
    "targetAudience": "TypeScript engineers & SRE teams",
    "hook": "Still digging through logs during every latency spike?",
    "script": "0-3s: Still digging through logs during every latency spike? 3-7s: Meet PulseStack — OpenTelemetry incident correlation built for TypeScript. 7-13s: Stream OpenTelemetry data and correlate latency directly to commits in real time. 13-17s: Automated Slack summaries alert your team with clear root cause. 17-20s: Ship faster with PulseStack.",
    "visualDirection": "Midnight glassmorphism (#090D16) with #7C5CFF/#3B82F6 halos, crisp telemetry cards, and whip-slide product reveal.",
    "cta": "Explore PulseStack",
    "estimatedDurationSec": 20
  },
  "title": "End Incident Guesswork with PulseStack (20s)",
  "audioMix": {
    "voiceStyle": "confident technical",
    "voiceVolume": 1.0,
    "musicMood": "energetic-synth",
    "musicTempo": "medium",
    "musicVolume": 0.24,
    "musicFadeInSec": 0.8,
    "musicFadeOutSec": 1.5
  },
  "scenes": [
    {
      "sceneNumber": 1,
      "startSec": 0,
      "durationSec": 3,
      "narration": "Still hunting breaking commits through raw logs?",
      "onScreenText": "Stop Guessing Incident Causes",
      "subText": "OpenTelemetry • TypeScript • Observability",
      "visualDescription": "Dark midnight studio canvas (#090D16) with staggered word reveal and glowing gradient underline.",
      "backgroundStyle": "charcoal-glow",
      "animationType": "spring-up",
      "transitionType": "crossfade",
      "templateComponent": "TextAnimation",
      "assetRefs": []
    },
    {
      "sceneNumber": 2,
      "startSec": 3,
      "durationSec": 4,
      "narration": "Meet PulseStack. OpenTelemetry incident correlation for TypeScript.",
      "onScreenText": "PulseStack",
      "subText": "OpenTelemetry incident correlation for TypeScript services",
      "visualDescription": "Centered monogram reveal inside rotating conic violet/blue halo.",
      "backgroundStyle": "violet-nebula",
      "animationType": "fade-scale",
      "transitionType": "iris-reveal",
      "templateComponent": "LogoReveal",
      "assetRefs": []
    },
    {
      "sceneNumber": 3,
      "startSec": 7,
      "durationSec": 6,
      "narration": "Ingest OpenTelemetry traces and pinpoint real-time latency regressions in seconds.",
      "onScreenText": "Trace Latency to Exact Commits",
      "subText": "Real-time latency correlation & OpenTelemetry ingest",
      "visualDescription": "Browser window showcase framing trace correlation workflow cards (no live screenshot provided; render 3 verified workflow cards).",
      "backgroundStyle": "grid-depth",
      "animationType": "kinetic-zoom",
      "transitionType": "whip-slide",
      "templateComponent": "DashboardShowcase",
      "assetRefs": []
    },
    {
      "sceneNumber": 4,
      "startSec": 13,
      "durationSec": 4,
      "narration": "Get automated Slack root-cause summaries from day one.",
      "onScreenText": "Ship Without Alert Fatigue",
      "subText": "Real-time correlation | OpenTelemetry ingest | Slack root-cause summaries",
      "visualDescription": "Three staggered glassmorphism cards highlighting verified backend capabilities.",
      "backgroundStyle": "blue-pulse",
      "animationType": "stagger-cards",
      "transitionType": "zoom-cut",
      "templateComponent": "FeatureHighlight",
      "assetRefs": []
    },
    {
      "sceneNumber": 5,
      "startSec": 17,
      "durationSec": 3,
      "narration": "Explore PulseStack today.",
      "onScreenText": "Explore PulseStack",
      "subText": "pulsestack.dev",
      "visualDescription": "Pulsing #7C5CFF to #3B82F6 CTA pill with specular sweep.",
      "backgroundStyle": "charcoal-glow",
      "animationType": "glow-pulse",
      "transitionType": "crossfade",
      "templateComponent": "CTAEnding",
      "assetRefs": []
    }
  ]
}
```

---

## Step 3: 7-Dimension Quality Report (`quality-report.json`)

```json
{
  "hookStrength": 82,
  "productClarity": 90,
  "visualVariety": 90,
  "pacing": 88,
  "brandConsistency": 88,
  "ctaEffectiveness": 84,
  "evidenceGrounding": 92,
  "overallScore": 88,
  "verdict": "launch-ready",
  "issues": [],
  "recommendations": [
    "Attach a live screenshot of the PulseStack dashboard to Scene 3 if captured via Browser tool before rendering."
  ],
  "evaluatedBy": "launchforge-7d-rubric-v2"
}
```

---

## Step 4: Campaign Copy (`campaign-copy.json`) & Honest Production Status

```json
{
  "alternativeHooks": [
    "Still digging through traces by hand when latency spikes hit?",
    "Correlate OpenTelemetry latency regressions directly to the commit in seconds.",
    "PulseStack: OpenTelemetry incident correlation for TypeScript services."
  ],
  "instagramCaption": "OpenTelemetry incident correlation for TypeScript services.\n\nFind the regressing commit without sifting through disconnected logs. Built on Next.js, PostgreSQL, and OpenTelemetry.\n\nExplore PulseStack at pulsestack.dev\n\n#PulseStack #OpenTelemetry #TypeScript #DevTools #Observability",
  "linkedinAnnouncement": "Meet PulseStack — OpenTelemetry incident correlation built for TypeScript services.\n\nThe challenge: Engineers lose valuable time piecing together traces and commits during production latency spikes.\n\nWhat is shipped today:\n• Real-time latency correlation across traces\n• Native OpenTelemetry ingestion endpoint\n• Automated Slack root-cause summaries\n\nBuilt for TypeScript engineers, SREs, and technical founders.\nExplore at pulsestack.dev",
  "youtubeTitle": "PulseStack Launch Film — OpenTelemetry Incident Correlation",
  "youtubeDescription": "PulseStack is a TypeScript observability platform that ingests OpenTelemetry streams and pinpoints latency regressions back to commits.\n\nKey Highlights:\n• Real-time latency correlation\n• OpenTelemetry ingest\n• Automated Slack root-cause summaries\n\nLearn more: https://pulsestack.dev",
  "productHuntTagline": "OpenTelemetry incident correlation for TypeScript services",
  "hashtags": ["#PulseStack", "#OpenTelemetry", "#TypeScript", "#DevTools", "#ProductLaunch"],
  "shortDescription": "PulseStack correlates OpenTelemetry latency spikes directly to commits and sends automated Slack root-cause summaries for TypeScript services.",
  "thumbnailSpec": {
    "aspectRatio": "16:9",
    "resolution": "1920x1080",
    "headline": "PulseStack — OpenTelemetry Incident Correlation",
    "primaryColor": "#7C5CFF",
    "secondaryColor": "#3B82F6"
  }
}
```

- **Production Status Note (Honest Output Policy):** This worked example delivers complete verified intelligence, auto-selected creative direction, a 20s 16:9 storyboard, quality evaluation (`88/100`), campaign copy, and scene production directions. **No rendered `.mp4` binary was compiled** here because no Video Assembly tool was invoked; run Voice/Music/Image/Video Assembly tools in an active Agensi session (or LaunchForge's Remotion worker) to output final media files.

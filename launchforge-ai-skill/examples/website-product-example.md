# Worked Example 2: Public Website Product (`SWR` — `https://swr.vercel.app`)

*Grounded in LaunchForge website analysis & Phase 2 fixtures (`tests/phase2-quality.test.ts`).*

## Inputs Provided
- **Website URL:** `https://swr.vercel.app`
- **Public Evidence Gathered:**
  - Title / Hero: `"SWR — React Hooks for Data Fetching"`
  - Features verified on public site & docs: Stale-while-revalidate HTTP cache invalidation (`RFC 5861`), automatic focus & network revalidation, optimistic UI mutations, built-in TypeScript support.
  - Brand identity: Crisp minimal monochrome/light engineering documentation aesthetic + clean purple/blue accent accents.

---

## Step 1: Product Intelligence Summary (`product-intelligence.json`)

```json
{
  "productName": "SWR",
  "tagline": "React Hooks for remote data fetching",
  "productOverview": "SWR is a lightweight React Hooks library engineered for stale-while-revalidate caching, automatic focus/network revalidation, and optimistic UI updates.",
  "problemStatement": "Managing fetch loading states, stale caches, and tab-sync race conditions adds repetitive boilerplate to React applications.",
  "targetAudience": "React and Next.js frontend engineers building responsive web interfaces",
  "primaryTargetCustomer": "React & Next.js frontend engineers",
  "mostCompellingFeature": "Stale-While-Revalidate Caching",
  "buyerPersonas": [
    {
      "role": "Frontend Application Engineer",
      "painPoint": "Manual cache invalidation and repetitive loading-state boilerplate",
      "desiredOutcome": "Instant UI renders backed by automatic background revalidation"
    }
  ],
  "coreFunctionality": [
    {
      "feature": "Stale-While-Revalidate Caching",
      "description": "Serves cached data immediately while revalidating fresh updates in the background.",
      "evidence": "Public homepage hero & docs (swr.vercel.app)",
      "status": "implemented"
    },
    {
      "feature": "Focus & Network Revalidation",
      "description": "Automatically refreshes stale data when a user refocuses the window or reconnects.",
      "evidence": "Public feature overview (swr.vercel.app)",
      "status": "implemented"
    },
    {
      "feature": "Optimistic UI Mutations",
      "description": "Applies local cache updates instantaneously during server mutations.",
      "evidence": "Docs — Mutation guide (swr.vercel.app/docs/mutation)",
      "status": "implemented"
    }
  ],
  "uniqueSellingProposition": "Fast, lightweight React data fetching with automatic cache revalidation.",
  "differentiators": [
    "Instant cache-first UI response",
    "Focus, interval, and reconnect revalidation built in"
  ],
  "brandIdentity": {
    "tone": "minimal",
    "visualAesthetic": "Clean architectural Swiss studio grid with razor-sharp ink typography",
    "primaryColor": "#7C5CFF",
    "secondaryColor": "#3B82F6",
    "keywords": ["React", "Hooks", "SWR", "TypeScript"]
  },
  "mainConversionObjective": "Install via npm install swr and explore documentation at swr.vercel.app",
  "recommendedMarketingAngles": [
    {
      "angle": "Zero-Boilerplate Cache Sync",
      "hook": "Stop managing React fetch states by hand.",
      "idealChannel": "YouTube Shorts & X"
    }
  ],
  "roadmapVsImplementedNotes": "All listed capabilities are documented as production features on swr.vercel.app."
}
```

---

## Step 2: Auto-Selected Creative Direction & Storyboard (`storyboard.json`)

- **Auto Selection:** `visualStyle: "minimal-premium"` (triggered by `tone: "minimal"`), `recommendedConceptKey: "cinematic-launch"` (concise thesis), `aspectRatio: "16:9"`, `durationSec: 20`, `fps: 30`.

```json
{
  "autoSelection": {
    "recommendedConceptKey": "cinematic-launch",
    "visualStyle": "minimal-premium",
    "aspectRatio": "16:9",
    "durationSec": 20,
    "fps": 30
  },
  "concept": {
    "conceptKey": "cinematic-launch",
    "title": "SWR: Instant React Data Fetching",
    "rationale": "Clean Swiss editorial presentation pairing real product website screenshots with concise technical proof.",
    "targetAudience": "React and Next.js frontend engineers",
    "hook": "Stop managing React fetch states by hand.",
    "script": "0-3s: Stop managing React fetch states by hand. 3-7s: Meet SWR — lightweight React Hooks for data fetching. 7-13s: Stale-while-revalidate caching keeps your UI fast while syncing updates automatically. 13-17s: Focus refresh, network recovery, and optimistic mutations built in. 17-20s: Start building with swr.vercel.app.",
    "visualDirection": "Warm alabaster canvas (#F6F5F0), Swiss grid, sharp slate ink (#0F172A), desktop browser capture with subtle Ken Burns pan.",
    "cta": "npm install swr",
    "estimatedDurationSec": 20
  },
  "title": "SWR: Instant React Data Fetching (20s)",
  "audioMix": {
    "voiceStyle": "natural editorial",
    "voiceVolume": 1.0,
    "musicMood": "minimal-pulse",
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
      "narration": "Stop writing manual fetch boilerplate.",
      "onScreenText": "Instant React Data Sync",
      "subText": "React Hooks • Caching • Revalidation",
      "visualDescription": "Warm alabaster Swiss canvas (#F6F5F0) with crisp staggered ink words and accent underline.",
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
      "narration": "Meet SWR. Built for fast React apps.",
      "onScreenText": "SWR",
      "subText": "React Hooks for remote data fetching",
      "visualDescription": "Elevated light card emblem displaying SWR monogram with subtle specular sheen.",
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
      "narration": "Stale-While-Revalidate Caching keeps every UI update responsive.",
      "onScreenText": "Cache First. Always Fresh.",
      "subText": "Stale-While-Revalidate Caching & focus sync",
      "visualDescription": "Browser window showcase displaying public desktop capture of swr.vercel.app (attach captured screenshot if Browser tool is available) with gentle 1.0->1.04 Ken Burns pan and pointer highlight.",
      "backgroundStyle": "grid-depth",
      "animationType": "kinetic-zoom",
      "transitionType": "whip-slide",
      "templateComponent": "DashboardShowcase",
      "assetRefs": ["screenshot-swr-desktop"]
    },
    {
      "sceneNumber": 4,
      "startSec": 13,
      "durationSec": 4,
      "narration": "Focus refresh and optimistic mutations work right out of the box.",
      "onScreenText": "Built for Modern React",
      "subText": "SWR Caching | Focus Revalidation | Optimistic Mutations",
      "visualDescription": "Three crisp white surface cards (#FFFFFF) on Swiss grid aligned evenly in 3 columns.",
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
      "narration": "Install SWR today at swr.vercel.app.",
      "onScreenText": "npm install swr",
      "subText": "swr.vercel.app",
      "visualDescription": "Centered closing CTA lockup with vibrant gradient pill.",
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
    "If no Browser tool is available in session, supply a real screenshot of swr.vercel.app or swap Scene 3 to verified feature cards."
  ],
  "evaluatedBy": "launchforge-7d-rubric-v2"
}
```

---

## Step 4: Campaign Copy (`campaign-copy.json`) & Honest Production Status

```json
{
  "alternativeHooks": [
    "Stop managing React fetch loading states and stale caches by hand.",
    "Serve cached data instantaneously while SWR revalidates fresh updates silently.",
    "SWR: Lightweight React Hooks for fast, reliable remote data fetching."
  ],
  "instagramCaption": "React Hooks for remote data fetching.\n\nServe instant cache-first UI updates backed by automatic focus and network revalidation.\n\nExplore docs at swr.vercel.app\n\n#SWR #ReactJS #NextJS #FrontendDev #WebDev",
  "linkedinAnnouncement": "Building faster React UIs shouldn't require writing manual cache invalidation logic.\n\nSWR brings stale-while-revalidate data fetching directly to React components:\n• Stale-While-Revalidate Caching for instant UI response\n• Automatic focus and network recovery revalidation\n• Built-in optimistic UI mutations\n\nBuilt for React and Next.js engineering teams.\nDocs: https://swr.vercel.app",
  "youtubeTitle": "SWR — React Hooks for Fast Remote Data Fetching",
  "youtubeDescription": "SWR is a React Hooks library for stale-while-revalidate caching, focus revalidation, and optimistic mutations.\n\nKey Highlights:\n• Stale-While-Revalidate Caching\n• Focus & Network Revalidation\n• Optimistic UI Mutations\n\nLearn more: https://swr.vercel.app",
  "productHuntTagline": "React Hooks library for fast cache-first data fetching",
  "hashtags": ["#SWR", "#ReactJS", "#NextJS", "#Frontend", "#TypeScript"],
  "shortDescription": "SWR provides React Hooks for stale-while-revalidate caching, automatic focus/network revalidation, and optimistic mutations.",
  "thumbnailSpec": {
    "aspectRatio": "16:9",
    "resolution": "1920x1080",
    "headline": "SWR — Instant React Data Fetching",
    "primaryColor": "#7C5CFF",
    "secondaryColor": "#3B82F6"
  }
}
```

- **Production Status Note (Honest Output Policy):** Without an active Browser screenshot capture or Video Assembly tool in this static example, Scene 3 specifies where a real public website capture attaches (`screenshot-swr-desktop`), and **no rendered MP4 binary is claimed as generated**.

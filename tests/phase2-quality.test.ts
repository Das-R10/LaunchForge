import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { VISUAL_STYLE_THEMES, getVisualStyleTheme } from "@/remotion/styles";
import {
  evaluateCreativeQuality,
  regenerateSingleScene,
} from "@/lib/ai/engine";
import {
  generateImageAsset,
  generateVoiceoverAsset,
  ProviderExecutionError,
} from "@/lib/providers/media-adapters";
import {
  claimNextQueuedJob,
  recoverStaleRenderJobs,
} from "@/lib/worker/render-worker";
import { createOrEnsureUser } from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";
import type { ProductIntelligenceReport, StoryboardSceneInput } from "@/lib/types";

const sampleReport: ProductIntelligenceReport = {
  productName: "SWR",
  tagline: "React Hooks for remote data fetching",
  productOverview: "Lightweight React Hooks library for caching, revalidation, and real-time UI sync.",
  problemStatement: "Manual fetch state, stale caches, and race conditions slow down React apps.",
  targetAudience: "React & Next.js frontend engineers",
  buyerPersonas: [
    {
      role: "Frontend Engineer",
      painPoint: "Boilerplate loading/error state and stale UI",
      desiredOutcome: "Instant UI with automatic background revalidation",
    },
  ],
  coreFunctionality: [
    {
      feature: "Stale-While-Revalidate Caching",
      description: "Returns cached data first then fetches fresh updates.",
      evidence: "README (vercel/swr)",
      status: "implemented",
    },
    {
      feature: "Focus & Network Revalidation",
      description: "Automatically refreshes data when tab regains focus.",
      evidence: "src/use-swr.ts",
      status: "implemented",
    },
    {
      feature: "Optimistic UI Mutations",
      description: "Update local cache immediately while mutating server state.",
      evidence: "src/mutation.ts",
      status: "implemented",
    },
  ],
  uniqueSellingProposition: "Fast, lightweight React data fetching with built-in cache revalidation.",
  differentiators: ["Zero dependencies", "Built-in focus revalidation"],
  brandIdentity: {
    tone: "technical",
    visualAesthetic: "Clean dark engineering studio",
    primaryColor: "#7C5CFF",
    secondaryColor: "#3B82F6",
    keywords: ["React", "Hooks", "SWR", "TypeScript"],
  },
  mainConversionObjective: "Install swr via npm and explore docs at swr.vercel.app",
  recommendedMarketingAngles: [
    {
      angle: "Instant Cache",
      hook: "Stop managing fetch loading states by hand.",
      idealChannel: "YouTube Shorts",
    },
  ],
};

const sampleScenes: StoryboardSceneInput[] = [
  {
    sceneNumber: 1,
    startSec: 0,
    durationSec: 3,
    narration: "Stop managing React fetch states by hand.",
    onScreenText: "Instant Data Sync",
    subText: "React Hooks for Data Fetching",
    visualDescription: "Kinetic headline",
    backgroundStyle: "charcoal-glow",
    animationType: "spring-up",
    transitionType: "crossfade",
    templateComponent: "TextAnimation",
    assetRefs: [],
  },
  {
    sceneNumber: 2,
    startSec: 3,
    durationSec: 4,
    narration: "Meet SWR — fast, lightweight caching and revalidation.",
    onScreenText: "SWR",
    subText: "Stale-While-Revalidate",
    visualDescription: "Logo reveal",
    backgroundStyle: "violet-nebula",
    animationType: "fade-scale",
    transitionType: "iris-reveal",
    templateComponent: "LogoReveal",
    assetRefs: [],
  },
  {
    sceneNumber: 3,
    startSec: 7,
    durationSec: 6,
    narration: "Stale-While-Revalidate Caching keeps your UI responsive automatically.",
    onScreenText: "Live UI Revalidation",
    subText: "Automatic cache & focus refresh",
    visualDescription: "Dashboard screenshot",
    backgroundStyle: "grid-depth",
    animationType: "kinetic-zoom",
    transitionType: "whip-slide",
    templateComponent: "DashboardShowcase",
    assetRefs: [],
  },
  {
    sceneNumber: 4,
    startSec: 13,
    durationSec: 4,
    narration: "Optimistic mutations and zero dependencies.",
    onScreenText: "Built for Modern React",
    subText: "Caching | Revalidation | Mutations",
    visualDescription: "Feature cards",
    backgroundStyle: "blue-pulse",
    animationType: "stagger-cards",
    transitionType: "zoom-cut",
    templateComponent: "FeatureHighlight",
    assetRefs: [],
  },
  {
    sceneNumber: 5,
    startSec: 17,
    durationSec: 3,
    narration: "Install SWR today.",
    onScreenText: "npm install swr",
    subText: "swr.vercel.app",
    visualDescription: "CTA",
    backgroundStyle: "charcoal-glow",
    animationType: "glow-pulse",
    transitionType: "crossfade",
    templateComponent: "CTAEnding",
    assetRefs: [],
  },
];

describe("Phase 2 — Creative Styles, Quality Checker, Providers & Worker Recovery", () => {
  it("provides 5 genuinely distinct Remotion visual styles", () => {
    const keys = Object.keys(VISUAL_STYLE_THEMES);
    expect(keys).toEqual([
      "cinematic-dark",
      "minimal-premium",
      "modern-saas",
      "high-energy-startup",
      "corporate-enterprise",
    ]);
    expect(getVisualStyleTheme("minimal-premium").isLight).toBe(true);
    expect(getVisualStyleTheme("cinematic-dark").isLight).toBe(false);
    expect(getVisualStyleTheme("high-energy-startup").headlineTransform).toBe(
      "uppercase"
    );
  });

  it("evaluates storyboard quality across 7 dimensions and regenerates single scenes", async () => {
    const quality = await evaluateCreativeQuality({
      report: sampleReport,
      scenes: sampleScenes,
      visualStyle: "modern-saas",
    });
    expect(quality.overallScore).toBeGreaterThanOrEqual(75);
    expect(quality.verdict).toBe("launch-ready");

    const badScenes = sampleScenes.map((s) => ({
      ...s,
      onScreenText: "Unlock the power of next level synergy across every team workflow",
      templateComponent: "TextAnimation" as const,
    }));
    const badQuality = await evaluateCreativeQuality({
      report: sampleReport,
      scenes: badScenes,
    });
    expect(badQuality.issues.length).toBeGreaterThan(0);
    expect(badQuality.overallScore).toBeLessThan(quality.overallScore);

    const regen = await regenerateSingleScene({
      report: sampleReport,
      targetScene: sampleScenes[2],
      allScenes: sampleScenes,
      instruction: "Focus on Optimistic UI Mutations",
    });
    expect(regen.scene.sceneNumber).toBe(3);
    expect(regen.scene.durationSec).toBe(6);
  });

  it("never silently substitutes fallback when a configured/explicit premium provider is unavailable", async () => {
    await expect(
      generateImageAsset({
        projectId: "test-proj",
        kind: "image",
        prompt: "Test",
        aspectRatio: "16:9",
        providerPreference: "openai",
      })
    ).rejects.toBeInstanceOf(ProviderExecutionError);

    await expect(
      generateVoiceoverAsset({
        projectId: "test-proj",
        text: "Hello",
        providerPreference: "elevenlabs",
      })
    ).rejects.toBeInstanceOf(ProviderExecutionError);
  });

  it("claims queued jobs atomically and recovers stale crashed worker jobs", async () => {
    const user = await createOrEnsureUser({
      email: `worker-${crypto.randomUUID().slice(0, 8)}@launchforge.dev`,
      name: "Worker Tester",
      password: "Password123!",
    });
    const projectId = crypto.randomUUID();
    const storyboardId = crypto.randomUUID();
    const jobId = crypto.randomUUID();

    await dbQuery(
      `INSERT INTO projects (id, user_id, name, status, source_types)
       VALUES ($1, $2, 'Worker Recovery Test', 'rendering', '["manual"]'::jsonb)`,
      [projectId, user.id]
    );
    await dbQuery(
      `INSERT INTO storyboards (id, project_id, user_id, title)
       VALUES ($1, $2, $3, 'Test SB')`,
      [storyboardId, projectId, user.id]
    );
    await dbQuery(
      `INSERT INTO render_jobs (id, project_id, storyboard_id, user_id, status, attempt, max_attempts, worker_id, heartbeat_at)
       VALUES ($1, $2, $3, $4, 'processing', 1, 3, 'crashed-worker', NOW() - INTERVAL '300 seconds')`,
      [jobId, projectId, storyboardId, user.id]
    );

    const recovered = await recoverStaleRenderJobs(90);
    expect(recovered).toBeGreaterThanOrEqual(1);

    const afterRecover = await dbQueryOne<{ status: string; attempt: number }>(
      `SELECT status, attempt FROM render_jobs WHERE id = $1`,
      [jobId]
    );
    expect(afterRecover?.status).toBe("queued");
    expect(afterRecover?.attempt).toBe(2);

    const claimed = await claimNextQueuedJob("healthy-worker-1");
    expect(claimed).toBe(jobId);

    const afterClaim = await dbQueryOne<{ status: string; worker_id: string }>(
      `SELECT status, worker_id FROM render_jobs WHERE id = $1`,
      [jobId]
    );
    expect(afterClaim?.status).toBe("processing");
    expect(afterClaim?.worker_id).toBe("healthy-worker-1");
  });
});

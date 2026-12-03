import OpenAI from "openai";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { wrapUntrustedEvidence } from "@/lib/security/sanitize";
import type { GithubEvidence } from "@/lib/ingest/github";
import type { WebsiteEvidence } from "@/lib/ingest/website";
import {
  type BrandKit,
  type CampaignCopyOutput,
  CampaignCopyOutputSchema,
  type CreativeConceptInput,
  CreativeConceptsBundleSchema,
  type CreativeQualityReport,
  CreativeQualityReportSchema,
  type ManualProductInput,
  type ProductIntelligenceReport,
  ProductIntelligenceReportSchema,
  type StoryboardSceneInput,
  StoryboardSceneInputSchema,
  StoryboardOutputSchema,
} from "@/lib/types";
import {
  CAMPAIGN_SYSTEM_PROMPT,
  CONCEPTS_SYSTEM_PROMPT,
  INTELLIGENCE_SYSTEM_PROMPT,
  PROMPT_VERSIONS,
  QUALITY_CHECKER_SYSTEM_PROMPT,
  SINGLE_SCENE_SYSTEM_PROMPT,
  STORYBOARD_SYSTEM_PROMPT,
} from "./prompts/versions";

export interface CombinedEvidenceBundle {
  projectName: string;
  github?: GithubEvidence | null;
  website?: WebsiteEvidence | null;
  manual?: ManualProductInput | null;
  brandKit?: BrandKit | null;
}

function extractJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

async function callStructuredOpenAI<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  operation: string;
}): Promise<{ data: T; modelUsed: string; costUsd: number } | null> {
  const env = getServerEnv();
  if (!env.openaiApiKey) {
    return null;
  }

  const client = new OpenAI({
    apiKey: env.openaiApiKey,
    baseURL: env.openaiBaseUrl,
    timeout: 45_000,
    maxRetries: 2,
  });

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model: env.openaiModel,
        temperature: 0.35,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: params.systemPrompt },
          { role: "user", content: params.userPrompt },
        ],
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error("Empty OpenAI completion content");
      }
      const parsedJson = extractJsonBlock(content);
      const validated = params.schema.parse(parsedJson);
      const promptTokens = completion.usage?.prompt_tokens ?? 0;
      const completionTokens = completion.usage?.completion_tokens ?? 0;
      const costUsd = Number(
        ((promptTokens * 0.00015 + completionTokens * 0.0006) / 1000).toFixed(6)
      );
      return { data: validated, modelUsed: env.openaiModel, costUsd };
    } catch (err) {
      logger.warn("OpenAI structured output attempt failed", {
        operation: params.operation,
        attempt,
        error: String(err),
      });
    }
  }

  return null;
}

function buildEvidenceText(bundle: CombinedEvidenceBundle): string {
  const parts: string[] = [];
  parts.push(`Project Name: ${bundle.projectName}`);

  if (bundle.manual) {
    parts.push(wrapUntrustedEvidence("manual_input", JSON.stringify(bundle.manual, null, 2)));
  }

  if (bundle.github) {
    parts.push(
      wrapUntrustedEvidence(
        `github:${bundle.github.fullName}`,
        JSON.stringify(
          {
            fullName: bundle.github.fullName,
            description: bundle.github.description,
            topics: bundle.github.topics,
            primaryLanguage: bundle.github.primaryLanguage,
            languages: bundle.github.languages,
            stars: bundle.github.stars,
            manifest: bundle.github.manifestSummary,
            implementedPaths: bundle.github.implementedPaths.slice(0, 40),
            roadmapHints: bundle.github.roadmapHints,
            readmeExcerpt: bundle.github.readmeExcerpt.slice(0, 5000),
            keySourceSnippets: bundle.github.keySourceSnippets.slice(0, 4),
          },
          null,
          2
        )
      )
    );
  }

  if (bundle.website) {
    parts.push(
      wrapUntrustedEvidence(
        `website:${bundle.website.finalUrl}`,
        JSON.stringify(
          {
            title: bundle.website.title,
            description: bundle.website.description,
            headings: bundle.website.headings,
            featureSignals: bundle.website.featureSignals,
            pricingSignals: bundle.website.pricingSignals,
            brandColors: bundle.website.brandColors,
            bodyExcerpt: bundle.website.bodyExcerpt.slice(0, 4500),
          },
          null,
          2
        )
      )
    );
  }

  return parts.join("\n\n");
}

function extractReadmeBullets(readme: string): string[] {
  const lines = readme.split("\n");
  const bullets: string[] = [];
  for (const line of lines) {
    const m = line.match(/^\s*[-*]\s+(.{8,140})$/);
    if (m && !/\[\s\]/.test(line)) {
      const clean = m[1].replace(/[*`[\]]/g, "").trim();
      if (clean.length > 8 && bullets.length < 10) {
        bullets.push(clean);
      }
    }
  }
  return bullets;
}

function deterministicIntelligenceFallback(
  bundle: CombinedEvidenceBundle
): ProductIntelligenceReport {
  const gh = bundle.github;
  const web = bundle.website;
  const man = bundle.manual;

  const productName =
    man?.productName ||
    gh?.manifestSummary.name ||
    gh?.repo ||
    web?.title?.split(/[|\-–:]/)[0]?.trim() ||
    bundle.projectName;

  const rawDesc =
    man?.problemSolved ||
    gh?.description ||
    web?.description ||
    gh?.manifestSummary.description ||
    `${productName} streamlines modern software workflows using ${gh?.primaryLanguage || "cloud-native"} architecture.`;

  const tagline =
    web?.headings[0] ||
    gh?.description ||
    man?.usp ||
    `${productName} — Built for fast, reliable teams.`;

  const coreFeatures: ProductIntelligenceReport["coreFunctionality"] = [];

  if (man?.keyFeatures?.length) {
    for (const feat of man.keyFeatures.slice(0, 5)) {
      coreFeatures.push({
        feature: feat.slice(0, 60),
        description: feat,
        evidence: "User manual product specification",
        status: "implemented",
      });
    }
  }

  if (gh) {
    const readmeBullets = extractReadmeBullets(gh.readmeExcerpt);
    for (const bullet of readmeBullets.slice(0, 4)) {
      const featureName = bullet
        .split(/:\s+|\s+[—-]\s+/)[0]
        .trim()
        .slice(0, 55);
      coreFeatures.push({
        feature: featureName,
        description: bullet,
        evidence: `README (${gh.fullName})`,
        status: "implemented",
      });
    }
    if (gh.implementedPaths.length > 0 && coreFeatures.length < 3) {
      coreFeatures.push({
        feature: `${gh.primaryLanguage || "Full-Stack"} Application Core`,
        description: `Verified implementation across ${gh.implementedPaths.length} source files including ${gh.implementedPaths.slice(0, 3).join(", ")}.`,
        evidence: `Repository file tree (${gh.fullName})`,
        status: "implemented",
      });
    }
    for (const rm of gh.roadmapHints.slice(0, 2)) {
      coreFeatures.push({
        feature: rm.slice(0, 55),
        description: rm,
        evidence: `README roadmap / checklist (${gh.fullName})`,
        status: "roadmap",
      });
    }
  }

  if (web) {
    for (const sig of web.featureSignals.slice(0, 4)) {
      if (coreFeatures.length < 7) {
        coreFeatures.push({
          feature: sig.split(/[.:]\s+|\s+[—-]\s+/)[0].trim().slice(0, 55),
          description: sig,
          evidence: `Crawled website (${web.finalUrl})`,
          status: "implemented",
        });
      }
    }
  }

  if (coreFeatures.length === 0) {
    coreFeatures.push({
      feature: `${productName} Core Platform`,
      description: rawDesc,
      evidence: "Submitted project metadata",
      status: "implemented",
    });
  }

  const primaryColor =
    bundle.brandKit?.primaryColor || web?.brandColors[0] || "#7C5CFF";
  const secondaryColor =
    bundle.brandKit?.secondaryColor || web?.brandColors[1] || "#3B82F6";

  const stackNote = gh?.manifestSummary.dependencies.length
    ? ` Powered by ${gh.manifestSummary.dependencies.slice(0, 5).join(", ")}.`
    : "";

  return {
    productName,
    tagline: tagline.slice(0, 120),
    productOverview: `${productName} is a ${man?.category || gh?.primaryLanguage || "software"} product designed to ${rawDesc.charAt(0).toLowerCase() + rawDesc.slice(1)}${stackNote}`,
    problemStatement:
      man?.problemSolved ||
      `Teams lose hours stitching together fragmented tools and manual workflows before reaching production quality.`,
    targetAudience:
      man?.targetAudience ||
      (gh
        ? `Developers, technical founders, and engineering teams working with ${gh.languages.slice(0, 3).join(", ") || "modern web stacks"}.`
        : "Product builders, founders, and SaaS operators."),
    buyerPersonas: [
      {
        role: "Technical Founder / Lead Engineer",
        painPoint: "Slow setup and fragmented tooling delaying launches",
        desiredOutcome: `Ship reliably with ${productName} in minutes`,
      },
      {
        role: "Product & Growth Lead",
        painPoint: "Hard to turn technical capabilities into measurable adoption",
        desiredOutcome: "Clear workflow leverage and repeatable execution",
      },
    ],
    coreFunctionality: coreFeatures,
    uniqueSellingProposition:
      man?.usp ||
      tagline ||
      `${productName} unifies core workflows into a verifiable, developer-ready experience.`,
    differentiators: [
      gh?.primaryLanguage
        ? `Built natively in ${gh.primaryLanguage} with ${gh.stars} GitHub stars`
        : "Purpose-built modern SaaS architecture",
      ...(gh?.topics.slice(0, 2).map((t) => `Focused ecosystem support for ${t}`) || [
        "Fast onboarding and zero-bloat UX",
      ]),
      web?.pricingSignals.length
        ? "Transparent publicly documented tiers"
        : "Production-focused developer ergonomics",
    ],
    brandIdentity: {
      tone: man?.tone || "cinematic",
      visualAesthetic: "Modern dark studio with crisp typography and luminous accents",
      primaryColor,
      secondaryColor,
      keywords: [
        productName,
        ...(gh?.topics.slice(0, 4) || []),
        gh?.primaryLanguage || "SaaS",
      ].filter(Boolean),
    },
    mainConversionObjective: `Drive qualified sign-ups and repository/product trials at ${web?.finalUrl || gh?.htmlUrl || man?.ctaUrl || productName}.`,
    mostCompellingFeature:
      coreFeatures.find((f) => f.status === "implemented")?.feature ||
      coreFeatures[0]?.feature ||
      `${productName} Core`,
    primaryTargetCustomer:
      man?.targetAudience ||
      (gh
        ? `${gh.primaryLanguage || "Software"} engineers and technical product leads`
        : "SaaS builders and engineering teams"),
    recommendedMarketingAngles: [
      {
        angle: "Speed & Automation",
        hook: `Stop building ${productName.toLowerCase()} workflows by hand.`,
        idealChannel: "LinkedIn & Product Hunt",
      },
      {
        angle: "Proof-First Engineering",
        hook: `See how ${productName} ships real results in seconds.`,
        idealChannel: "YouTube Shorts & X/Twitter",
      },
      {
        angle: "Problem -> Immediate Relief",
        hook: "Still wasting hours on manual setup?",
        idealChannel: "Instagram Reels & TikTok",
      },
    ],
    roadmapVsImplementedNotes: gh?.roadmapHints.length
      ? `Separated ${gh.roadmapHints.length} roadmap items from ${coreFeatures.filter((f) => f.status === "implemented").length} verified implemented features.`
      : "All listed features are grounded directly in submitted repository/site evidence.",
  };
}

export async function generateProductIntelligence(
  bundle: CombinedEvidenceBundle
): Promise<{
  report: ProductIntelligenceReport;
  modelUsed: string;
  promptVersion: string;
}> {
  const evidenceText = buildEvidenceText(bundle);
  const userPrompt = `Analyze the following product evidence and produce a ProductIntelligenceReport JSON object with keys:
productName, tagline, productOverview, problemStatement, targetAudience, buyerPersonas ([{role, painPoint, desiredOutcome}]), coreFunctionality ([{feature, description, evidence, status: "implemented"|"beta"|"roadmap"}]), uniqueSellingProposition, differentiators (string[]), brandIdentity ({tone, visualAesthetic, primaryColor, secondaryColor, keywords}), mainConversionObjective, recommendedMarketingAngles ([{angle, hook, idealChannel}]), roadmapVsImplementedNotes.

${evidenceText}`;

  const aiRes = await callStructuredOpenAI({
    systemPrompt: INTELLIGENCE_SYSTEM_PROMPT,
    userPrompt,
    schema: ProductIntelligenceReportSchema,
    operation: "generateProductIntelligence",
  });

  if (aiRes) {
    return {
      report: aiRes.data,
      modelUsed: aiRes.modelUsed,
      promptVersion: PROMPT_VERSIONS.intelligence,
    };
  }

  return {
    report: deterministicIntelligenceFallback(bundle),
    modelUsed: "local-deterministic-fallback",
    promptVersion: PROMPT_VERSIONS.intelligence,
  };
}

function deterministicConceptsFallback(
  report: ProductIntelligenceReport,
  durationSec = 20
): CreativeConceptInput[] {
  const implemented = report.coreFunctionality
    .filter((f) => f.status !== "roadmap")
    .slice(0, 3);
  const feat1 = implemented[0]?.feature || "Automated workflows";
  const feat2 = implemented[1]?.feature || "Real-time insights";
  const feat3 = implemented[2]?.feature || "Production deployment";

  return [
    {
      conceptKey: "cinematic-launch",
      title: `${report.productName}: The New Standard`,
      rationale:
        "Positions the product as a category-defining release with dramatic typography, high-contrast UI reveals, and authoritative pacing.",
      targetAudience: report.targetAudience,
      hook: `Meet ${report.productName}. Built for teams that ship.`,
      script: `0-3s: Every great launch starts with focus. 3-8s: Meet ${report.productName} — ${report.tagline}. 8-14s: From ${feat1} to ${feat2}, every workflow clicks into place. 14-20s: Ready to move faster? Start with ${report.productName} today.`,
      visualDirection: `Dark charcoal studio canvas with ${report.brandIdentity.primaryColor} volumetric glow, kinetic headline typography, and crisp framed UI reveals.`,
      cta: `Launch with ${report.productName}`,
      estimatedDurationSec: durationSec,
    },
    {
      conceptKey: "problem-solution",
      title: `End the Friction with ${report.productName}`,
      rationale:
        "Leads directly with the buyer's daily pain point before snapping cleanly into the verified product solution and outcome.",
      targetAudience: report.buyerPersonas[0]?.role || report.targetAudience,
      hook: "Still stitching fragmented tools together by hand?",
      script: `0-4s: ${report.problemStatement.slice(0, 90)} 4-9s: ${report.productName} replaces the chaos with one unified engine. 9-15s: Get ${feat1}, ${feat2}, and ${feat3} right out of the box. 15-20s: Ship your next release with ${report.productName}.`,
      visualDirection:
        "High-contrast problem callout shifting via whip-slide into calm, structured interface cards and metric highlights.",
      cta: `Try ${report.productName} Free`,
      estimatedDurationSec: durationSec,
    },
    {
      conceptKey: "fast-saas-showcase",
      title: `${report.productName} in ${durationSec} Seconds`,
      rationale:
        "High-energy product montage tailored for social feeds (Reels, Shorts, Product Hunt) showcasing real implemented capabilities.",
      targetAudience: "Builders, indie hackers & SaaS growth teams",
      hook: `3 reasons teams switch to ${report.productName}.`,
      script: `0-3s: Three capabilities that change your workflow. 3-7s: One — ${feat1}. 7-11s: Two — ${feat2}. 11-15s: Three — ${feat3}. 15-20s: Everything you need in one platform. Try ${report.productName}.`,
      visualDirection:
        "Snappy kinetic zoom cuts, staggered feature badges, glowing interface frames, and rhythmic beat-synced transitions.",
      cta: `Get Started at ${report.productName}`,
      estimatedDurationSec: durationSec,
    },
  ];
}

export async function generateCreativeConcepts(
  report: ProductIntelligenceReport,
  preferredDurationSec = 20
): Promise<{
  concepts: CreativeConceptInput[];
  modelUsed: string;
  promptVersion: string;
}> {
  const userPrompt = `Product Intelligence Report:
${JSON.stringify(report, null, 2)}

Target duration: ${preferredDurationSec} seconds.
Return JSON: { "concepts": [ ...3 concepts... ] } where each concept has:
conceptKey, title, rationale, targetAudience, hook, script, visualDirection, cta, estimatedDurationSec.`;

  const aiRes = await callStructuredOpenAI({
    systemPrompt: CONCEPTS_SYSTEM_PROMPT,
    userPrompt,
    schema: CreativeConceptsBundleSchema,
    operation: "generateCreativeConcepts",
  });

  if (aiRes) {
    return {
      concepts: aiRes.data.concepts,
      modelUsed: aiRes.modelUsed,
      promptVersion: PROMPT_VERSIONS.concepts,
    };
  }

  return {
    concepts: deterministicConceptsFallback(report, preferredDurationSec),
    modelUsed: "local-deterministic-fallback",
    promptVersion: PROMPT_VERSIONS.concepts,
  };
}

function normalizeSceneTimings(
  scenes: StoryboardSceneInput[],
  targetDurationSec: number
): StoryboardSceneInput[] {
  const total = scenes.reduce((acc, s) => acc + s.durationSec, 0);
  const scale = total > 0 ? targetDurationSec / total : 1;
  let cursor = 0;
  return scenes.map((scene, idx) => {
    const isLast = idx === scenes.length - 1;
    const dur = isLast
      ? Math.max(2, Number((targetDurationSec - cursor).toFixed(2)))
      : Math.max(2, Number((scene.durationSec * scale).toFixed(2)));
    const normalized: StoryboardSceneInput = {
      ...scene,
      sceneNumber: idx + 1,
      startSec: Number(cursor.toFixed(2)),
      durationSec: dur,
    };
    cursor += dur;
    return normalized;
  });
}

function deterministicStoryboardFallback(
  report: ProductIntelligenceReport,
  concept: CreativeConceptInput,
  targetDurationSec: 15 | 20 | 30
): { title: string; scenes: StoryboardSceneInput[] } {
  const implemented = report.coreFunctionality.filter((f) => f.status !== "roadmap");
  const f1 = implemented[0]?.feature || "Automated Workflow";
  const f2 = implemented[1]?.feature || "Real-Time Intelligence";
  const f3 = implemented[2]?.feature || "One-Click Execution";

  const weights =
    targetDurationSec === 15
      ? [3, 3, 4, 3, 2]
      : targetDurationSec === 30
        ? [5, 6, 8, 6, 5]
        : [3, 4, 6, 4, 3];

  const rawScenes: StoryboardSceneInput[] = [
    {
      sceneNumber: 1,
      startSec: 0,
      durationSec: weights[0],
      narration: concept.hook,
      onScreenText:
        concept.conceptKey === "problem-solution"
          ? "Still managing workflows manually?"
          : `Introducing ${report.productName}`,
      subText: report.brandIdentity.keywords.slice(0, 3).join(" • "),
      visualDescription: "Dark charcoal studio backdrop with glowing geometric depth and kinetic headline.",
      backgroundStyle: "charcoal-glow",
      animationType: "spring-up",
      transitionType: "crossfade",
      templateComponent: "TextAnimation",
      assetRefs: [],
    },
    {
      sceneNumber: 2,
      startSec: weights[0],
      durationSec: weights[1],
      narration: `Meet ${report.productName}. ${report.tagline}`,
      onScreenText: report.productName,
      subText: report.tagline,
      visualDescription: "Product brand mark reveal with electric violet/blue aura.",
      backgroundStyle: "violet-nebula",
      animationType: "fade-scale",
      transitionType: "iris-reveal",
      templateComponent: "LogoReveal",
      assetRefs: [],
    },
    {
      sceneNumber: 3,
      startSec: weights[0] + weights[1],
      durationSec: weights[2],
      narration: `Built for speed: ${f1} and ${f2}, verified right inside your workflow.`,
      onScreenText: `${f1}. ${f2}.`,
      subText: implemented[0]?.description.slice(0, 90) || report.uniqueSellingProposition,
      visualDescription: "Interactive product dashboard showcase with uploaded product screenshots and spotlight callouts.",
      backgroundStyle: "grid-depth",
      animationType: "kinetic-zoom",
      transitionType: "whip-slide",
      templateComponent: "DashboardShowcase",
      assetRefs: [],
    },
    {
      sceneNumber: 4,
      startSec: weights[0] + weights[1] + weights[2],
      durationSec: weights[3],
      narration: `${f3} — built into ${report.productName} from day one.`,
      onScreenText: `Why teams ship with ${report.productName}`,
      subText: `${f1}  |  ${f2}  |  ${f3}`,
      visualDescription: "Staggered feature cards highlighting verified capabilities.",
      backgroundStyle: "blue-pulse",
      animationType: "stagger-cards",
      transitionType: "zoom-cut",
      templateComponent: "FeatureHighlight",
      assetRefs: [],
    },
    {
      sceneNumber: 5,
      startSec: targetDurationSec - weights[4],
      durationSec: weights[4],
      narration: `${concept.cta}. Get started today.`,
      onScreenText: concept.cta,
      subText: report.tagline.slice(0, 80),
      visualDescription: "Clean closing lockup with product logo, URL, and call-to-action pill.",
      backgroundStyle: "charcoal-glow",
      animationType: "glow-pulse",
      transitionType: "crossfade",
      templateComponent: "CTAEnding",
      assetRefs: [],
    },
  ];

  return {
    title: `${concept.title} (${targetDurationSec}s)`,
    scenes: normalizeSceneTimings(rawScenes, targetDurationSec),
  };
}

export async function generateStoryboard(params: {
  report: ProductIntelligenceReport;
  concept: CreativeConceptInput;
  targetDurationSec: 15 | 20 | 30;
}): Promise<{
  title: string;
  scenes: StoryboardSceneInput[];
  modelUsed: string;
  promptVersion: string;
}> {
  const userPrompt = `Product Intelligence Report:
${JSON.stringify(params.report, null, 2)}

Selected Concept:
${JSON.stringify(params.concept, null, 2)}

Target Total Duration: ${params.targetDurationSec} seconds.
Generate 5 to 6 scenes whose durationSec values sum to ${params.targetDurationSec}.
Return JSON: { "title": string, "scenes": [...] }`;

  const aiRes = await callStructuredOpenAI({
    systemPrompt: STORYBOARD_SYSTEM_PROMPT,
    userPrompt,
    schema: StoryboardOutputSchema,
    operation: "generateStoryboard",
  });

  if (aiRes) {
    return {
      title: aiRes.data.title,
      scenes: normalizeSceneTimings(aiRes.data.scenes, params.targetDurationSec),
      modelUsed: aiRes.modelUsed,
      promptVersion: PROMPT_VERSIONS.storyboard,
    };
  }

  const fallback = deterministicStoryboardFallback(
    params.report,
    params.concept,
    params.targetDurationSec
  );
  return {
    ...fallback,
    modelUsed: "local-deterministic-fallback",
    promptVersion: PROMPT_VERSIONS.storyboard,
  };
}

export async function generateCampaignCopy(params: {
  report: ProductIntelligenceReport;
  concept: CreativeConceptInput | null;
  productUrl?: string | null;
}): Promise<{
  copy: CampaignCopyOutput;
  modelUsed: string;
  promptVersion: string;
}> {
  const userPrompt = `Product Intelligence Report:
${JSON.stringify(params.report, null, 2)}

Selected Ad Concept:
${JSON.stringify(params.concept, null, 2)}

Product Link: ${params.productUrl || "Not specified"}

Return JSON with keys:
alternativeHooks (3 strings), instagramCaption, linkedinAnnouncement, youtubeTitle, youtubeDescription, productHuntTagline, hashtags (string[]), shortDescription.`;

  const aiRes = await callStructuredOpenAI({
    systemPrompt: CAMPAIGN_SYSTEM_PROMPT,
    userPrompt,
    schema: CampaignCopyOutputSchema,
    operation: "generateCampaignCopy",
  });

  if (aiRes) {
    return {
      copy: aiRes.data,
      modelUsed: aiRes.modelUsed,
      promptVersion: PROMPT_VERSIONS.campaign,
    };
  }

  const r = params.report;
  const link = params.productUrl ? ` ${params.productUrl}` : "";
  const features = r.coreFunctionality
    .filter((f) => f.status !== "roadmap")
    .slice(0, 3)
    .map((f) => `• ${f.feature}: ${f.description}`)
    .join("\n");

  const copy: CampaignCopyOutput = {
    alternativeHooks: [
      `Stop wasting cycles on manual setup — meet ${r.productName}.`,
      `We built ${r.productName} to turn ${r.problemStatement.slice(0, 60)} into one clean workflow.`,
      `${r.productName}: ${r.tagline}`,
    ],
    instagramCaption: `${r.tagline}\n\n${r.uniqueSellingProposition}\n\nCheck out ${r.productName} today.${link}\n\n#SaaS #ProductLaunch #TechTools #Automation`,
    linkedinAnnouncement: `Excited to share ${r.productName} — ${r.tagline}.\n\nThe challenge: ${r.problemStatement}\n\nWhat we shipped:\n${features}\n\nBuilt for ${r.targetAudience}.${link}`,
    youtubeTitle: `${r.productName} Launch Film — ${r.tagline.slice(0, 55)}`,
    youtubeDescription: `${r.productOverview}\n\nKey Highlights:\n${features}\n\nLearn more:${link}`,
    productHuntTagline: r.tagline.slice(0, 60),
    hashtags: [
      `#${r.productName.replace(/[^a-zA-Z0-9]/g, "")}`,
      "#ProductLaunch",
      "#SaaS",
      "#BuildInPublic",
      "#DevTools",
      "#Automation",
    ],
    shortDescription: r.productOverview.slice(0, 220),
  };

  return {
    copy,
    modelUsed: "local-deterministic-fallback",
    promptVersion: PROMPT_VERSIONS.campaign,
  };
}

// =============================================================================
// CREATIVE QUALITY CHECKER (7-DIMENSION EVALUATION)
// =============================================================================
const CLICHE_PHRASES = [
  "unlock the power",
  "revolutionize",
  "game-changer",
  "in today's fast-paced",
  "take your workflow to the next level",
  "seamless synergy",
];

export async function evaluateCreativeQuality(params: {
  report: ProductIntelligenceReport;
  scenes: StoryboardSceneInput[];
  concept?: CreativeConceptInput | null;
  visualStyle?: string;
}): Promise<CreativeQualityReport> {
  const userPrompt = `Product Intelligence Report:
${JSON.stringify(params.report, null, 2)}

Selected Concept:
${JSON.stringify(params.concept || null, null, 2)}

Visual Style: ${params.visualStyle || "cinematic-dark"}

Storyboard Scenes:
${JSON.stringify(params.scenes, null, 2)}

Evaluate all 7 dimensions (0-100) and return JSON matching CreativeQualityReportSchema.`;

  const aiRes = await callStructuredOpenAI({
    systemPrompt: QUALITY_CHECKER_SYSTEM_PROMPT,
    userPrompt,
    schema: CreativeQualityReportSchema,
    operation: "evaluateCreativeQuality",
  });

  if (aiRes) {
    return {
      ...aiRes.data,
      evaluatedBy: aiRes.modelUsed,
    };
  }

  // Deterministic quality rubric evaluator
  const issues: string[] = [];
  const recommendations: string[] = [];

  const firstScene = params.scenes[0];
  const lastScene = params.scenes[params.scenes.length - 1];
  const allText = params.scenes
    .map((s) => `${s.onScreenText} ${s.narration}`)
    .join(" ")
    .toLowerCase();

  // 1. Hook Strength
  let hookStrength = 82;
  if (!firstScene || firstScene.onScreenText.trim().split(/\s+/).length > 9) {
    hookStrength -= 15;
    issues.push("Opening scene headline is longer than 9 words, slowing hook comprehension.");
    recommendations.push("Shorten Scene 1 on-screen headline to 3-7 punchy words.");
  }
  if (firstScene && firstScene.durationSec > 4.5) {
    hookStrength -= 10;
    recommendations.push("Trim Scene 1 duration under 4s to hook viewers immediately.");
  }

  // 2. Product Clarity
  let productClarity = 76;
  if (allText.includes(params.report.productName.toLowerCase())) {
    productClarity += 14;
  } else {
    issues.push(`Product name "${params.report.productName}" is missing from scene copy.`);
    recommendations.push(`Include "${params.report.productName}" explicitly in Scene 1 or Scene 2.`);
  }
  const hasUiShowcase = params.scenes.some(
    (s) =>
      s.templateComponent === "DashboardShowcase" ||
      s.templateComponent === "ProductReveal"
  );
  if (!hasUiShowcase) {
    productClarity -= 18;
    issues.push("Storyboard lacks a ProductReveal or DashboardShowcase scene.");
    recommendations.push("Assign DashboardShowcase to at least one middle scene with a real screenshot.");
  }

  // 3. Visual Variety
  let visualVariety = 90;
  let consecutiveRepeats = 0;
  for (let i = 1; i < params.scenes.length; i++) {
    if (params.scenes[i].templateComponent === params.scenes[i - 1].templateComponent) {
      consecutiveRepeats++;
    }
  }
  if (consecutiveRepeats > 0) {
    visualVariety -= consecutiveRepeats * 18;
    issues.push(`${consecutiveRepeats} consecutive scene(s) repeat the same Remotion template.`);
    recommendations.push("Alternate templates (e.g., TextAnimation -> LogoReveal -> DashboardShowcase -> FeatureHighlight -> CTAEnding).");
  }
  const uniqueTemplates = new Set(params.scenes.map((s) => s.templateComponent)).size;
  if (uniqueTemplates < 3) {
    visualVariety -= 14;
  }

  // 4. Pacing
  let pacing = 88;
  for (const s of params.scenes) {
    const words = s.narration.trim().split(/\s+/).filter(Boolean).length;
    const wps = words / Math.max(1, s.durationSec);
    if (wps > 3.2) {
      pacing -= 12;
      issues.push(`Scene ${s.sceneNumber} narration (${words} words in ${s.durationSec}s) is too dense.`);
      recommendations.push(`Trim Scene ${s.sceneNumber} narration to ~${Math.round(s.durationSec * 2.3)} words.`);
    }
  }

  // 5. Brand Consistency & Anti-cliché
  let brandConsistency = 88;
  for (const cliche of CLICHE_PHRASES) {
    if (allText.includes(cliche)) {
      brandConsistency -= 12;
      issues.push(`Detected generic cliché phrase: "${cliche}".`);
      recommendations.push("Replace generic buzzwords with specific verified product capabilities.");
    }
  }

  // 6. CTA Effectiveness
  let ctaEffectiveness = 84;
  if (!lastScene || lastScene.templateComponent !== "CTAEnding") {
    ctaEffectiveness -= 20;
    issues.push("Final scene does not use CTAEnding template.");
    recommendations.push("Set the final scene template to CTAEnding with a direct call-to-action.");
  }

  // 7. Evidence Grounding
  const verifiedFeatures = params.report.coreFunctionality
    .filter((f) => f.status !== "roadmap")
    .map((f) => f.feature.toLowerCase());
  const matchesFeature = verifiedFeatures.some((f) =>
    allText.includes(f.split(" ")[0] || "")
  );
  const evidenceGrounding = matchesFeature ? 92 : 74;
  if (!matchesFeature) {
    recommendations.push("Mention at least one verified implemented feature directly in scene narration.");
  }

  const clamp = (n: number) => Math.max(25, Math.min(99, Math.round(n)));
  const scores = {
    hookStrength: clamp(hookStrength),
    productClarity: clamp(productClarity),
    visualVariety: clamp(visualVariety),
    pacing: clamp(pacing),
    brandConsistency: clamp(brandConsistency),
    ctaEffectiveness: clamp(ctaEffectiveness),
    evidenceGrounding: clamp(evidenceGrounding),
  };

  const overallScore = Math.round(
    (scores.hookStrength +
      scores.productClarity +
      scores.visualVariety +
      scores.pacing +
      scores.brandConsistency +
      scores.ctaEffectiveness +
      scores.evidenceGrounding) /
      7
  );

  const verdict: CreativeQualityReport["verdict"] =
    overallScore >= 82
      ? "launch-ready"
      : overallScore >= 65
        ? "needs-polish"
        : "weak";

  return {
    ...scores,
    overallScore,
    verdict,
    issues,
    recommendations,
    evaluatedBy: "local-creative-rubric-v2",
  };
}

// =============================================================================
// SINGLE-SCENE REGENERATION
// =============================================================================
export async function regenerateSingleScene(params: {
  report: ProductIntelligenceReport;
  targetScene: StoryboardSceneInput;
  allScenes: StoryboardSceneInput[];
  instruction?: string;
}): Promise<{ scene: StoryboardSceneInput; modelUsed: string }> {
  const userPrompt = `Product Intelligence Report:
${JSON.stringify(params.report, null, 2)}

Current Full Storyboard Context:
${JSON.stringify(params.allScenes, null, 2)}

Target Scene to Regenerate (keep sceneNumber=${params.targetScene.sceneNumber} and durationSec=${params.targetScene.durationSec}):
${JSON.stringify(params.targetScene, null, 2)}

User Direction: ${params.instruction || "Make the headline punchier, narration natural, and visual direction distinct from neighboring scenes."}

Return ONLY a JSON object matching StoryboardSceneInputSchema.`;

  const aiRes = await callStructuredOpenAI({
    systemPrompt: SINGLE_SCENE_SYSTEM_PROMPT,
    userPrompt,
    schema: StoryboardSceneInputSchema,
    operation: "regenerateSingleScene",
  });

  if (aiRes) {
    return {
      scene: {
        ...aiRes.data,
        sceneNumber: params.targetScene.sceneNumber,
        startSec: params.targetScene.startSec,
        durationSec: params.targetScene.durationSec,
        assetRefs: params.targetScene.assetRefs,
      },
      modelUsed: aiRes.modelUsed,
    };
  }

  const implemented = params.report.coreFunctionality.filter(
    (f) => f.status !== "roadmap"
  );
  const altFeature =
    implemented[params.targetScene.sceneNumber % Math.max(1, implemented.length)] ||
    implemented[0];

  const isHook = params.targetScene.sceneNumber === 1;
  const isEnd = params.targetScene.sceneNumber === params.allScenes.length;

  const nextHeadline = isHook
    ? `${params.report.productName}: Zero Friction`
    : isEnd
      ? `Ship with ${params.report.productName}`
      : altFeature?.feature || params.targetScene.onScreenText;

  const rawSub = isHook
    ? params.report.tagline.slice(0, 72)
    : altFeature?.description.slice(0, 90) || params.targetScene.subText;

  const nextSub =
    rawSub.trim().toLowerCase() === nextHeadline.trim().toLowerCase()
      ? params.report.tagline.slice(0, 80)
      : rawSub;

  const updated: StoryboardSceneInput = {
    ...params.targetScene,
    onScreenText: nextHeadline,
    subText: nextSub,
    narration: params.instruction
      ? `${params.report.productName}: ${altFeature?.feature || params.report.uniqueSellingProposition}. ${params.instruction.slice(0, 60)}`
      : `${params.report.productName} delivers ${altFeature?.feature || "fast production workflows"} straight out of the box.`,
    visualDescription: `${params.instruction ? params.instruction + " — " : ""}High-contrast studio frame showcasing ${altFeature?.feature || params.report.productName}.`,
  };

  return {
    scene: updated,
    modelUsed: "local-deterministic-fallback",
  };
}

// =============================================================================
// INTELLIGENT AUTO-SELECTION (CONCEPT + VISUAL STYLE + ASPECT RATIO + DURATION)
// =============================================================================
export function selectRecommendedDirectionAndStyle(
  report: ProductIntelligenceReport,
  requestedAspectRatio?: "16:9" | "9:16" | "1:1"
): {
  recommendedConceptKey: "cinematic-launch" | "problem-solution" | "fast-saas-showcase";
  visualStyle:
    | "cinematic-dark"
    | "minimal-premium"
    | "modern-saas"
    | "high-energy-startup"
    | "corporate-enterprise";
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSec: 15 | 20 | 30;
} {
  const tone = (report.brandIdentity.tone || "").toLowerCase();
  const audience = (report.targetAudience || "").toLowerCase();
  const overview = `${report.productOverview} ${report.tagline}`.toLowerCase();

  let visualStyle:
    | "cinematic-dark"
    | "minimal-premium"
    | "modern-saas"
    | "high-energy-startup"
    | "corporate-enterprise" = "modern-saas";

  if (tone.includes("minimal") || tone.includes("clean") || overview.includes("design")) {
    visualStyle = "minimal-premium";
  } else if (
    tone.includes("executive") ||
    audience.includes("enterprise") ||
    overview.includes("security") ||
    overview.includes("compliance")
  ) {
    visualStyle = "corporate-enterprise";
  } else if (tone.includes("playful") || tone.includes("bold") || tone.includes("fast")) {
    visualStyle = "high-energy-startup";
  } else if (tone.includes("cinematic")) {
    visualStyle = "cinematic-dark";
  }

  let recommendedConceptKey:
    | "cinematic-launch"
    | "problem-solution"
    | "fast-saas-showcase" = "cinematic-launch";

  if (report.problemStatement.length > 80 && !tone.includes("cinematic")) {
    recommendedConceptKey = "problem-solution";
  } else if (
    report.coreFunctionality.filter((f) => f.status !== "roadmap").length >= 3 &&
    (visualStyle === "modern-saas" || visualStyle === "high-energy-startup")
  ) {
    recommendedConceptKey = "fast-saas-showcase";
  }

  return {
    recommendedConceptKey,
    visualStyle,
    aspectRatio: requestedAspectRatio || "16:9",
    durationSec: 20,
  };
}

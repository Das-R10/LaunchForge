import { z } from "zod";

export type ProjectStatus =
  | "draft"
  | "analyzing"
  | "analyzed"
  | "concept_selected"
  | "storyboard_ready"
  | "assets_ready"
  | "rendering"
  | "completed"
  | "failed";

export type AspectRatio = "16:9" | "9:16" | "1:1";

export type VisualStyle =
  | "cinematic-dark"
  | "minimal-premium"
  | "modern-saas"
  | "high-energy-startup"
  | "corporate-enterprise";

export const VisualStyleSchema = z.enum([
  "cinematic-dark",
  "minimal-premium",
  "modern-saas",
  "high-energy-startup",
  "corporate-enterprise",
]);

export type TemplateComponent =
  | "ProductReveal"
  | "DashboardShowcase"
  | "FeatureHighlight"
  | "TextAnimation"
  | "LogoReveal"
  | "CTAEnding"
  | "CinematicBackground";

export type AnimationType =
  | "spring-up"
  | "kinetic-zoom"
  | "slide-left"
  | "glow-pulse"
  | "stagger-cards"
  | "fade-scale";

export type TransitionType =
  | "crossfade"
  | "whip-slide"
  | "zoom-cut"
  | "iris-reveal"
  | "hard-cut";

export const ManualProductInputSchema = z.object({
  productName: z.string().min(1).max(120).optional(),
  category: z.string().max(120).optional(),
  targetAudience: z.string().max(400).optional(),
  problemSolved: z.string().max(800).optional(),
  keyFeatures: z.array(z.string().max(200)).max(15).optional(),
  usp: z.string().max(500).optional(),
  tone: z
    .enum(["cinematic", "bold", "minimal", "technical", "playful", "executive"])
    .optional(),
  ctaUrl: z.string().max(300).optional(),
});

export type ManualProductInput = z.infer<typeof ManualProductInputSchema>;

export const BrandKitSchema = z.object({
  primaryColor: z.string().default("#7C5CFF"),
  secondaryColor: z.string().default("#3B82F6"),
  backgroundColor: z.string().default("#0B0D13"),
  accentColor: z.string().default("#22D3EE"),
  fontFamily: z.string().default("Inter"),
  logoUrl: z.string().optional(),
  domain: z.string().optional(),
});

export type BrandKit = z.infer<typeof BrandKitSchema>;

export const ProductIntelligenceReportSchema = z.object({
  productName: z.string().min(1),
  tagline: z.string().min(1),
  productOverview: z.string().min(10),
  problemStatement: z.string().min(10),
  targetAudience: z.string().min(5),
  buyerPersonas: z
    .array(
      z.object({
        role: z.string(),
        painPoint: z.string(),
        desiredOutcome: z.string(),
      })
    )
    .min(1),
  coreFunctionality: z
    .array(
      z.object({
        feature: z.string(),
        description: z.string(),
        evidence: z.string(),
        status: z.enum(["implemented", "beta", "roadmap"]),
      })
    )
    .min(1),
  uniqueSellingProposition: z.string().min(5),
  differentiators: z.array(z.string()).min(1),
  brandIdentity: z.object({
    tone: z.string(),
    visualAesthetic: z.string(),
    primaryColor: z.string(),
    secondaryColor: z.string(),
    keywords: z.array(z.string()),
  }),
  mainConversionObjective: z.string().min(5),
  mostCompellingFeature: z.string().optional(),
  primaryTargetCustomer: z.string().optional(),
  recommendedMarketingAngles: z
    .array(
      z.object({
        angle: z.string(),
        hook: z.string(),
        idealChannel: z.string(),
      })
    )
    .min(1),
  roadmapVsImplementedNotes: z.string().optional(),
});

export type ProductIntelligenceReport = z.infer<
  typeof ProductIntelligenceReportSchema
>;

export const CreativeConceptSchema = z.object({
  conceptKey: z.string(),
  title: z.string(),
  rationale: z.string(),
  targetAudience: z.string(),
  hook: z.string(),
  script: z.string(),
  visualDirection: z.string(),
  cta: z.string(),
  estimatedDurationSec: z.number().int().min(10).max(45),
});

export const CreativeConceptsBundleSchema = z.object({
  concepts: z.array(CreativeConceptSchema).length(3),
});

export type CreativeConceptInput = z.infer<typeof CreativeConceptSchema>;

export const StoryboardSceneInputSchema = z.object({
  sceneNumber: z.number().int().min(1),
  startSec: z.number().min(0),
  durationSec: z.number().min(1).max(20),
  narration: z.string(),
  onScreenText: z.string(),
  subText: z.string().default(""),
  visualDescription: z.string(),
  backgroundStyle: z.string().default("charcoal-glow"),
  animationType: z
    .enum([
      "spring-up",
      "kinetic-zoom",
      "slide-left",
      "glow-pulse",
      "stagger-cards",
      "fade-scale",
    ])
    .default("spring-up"),
  transitionType: z
    .enum(["crossfade", "whip-slide", "zoom-cut", "iris-reveal", "hard-cut"])
    .default("crossfade"),
  templateComponent: z
    .enum([
      "ProductReveal",
      "DashboardShowcase",
      "FeatureHighlight",
      "TextAnimation",
      "LogoReveal",
      "CTAEnding",
      "CinematicBackground",
    ])
    .default("ProductReveal"),
  assetRefs: z.array(z.string()).default([]),
});

export const StoryboardOutputSchema = z.object({
  title: z.string(),
  scenes: z.array(StoryboardSceneInputSchema).min(3).max(12),
});

export type StoryboardSceneInput = z.infer<typeof StoryboardSceneInputSchema>;

export const CampaignCopyOutputSchema = z.object({
  alternativeHooks: z.array(z.string()).length(3),
  instagramCaption: z.string(),
  linkedinAnnouncement: z.string(),
  youtubeTitle: z.string(),
  youtubeDescription: z.string(),
  productHuntTagline: z.string(),
  hashtags: z.array(z.string()).min(3).max(15),
  shortDescription: z.string(),
});

export type CampaignCopyOutput = z.infer<typeof CampaignCopyOutputSchema>;

export const CreativeQualityReportSchema = z.object({
  hookStrength: z.number().min(0).max(100),
  productClarity: z.number().min(0).max(100),
  visualVariety: z.number().min(0).max(100),
  pacing: z.number().min(0).max(100),
  brandConsistency: z.number().min(0).max(100),
  ctaEffectiveness: z.number().min(0).max(100),
  evidenceGrounding: z.number().min(0).max(100),
  overallScore: z.number().min(0).max(100),
  verdict: z.enum(["launch-ready", "needs-polish", "weak"]),
  issues: z.array(z.string()),
  recommendations: z.array(z.string()),
  evaluatedBy: z.string().optional(),
});

export type CreativeQualityReport = z.infer<typeof CreativeQualityReportSchema>;

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  auth_provider: string;
  avatar_url: string | null;
  github_username: string | null;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  user_id: string;
  name: string;
  tagline: string | null;
  status: ProjectStatus;
  source_types: string[];
  github_url: string | null;
  website_url: string | null;
  manual_input: ManualProductInput;
  brand_kit: BrandKit;
  active_concept_id: string | null;
  active_storyboard_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoryboardSceneRecord {
  id: string;
  storyboard_id: string;
  user_id: string;
  scene_number: number;
  start_sec: number;
  duration_sec: number;
  narration: string;
  on_screen_text: string;
  sub_text: string;
  visual_description: string;
  background_style: string;
  animation_type: AnimationType;
  transition_type: TransitionType;
  template_component: TemplateComponent;
  asset_refs: string[];
}

export interface AssetRecord {
  id: string;
  project_id: string;
  user_id: string;
  kind: "image" | "video" | "voice" | "music" | "screenshot" | "logo" | "thumbnail";
  provider: string;
  name: string;
  prompt: string | null;
  storage_key: string;
  public_url: string;
  mime_type: string;
  duration_sec: number | null;
  file_size_bytes: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

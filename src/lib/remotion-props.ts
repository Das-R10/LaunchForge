import type {
  AssetRecord,
  BrandKit,
  ProductIntelligenceReport,
  StoryboardSceneRecord,
  VisualStyle,
} from "@/lib/types";
import type { AdCompositionProps, RemotionSceneProps } from "@/remotion/types";

export function buildAdCompositionProps(params: {
  projectName: string;
  tagline: string | null;
  websiteUrl: string | null;
  githubUrl: string | null;
  brandKit: BrandKit;
  report: ProductIntelligenceReport | null;
  aspectRatio: "16:9" | "9:16" | "1:1";
  visualStyle?: VisualStyle;
  musicVolume?: number;
  voiceVolume?: number;
  musicFadeInSec?: number;
  musicFadeOutSec?: number;
  watermarked: boolean;
  scenes: StoryboardSceneRecord[];
  assets: AssetRecord[];
  resolveAssetUrl?: (asset: AssetRecord) => string;
}): AdCompositionProps {
  const resolveUrl =
    params.resolveAssetUrl || ((asset: AssetRecord) => asset.public_url);

  const assetMap = new Map<string, AssetRecord>();
  for (const a of params.assets) {
    assetMap.set(a.id, a);
  }

  const allVisuals = params.assets.filter(
    (a) => a.kind === "screenshot" || a.kind === "image"
  );
  const preferredViewport = params.aspectRatio === "9:16" ? "mobile" : "desktop";
  const screenshots = [...allVisuals].sort((a, b) => {
    const aMatch = a.metadata?.viewport === preferredViewport ? 1 : 0;
    const bMatch = b.metadata?.viewport === preferredViewport ? 1 : 0;
    return bMatch - aMatch;
  });
  const voiceAsset = params.assets.find((a) => a.kind === "voice") || null;
  const musicAsset = params.assets.find((a) => a.kind === "music") || null;

  const remotionScenes: RemotionSceneProps[] = params.scenes.map((s, idx) => {
    const resolvedRefs = (s.asset_refs || [])
      .map((id) => assetMap.get(id))
      .filter((a): a is AssetRecord => Boolean(a))
      .map(resolveUrl);

    // Automatically attach uploaded screenshots/images to showcase scenes if none pinned
    if (
      resolvedRefs.length === 0 &&
      (s.template_component === "DashboardShowcase" ||
        s.template_component === "ProductReveal") &&
      screenshots.length > 0
    ) {
      resolvedRefs.push(resolveUrl(screenshots[idx % screenshots.length]));
    }

    return {
      id: s.id,
      sceneNumber: s.scene_number,
      startSec: Number(s.start_sec),
      durationSec: Number(s.duration_sec),
      narration: s.narration,
      onScreenText: s.on_screen_text,
      subText: s.sub_text,
      visualDescription: s.visual_description,
      backgroundStyle: s.background_style,
      animationType: s.animation_type,
      transitionType: s.transition_type,
      templateComponent: s.template_component,
      assetUrls: resolvedRefs,
    };
  });

  const features =
    params.report?.coreFunctionality
      .filter((f) => f.status !== "roadmap")
      .map((f) => f.feature)
      .slice(0, 4) || [];

  return {
    projectName: params.report?.productName || params.projectName,
    tagline:
      params.report?.tagline ||
      params.tagline ||
      "Built for teams that ship fast",
    ctaUrl:
      params.websiteUrl?.replace(/^https?:\/\//, "") ||
      params.githubUrl?.replace(/^https?:\/\//, "") ||
      params.projectName,
    primaryColor:
      params.brandKit?.primaryColor ||
      params.report?.brandIdentity.primaryColor ||
      "#7C5CFF",
    secondaryColor:
      params.brandKit?.secondaryColor ||
      params.report?.brandIdentity.secondaryColor ||
      "#3B82F6",
    accentColor: params.brandKit?.accentColor || "#22D3EE",
    backgroundColor: params.brandKit?.backgroundColor || "#090B10",
    aspectRatio: params.aspectRatio,
    visualStyle: params.visualStyle || "cinematic-dark",
    watermarked: params.watermarked,
    features,
    scenes: remotionScenes,
    voiceoverUrl: voiceAsset ? resolveUrl(voiceAsset) : null,
    musicUrl: musicAsset ? resolveUrl(musicAsset) : null,
    musicVolume: params.musicVolume ?? 0.25,
    voiceVolume: params.voiceVolume ?? 1.0,
    musicFadeInSec: params.musicFadeInSec ?? 0.8,
    musicFadeOutSec: params.musicFadeOutSec ?? 1.5,
  };
}

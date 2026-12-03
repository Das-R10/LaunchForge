export interface RemotionSceneProps {
  id: string;
  sceneNumber: number;
  startSec?: number;
  durationSec: number;
  narration: string;
  onScreenText: string;
  subText?: string;
  visualDescription?: string;
  backgroundStyle: string;
  animationType:
    | "spring-up"
    | "kinetic-zoom"
    | "slide-left"
    | "glow-pulse"
    | "stagger-cards"
    | "fade-scale";
  transitionType:
    | "crossfade"
    | "whip-slide"
    | "zoom-cut"
    | "iris-reveal"
    | "hard-cut"
    | "none";
  templateComponent:
    | "ProductReveal"
    | "DashboardShowcase"
    | "FeatureHighlight"
    | "TextAnimation"
    | "LogoReveal"
    | "CTAEnding"
    | "CinematicBackground";
  assetUrls: string[];
  voiceUrl?: string | null;
}

export interface AdCompositionProps {
  projectName: string;
  tagline: string;
  ctaUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  fps?: 24 | 30;
  visualStyle?:
    | "cinematic-dark"
    | "minimal-premium"
    | "modern-saas"
    | "high-energy-startup"
    | "corporate-enterprise";
  watermarked: boolean;
  features: string[];
  scenes: RemotionSceneProps[];
  voiceoverUrl?: string | null;
  musicUrl?: string | null;
  musicVolume?: number;
  voiceVolume?: number;
  musicFadeInSec?: number;
  musicFadeOutSec?: number;
}

export function getDimensionsForAspect(
  aspectRatio: "16:9" | "9:16" | "1:1",
  resolution: "720p" | "1080p" = "1080p"
): { width: number; height: number } {
  const high = resolution === "1080p";
  if (aspectRatio === "9:16") {
    return high ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  }
  if (aspectRatio === "1:1") {
    return high ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  }
  return high ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

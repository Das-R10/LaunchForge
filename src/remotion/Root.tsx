import React from "react";
import { Composition } from "remotion";
import { AdComposition } from "./AdComposition";
import type { AdCompositionProps } from "./types";

const defaultProps: AdCompositionProps = {
  projectName: "LaunchForge AI",
  tagline: "Turn repositories into launch-ready films",
  ctaUrl: "launchforge.ai",
  primaryColor: "#7C5CFF",
  secondaryColor: "#3B82F6",
  accentColor: "#22D3EE",
  backgroundColor: "#090B10",
  aspectRatio: "16:9",
  watermarked: false,
  features: [
    "Codebase Intelligence",
    "Editable Motion Storyboards",
    "1080p Remotion Rendering",
  ],
  scenes: [
    {
      id: "s1",
      sceneNumber: 1,
      startSec: 0,
      durationSec: 4,
      narration: "Introducing LaunchForge AI.",
      onScreenText: "Turn Code Into Launch Films",
      subText: "Evidence-grounded SaaS video automation",
      visualDescription: "Kinetic headline on dark studio canvas",
      backgroundStyle: "charcoal-glow",
      animationType: "spring-up",
      transitionType: "crossfade",
      templateComponent: "TextAnimation",
      assetUrls: [],
    },
    {
      id: "s2",
      sceneNumber: 2,
      startSec: 4,
      durationSec: 6,
      narration: "Analyze repositories, customize scenes, and render 1080p MP4s.",
      onScreenText: "Ship Faster With Studio Control",
      subText: "Codebase Intelligence | Editable Storyboards | 1080p MP4",
      visualDescription: "Dashboard showcase",
      backgroundStyle: "grid-depth",
      animationType: "kinetic-zoom",
      transitionType: "whip-slide",
      templateComponent: "DashboardShowcase",
      assetUrls: [],
    },
    {
      id: "s3",
      sceneNumber: 3,
      startSec: 10,
      durationSec: 5,
      narration: "Start launching with LaunchForge AI today.",
      onScreenText: "Launch Your Product Film",
      subText: "Try LaunchForge AI today",
      visualDescription: "CTA ending",
      backgroundStyle: "charcoal-glow",
      animationType: "glow-pulse",
      transitionType: "crossfade",
      templateComponent: "CTAEnding",
      assetUrls: [],
    },
  ],
  voiceoverUrl: null,
  musicUrl: null,
};

function computeTotalFrames(props: AdCompositionProps, fps: number): number {
  const totalSec = props.scenes.reduce((acc, s) => acc + (s.durationSec || 4), 0);
  return Math.max(30, Math.round(totalSec * fps));
}

const CompositionComponent = AdComposition as unknown as React.FC<
  Record<string, unknown>
>;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="LaunchForgeAd-16-9"
        component={CompositionComponent}
        durationInFrames={450}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultProps as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => ({
          durationInFrames: computeTotalFrames(
            props as unknown as AdCompositionProps,
            30
          ),
          width: (props as unknown as AdCompositionProps).watermarked ? 1280 : 1920,
          height: (props as unknown as AdCompositionProps).watermarked ? 720 : 1080,
        })}
      />
      <Composition
        id="LaunchForgeAd-9-16"
        component={CompositionComponent}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={
          { ...defaultProps, aspectRatio: "9:16" } as unknown as Record<
            string,
            unknown
          >
        }
        calculateMetadata={({ props }) => ({
          durationInFrames: computeTotalFrames(
            props as unknown as AdCompositionProps,
            30
          ),
          width: (props as unknown as AdCompositionProps).watermarked ? 720 : 1080,
          height: (props as unknown as AdCompositionProps).watermarked ? 1280 : 1920,
        })}
      />
      <Composition
        id="LaunchForgeAd-1-1"
        component={CompositionComponent}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1080}
        defaultProps={
          { ...defaultProps, aspectRatio: "1:1" } as unknown as Record<
            string,
            unknown
          >
        }
        calculateMetadata={({ props }) => ({
          durationInFrames: computeTotalFrames(
            props as unknown as AdCompositionProps,
            30
          ),
          width: (props as unknown as AdCompositionProps).watermarked ? 720 : 1080,
          height: (props as unknown as AdCompositionProps).watermarked ? 720 : 1080,
        })}
      />
    </>
  );
};

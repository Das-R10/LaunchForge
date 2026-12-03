import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CinematicBackground } from "./components/CinematicBackground";
import { TextAnimation } from "./components/TextAnimation";
import { LogoReveal } from "./components/LogoReveal";
import { ProductReveal } from "./components/ProductReveal";
import { DashboardShowcase } from "./components/DashboardShowcase";
import { FeatureHighlight } from "./components/FeatureHighlight";
import { CTAEnding } from "./components/CTAEnding";
import { getVisualStyleTheme } from "./styles";
import type { AdCompositionProps, RemotionSceneProps } from "./types";

const SceneTransitionWrapper: React.FC<{
  durationInFrames: number;
  transitionType: RemotionSceneProps["transitionType"];
  cameraZoomMax: number;
  children: React.ReactNode;
}> = ({ durationInFrames, transitionType, cameraZoomMax, children }) => {
  const frame = useCurrentFrame();
  const fadeFrames = Math.min(10, Math.floor(durationInFrames / 4));

  const opacity =
    transitionType === "hard-cut" || transitionType === "none"
      ? 1
      : interpolate(
          frame,
          [0, fadeFrames, durationInFrames - fadeFrames, durationInFrames],
          [0, 1, 1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        );

  const slideX =
    transitionType === "whip-slide"
      ? interpolate(frame, [0, fadeFrames], [90, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Directional velocity blur during fast whip-slide / zoom-cut entry
  const motionBlurPx =
    transitionType === "whip-slide" || transitionType === "zoom-cut"
      ? interpolate(frame, [0, fadeFrames], [7, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const zoomTransitionScale =
    transitionType === "zoom-cut"
      ? interpolate(frame, [0, fadeFrames], [1.08, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  // Continuous subtle cinema dolly across the scene
  const dollyScale = interpolate(
    frame,
    [0, Math.max(1, durationInFrames)],
    [1, cameraZoomMax],
    { extrapolateRight: "clamp" }
  );

  const irisPct =
    transitionType === "iris-reveal"
      ? interpolate(frame, [0, fadeFrames + 4], [18, 150], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : null;

  return (
    <AbsoluteFill
      style={{
        opacity,
        filter: motionBlurPx > 0.35 ? `blur(${motionBlurPx}px)` : undefined,
        clipPath: irisPct !== null ? `circle(${irisPct}% at 50% 50%)` : undefined,
        transform: `translateX(${slideX}px) scale(${
          zoomTransitionScale * dollyScale
        })`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const AdComposition: React.FC<AdCompositionProps> = ({
  projectName,
  tagline,
  ctaUrl,
  primaryColor,
  secondaryColor,
  accentColor,
  backgroundColor,
  aspectRatio,
  visualStyle,
  watermarked,
  features,
  scenes,
  voiceoverUrl,
  musicUrl,
  musicVolume,
  voiceVolume,
  musicFadeInSec = 0.8,
  musicFadeOutSec = 1.5,
}) => {
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isVertical = aspectRatio === "9:16" || height > width;
  const theme = getVisualStyleTheme(visualStyle);

  const resolvedVoiceVol = voiceVolume ?? 1.0;
  const resolvedMusicBase = musicVolume ?? (voiceoverUrl ? 0.24 : 0.62);
  const fadeInFrames = Math.max(1, Math.round(musicFadeInSec * fps));
  const fadeOutFrames = Math.max(1, Math.round(musicFadeOutSec * fps));

  let frameCursor = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: theme.canvasBg || backgroundColor }}>
      {voiceoverUrl ? (
        <Audio src={voiceoverUrl} volume={resolvedVoiceVol} />
      ) : null}
      {musicUrl ? (
        <Audio
          src={musicUrl}
          volume={(f) => {
            const fadeIn = Math.min(1, f / fadeInFrames);
            const fadeOut = Math.min(
              1,
              Math.max(0, (durationInFrames - f) / fadeOutFrames)
            );
            return resolvedMusicBase * fadeIn * fadeOut;
          }}
        />
      ) : null}

      {scenes.map((scene) => {
        const from = frameCursor;
        const durationInFramesForScene = Math.max(
          15,
          Math.round(scene.durationSec * fps)
        );
        frameCursor += durationInFramesForScene;

        return (
          <Sequence
            key={scene.id || scene.sceneNumber}
            from={from}
            durationInFrames={durationInFramesForScene}
          >
            <CinematicBackground
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              accentColor={accentColor}
              backgroundColor={backgroundColor}
              styleVariant={scene.backgroundStyle}
              theme={theme}
            />
            <SceneTransitionWrapper
              durationInFrames={durationInFramesForScene}
              transitionType={scene.transitionType}
              cameraZoomMax={theme.cameraZoomMax}
            >
              {scene.templateComponent === "TextAnimation" && (
                <TextAnimation
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
              {scene.templateComponent === "LogoReveal" && (
                <LogoReveal
                  projectName={projectName}
                  tagline={tagline}
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
              {scene.templateComponent === "ProductReveal" && (
                <ProductReveal
                  projectName={projectName}
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
              {scene.templateComponent === "DashboardShowcase" && (
                <DashboardShowcase
                  projectName={projectName}
                  features={features}
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
              {scene.templateComponent === "FeatureHighlight" && (
                <FeatureHighlight
                  features={features}
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
              {scene.templateComponent === "CTAEnding" && (
                <CTAEnding
                  projectName={projectName}
                  ctaUrl={ctaUrl}
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
              {scene.templateComponent === "CinematicBackground" && (
                <TextAnimation
                  scene={scene}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  isVertical={isVertical}
                  theme={theme}
                />
              )}
            </SceneTransitionWrapper>
          </Sequence>
        );
      })}

      {watermarked ? (
        <div
          style={{
            position: "absolute",
            right: 28,
            bottom: 24,
            padding: "8px 16px",
            borderRadius: 999,
            backgroundColor: theme.isLight
              ? "rgba(15, 23, 42, 0.8)"
              : "rgba(9, 11, 16, 0.72)",
            border: "1px solid rgba(255,255,255,0.18)",
            color: "#F8FAFC",
            fontSize: 16,
            fontWeight: 600,
            fontFamily: theme.bodyFont,
          }}
        >
          LaunchForge AI • Free Preview
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

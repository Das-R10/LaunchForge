import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { RemotionSceneProps } from "../types";
import type { VisualStyleTheme } from "../styles";

interface Props {
  projectName: string;
  scene: RemotionSceneProps;
  primaryColor: string;
  secondaryColor: string;
  isVertical: boolean;
  theme: VisualStyleTheme;
}

export const ProductReveal: React.FC<Props> = ({
  projectName,
  scene,
  primaryColor,
  secondaryColor,
  isVertical,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: theme.springDamping, stiffness: theme.springStiffness },
  });

  const tilt = interpolate(frame, [0, 75], [7, 0], {
    extrapolateRight: "clamp",
  });
  const dollyScale = interpolate(
    frame,
    [0, Math.max(1, durationInFrames)],
    [1, theme.cameraZoomMax]
  );
  const sweepX = interpolate(frame, [12, 48], [-300, 1400], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const imageAsset = scene.assetUrls.find(
    (u) => !u.endsWith(".mp3") && !u.endsWith(".mp4")
  );

  return (
    <AbsoluteFill
      style={{
        padding: isVertical ? "84px 52px" : "64px 96px",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: isVertical ? "center" : "flex-start",
          textAlign: isVertical ? "center" : "left",
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [32, 0])}px)`,
        }}
      >
        <div
          style={{
            padding: "7px 18px",
            borderRadius: 999,
            backgroundColor: theme.isLight ? `${primaryColor}16` : `${primaryColor}24`,
            border: `1px solid ${primaryColor}66`,
            color: theme.isLight ? primaryColor : "#E2E8F0",
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            fontFamily: theme.monoFont,
            marginBottom: 16,
          }}
        >
          {projectName}
        </div>
        <div
          style={{
            fontSize: isVertical ? 52 : 62,
            fontWeight: theme.headlineWeight,
            lineHeight: 1.08,
            letterSpacing: theme.headlineTracking,
            textTransform: theme.headlineTransform,
            color: theme.textPrimary,
            fontFamily: theme.displayFont,
            maxWidth: 1120,
          }}
        >
          {scene.onScreenText}
        </div>
        {scene.subText ? (
          <div
            style={{
              marginTop: 12,
              fontSize: isVertical ? 24 : 26,
              color: theme.textSecondary,
              fontFamily: theme.bodyFont,
              maxWidth: 940,
            }}
          >
            {scene.subText}
          </div>
        ) : null}
      </div>

      <div
        style={{
          flex: 1,
          marginTop: 32,
          borderRadius: theme.cardRadius,
          border: `1px solid ${theme.surfaceBorder}`,
          background: theme.surfaceBg,
          boxShadow: theme.isLight
            ? "0 30px 80px rgba(15,23,42,0.12)"
            : `0 40px 100px rgba(0,0,0,0.68), 0 0 80px ${primaryColor}26`,
          overflow: "hidden",
          position: "relative",
          transform: `perspective(1300px) rotateX(${tilt}deg) scale(${
            interpolate(enter, [0, 1], [0.92, 1]) * dollyScale
          })`,
        }}
      >
        {imageAsset ? (
          <Img
            src={imageAsset}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "top center",
            }}
          />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              padding: 48,
              gap: 24,
            }}
          >
            <div
              style={{
                width: "72%",
                height: 16,
                borderRadius: 9,
                background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`,
                opacity: 0.9,
              }}
            />
            <div
              style={{
                width: "54%",
                height: 12,
                borderRadius: 7,
                background: theme.isLight
                  ? "rgba(15,23,42,0.12)"
                  : "rgba(255,255,255,0.14)",
              }}
            />
            <div
              style={{
                marginTop: 10,
                fontSize: 25,
                color: theme.textSecondary,
                fontFamily: theme.bodyFont,
                textAlign: "center",
                maxWidth: 760,
              }}
            >
              {scene.visualDescription}
            </div>
          </div>
        )}

        {/* Cinematic specular light sweep */}
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            width: 160,
            transform: `translateX(${sweepX}px) skewX(-20deg)`,
            background:
              "linear-gradient(90deg, transparent, rgba(255,255,255,0.14), transparent)",
            pointerEvents: "none",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

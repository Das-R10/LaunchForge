import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { RemotionSceneProps } from "../types";
import type { VisualStyleTheme } from "../styles";

interface Props {
  projectName: string;
  ctaUrl: string;
  scene: RemotionSceneProps;
  primaryColor: string;
  secondaryColor: string;
  isVertical: boolean;
  theme: VisualStyleTheme;
}

export const CTAEnding: React.FC<Props> = ({
  projectName,
  ctaUrl,
  scene,
  primaryColor,
  secondaryColor,
  isVertical,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: theme.springDamping, stiffness: theme.springStiffness },
  });
  const buttonPulse = 1 + Math.sin(frame * 0.14) * 0.025;
  const shimmerX = interpolate(frame, [10, 48], [-220, 560], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: isVertical ? "0 60px" : "0 120px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 30,
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.9, 1])})`,
        }}
      >
        <div
          style={{
            fontSize: isVertical ? 64 : 78,
            fontWeight: theme.headlineWeight,
            letterSpacing: theme.headlineTracking,
            textTransform: theme.headlineTransform,
            lineHeight: 1.08,
            color: theme.textPrimary,
            fontFamily: theme.displayFont,
            maxWidth: 1120,
          }}
        >
          {scene.onScreenText || `Start with ${projectName}`}
        </div>

        <div
          style={{
            position: "relative",
            overflow: "hidden",
            padding: isVertical ? "22px 46px" : "22px 54px",
            borderRadius: theme.id === "corporate-enterprise" ? 14 : 999,
            background: `linear-gradient(120deg, ${primaryColor}, ${secondaryColor})`,
            color: "#FFFFFF",
            fontSize: isVertical ? 28 : 31,
            fontWeight: 700,
            fontFamily: theme.bodyFont,
            boxShadow: `0 18px 50px ${primaryColor}55`,
            transform: `scale(${buttonPulse})`,
          }}
        >
          <span>{ctaUrl || projectName}</span>
          <div
            style={{
              position: "absolute",
              inset: 0,
              width: 110,
              transform: `translateX(${shimmerX}px) skewX(-20deg)`,
              background:
                "linear-gradient(90deg, transparent, rgba(255,255,255,0.32), transparent)",
            }}
          />
        </div>

        {scene.subText ? (
          <div
            style={{
              fontSize: isVertical ? 24 : 26,
              color: theme.textSecondary,
              fontFamily: theme.bodyFont,
              maxWidth: 860,
            }}
          >
            {scene.subText}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

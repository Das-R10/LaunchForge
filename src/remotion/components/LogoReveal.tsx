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
  tagline: string;
  scene: RemotionSceneProps;
  primaryColor: string;
  secondaryColor: string;
  isVertical: boolean;
  theme: VisualStyleTheme;
}

export const LogoReveal: React.FC<Props> = ({
  projectName,
  tagline,
  scene,
  primaryColor,
  secondaryColor,
  isVertical,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scaleSpring = spring({
    frame,
    fps,
    config: { damping: theme.springDamping, stiffness: theme.springStiffness },
  });
  const scale = interpolate(scaleSpring, [0, 1], [0.78, 1]);
  const ringRotate = interpolate(frame, [0, 120], [0, 110]);
  const sweepX = interpolate(frame, [8, 36], [-120, 260], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const logoAsset = scene.assetUrls.find(
    (u) => !u.endsWith(".mp3") && !u.endsWith(".mp4")
  );

  const trimmedName = projectName.trim();
  const initials =
    trimmedName.length > 0 && trimmedName.length <= 4
      ? trimmedName.toUpperCase()
      : trimmedName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("");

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
          gap: 32,
          transform: `scale(${scale})`,
          opacity: scaleSpring,
        }}
      >
        <div
          style={{
            position: "relative",
            width: isVertical ? 172 : 196,
            height: isVertical ? 172 : 196,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {!theme.isLight ? (
            <div
              style={{
                position: "absolute",
                inset: -16,
                borderRadius: 48,
                background: `conic-gradient(from ${ringRotate}deg, ${primaryColor}, ${secondaryColor}, transparent, ${primaryColor})`,
                opacity: 0.78,
                filter: "blur(16px)",
              }}
            />
          ) : null}

          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: theme.cardRadius + 14,
              background: theme.isLight
                ? "#FFFFFF"
                : "linear-gradient(145deg, #161B29 0%, #0D1019 100%)",
              border: `2px solid ${theme.surfaceBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              boxShadow: theme.isLight
                ? "0 24px 60px rgba(15, 23, 42, 0.12)"
                : "0 30px 70px rgba(0,0,0,0.65)",
            }}
          >
            {logoAsset ? (
              <Img
                src={logoAsset}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <span
                style={{
                  fontSize: 66,
                  fontWeight: 900,
                  fontFamily: theme.displayFont,
                  backgroundImage: `linear-gradient(135deg, ${
                    theme.isLight ? theme.textPrimary : "#FFFFFF"
                  } 20%, ${primaryColor} 100%)`,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                {initials || "LF"}
              </span>
            )}

            {/* Shimmer light sweep */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform: `translateX(${sweepX}px) skewX(-22deg)`,
                background:
                  "linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)",
                width: 80,
              }}
            />
          </div>
        </div>

        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: isVertical ? 70 : 84,
              fontWeight: theme.headlineWeight,
              letterSpacing: theme.headlineTracking,
              textTransform: theme.headlineTransform,
              color: theme.textPrimary,
              fontFamily: theme.displayFont,
            }}
          >
            {scene.onScreenText || projectName}
          </div>
          <div
            style={{
              marginTop: 14,
              fontSize: isVertical ? 26 : 30,
              color: theme.isLight ? primaryColor : theme.textSecondary,
              fontWeight: 500,
              fontFamily: theme.bodyFont,
              maxWidth: 920,
            }}
          >
            {scene.subText || tagline}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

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
  features: string[];
  scene: RemotionSceneProps;
  primaryColor: string;
  secondaryColor: string;
  isVertical: boolean;
  theme: VisualStyleTheme;
}

export const DashboardShowcase: React.FC<Props> = ({
  projectName,
  features,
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

  // Dynamic Ken Burns pan & camera zoom across real screenshots
  const panScale = interpolate(
    frame,
    [0, Math.max(1, durationInFrames)],
    [1.0, 1.04],
    { extrapolateRight: "clamp" }
  );
  const panY = interpolate(
    frame,
    [0, Math.max(1, durationInFrames)],
    [0, -8],
    { extrapolateRight: "clamp" }
  );

  // Animated spotlight cursor moving across interface
  const cursorX = interpolate(frame, [10, 55, 110], [28, 62, 48], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cursorY = interpolate(frame, [10, 55, 110], [64, 38, 48], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pulseRing = 1 + Math.sin(frame * 0.16) * 0.14;

  const screenshotUrl = scene.assetUrls.find(
    (u) => !u.endsWith(".mp3") && !u.endsWith(".mp4")
  );

  return (
    <AbsoluteFill
      style={{
        padding: isVertical ? "76px 44px" : "54px 86px",
        gap: 24,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: isVertical ? "flex-start" : "flex-end",
          flexDirection: isVertical ? "column" : "row",
          gap: 12,
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [22, 0])}px)`,
        }}
      >
        <div>
          <div
            style={{
              fontSize: isVertical ? 46 : 52,
              fontWeight: theme.headlineWeight,
              color: theme.textPrimary,
              letterSpacing: theme.headlineTracking,
              textTransform: theme.headlineTransform,
              fontFamily: theme.displayFont,
              lineHeight: 1.08,
            }}
          >
            {scene.onScreenText}
          </div>
          {scene.subText ? (
            <div
              style={{
                marginTop: 8,
                fontSize: isVertical ? 22 : 24,
                color: theme.textSecondary,
                fontFamily: theme.bodyFont,
              }}
            >
              {scene.subText}
            </div>
          ) : null}
        </div>
      </div>

      {/* Browser / App Window Frame */}
      <div
        style={{
          flex: 1,
          borderRadius: theme.cardRadius,
          border: `1px solid ${theme.surfaceBorder}`,
          backgroundColor: theme.surfaceBg,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          boxShadow: theme.isLight
            ? "0 28px 72px rgba(15,23,42,0.12)"
            : `0 35px 90px rgba(0,0,0,0.72), 0 0 60px ${secondaryColor}26`,
          transform: `translateY(${interpolate(enter, [0, 1], [36, 0])}px)`,
        }}
      >
        {/* Window Chrome */}
        <div
          style={{
            height: 44,
            backgroundColor: theme.chromeBg,
            borderBottom: `1px solid ${theme.surfaceBorder}`,
            display: "flex",
            alignItems: "center",
            padding: "0 20px",
            gap: 9,
          }}
        >
          <span style={{ width: 11, height: 11, borderRadius: 6, background: "#EF4444" }} />
          <span style={{ width: 11, height: 11, borderRadius: 6, background: "#F59E0B" }} />
          <span style={{ width: 11, height: 11, borderRadius: 6, background: "#10B981" }} />
          <div
            style={{
              marginLeft: 16,
              padding: "4px 16px",
              borderRadius: 8,
              backgroundColor: theme.isLight
                ? "rgba(15,23,42,0.06)"
                : "rgba(255,255,255,0.06)",
              color: theme.textSecondary,
              fontSize: 13,
              fontFamily: theme.monoFont,
            }}
          >
            {projectName} — Live Product Interface
          </div>
        </div>

        {/* Content: Real Screenshot with Camera Motion & Cursor Spotlight OR Architecture Cards */}
        <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
          {screenshotUrl ? (
            <>
              <Img
                src={screenshotUrl}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "top center",
                  transform: `scale(${panScale}) translateY(${panY}px)`,
                }}
              />
              {/* Animated interactive highlight ring + pointer */}
              <div
                style={{
                  position: "absolute",
                  left: `${cursorX}%`,
                  top: `${cursorY}%`,
                  transform: `translate(-50%, -50%) scale(${pulseRing})`,
                  width: 84,
                  height: 84,
                  borderRadius: "50%",
                  border: `2px solid ${primaryColor}`,
                  backgroundColor: `${primaryColor}1E`,
                  boxShadow: `0 0 32px ${primaryColor}66`,
                  pointerEvents: "none",
                }}
              />
            </>
          ) : (
            <div
              style={{
                padding: isVertical ? 28 : 44,
                display: "grid",
                gridTemplateColumns: isVertical ? "1fr" : "repeat(3, 1fr)",
                gap: 24,
                height: "100%",
                alignContent: "center",
              }}
            >
              {(features.length
                ? features.slice(0, 3)
                : [
                    "Automated Product Pipeline",
                    "Verified Real-Time Telemetry",
                    "Zero-Config Cloud Deployment",
                  ]
              ).map((feat, idx) => {
                const cardEnter = spring({
                  frame: Math.max(0, frame - idx * 6),
                  fps,
                  config: {
                    damping: theme.springDamping,
                    stiffness: theme.springStiffness,
                  },
                });
                return (
                  <div
                    key={idx}
                    style={{
                      borderRadius: theme.cardRadius - 4,
                      padding: 28,
                      background: theme.isLight
                        ? "#F8FAFC"
                        : "rgba(255,255,255,0.04)",
                      border: `1px solid ${
                        idx === 0 ? primaryColor : theme.surfaceBorder
                      }`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                      opacity: cardEnter,
                      transform: `translateY(${interpolate(cardEnter, [0, 1], [24, 0])}px)`,
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 18,
                        fontWeight: 800,
                        color: "#FFFFFF",
                        fontFamily: theme.monoFont,
                      }}
                    >
                      0{idx + 1}
                    </div>
                    <div
                      style={{
                        fontSize: 25,
                        fontWeight: 700,
                        color: theme.textPrimary,
                        fontFamily: theme.bodyFont,
                      }}
                    >
                      {feat}
                    </div>
                    <div
                      style={{
                        height: 6,
                        width: "72%",
                        borderRadius: 4,
                        background: theme.isLight
                          ? "rgba(15,23,42,0.1)"
                          : "rgba(255,255,255,0.1)",
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

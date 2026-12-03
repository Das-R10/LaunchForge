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
  features: string[];
  scene: RemotionSceneProps;
  primaryColor: string;
  secondaryColor: string;
  isVertical: boolean;
  theme: VisualStyleTheme;
}

export const FeatureHighlight: React.FC<Props> = ({
  features,
  scene,
  primaryColor,
  secondaryColor,
  isVertical,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const headerEnter = spring({
    frame,
    fps,
    config: { damping: theme.springDamping, stiffness: theme.springStiffness },
  });
  const exitFrames = Math.min(8, Math.floor(durationInFrames / 5));
  const exitOpacity = interpolate(
    frame,
    [durationInFrames - exitFrames, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const items =
    scene.subText && scene.subText.includes("|")
      ? scene.subText.split("|").map((s) => s.trim()).filter(Boolean)
      : features.slice(0, 3);

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        padding: isVertical ? "80px 52px" : "70px 104px",
        gap: 42,
        opacity: exitOpacity,
      }}
    >
      <div
        style={{
          opacity: headerEnter,
          transform: `translateY(${interpolate(headerEnter, [0, 1], [24, 0])}px)`,
        }}
      >
        <div
          style={{
            fontSize: isVertical ? 52 : 62,
            fontWeight: theme.headlineWeight,
            color: theme.textPrimary,
            letterSpacing: theme.headlineTracking,
            textTransform: theme.headlineTransform,
            fontFamily: theme.displayFont,
            textAlign: isVertical ? "center" : "left",
            lineHeight: 1.08,
          }}
        >
          {scene.onScreenText}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: isVertical ? "1fr" : "repeat(3, 1fr)",
          gap: 26,
        }}
      >
        {(items.length ? items : ["Fast Setup", "Verified Output", "Ready to Scale"])
          .slice(0, 3)
          .map((item, idx) => {
            const cardSpring = spring({
              frame: Math.max(0, frame - 6 - idx * 5),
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
                  borderRadius: theme.cardRadius,
                  padding: isVertical ? 30 : 34,
                  background: theme.surfaceBg,
                  border: `1px solid ${
                    idx === 1 ? primaryColor : theme.surfaceBorder
                  }`,
                  boxShadow: theme.isLight
                    ? "0 20px 44px rgba(15,23,42,0.08)"
                    : idx === 1
                      ? `0 25px 60px ${primaryColor}25`
                      : "0 20px 50px rgba(0,0,0,0.45)",
                  opacity: cardSpring,
                  transform: `translateY(${interpolate(cardSpring, [0, 1], [36, 0])}px)`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div
                    style={{
                      width: 48,
                      height: 6,
                      borderRadius: 999,
                      background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 15,
                      fontFamily: theme.monoFont,
                      color: theme.textSecondary,
                    }}
                  >
                    0{idx + 1}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: isVertical ? 30 : 28,
                    fontWeight: 700,
                    lineHeight: 1.25,
                    color: theme.textPrimary,
                    fontFamily: theme.bodyFont,
                  }}
                >
                  {item}
                </div>
              </div>
            );
          })}
      </div>
    </AbsoluteFill>
  );
};

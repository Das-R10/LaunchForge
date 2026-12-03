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
  scene: RemotionSceneProps;
  primaryColor: string;
  secondaryColor: string;
  isVertical: boolean;
  theme: VisualStyleTheme;
}

export const TextAnimation: React.FC<Props> = ({
  scene,
  primaryColor,
  secondaryColor,
  isVertical,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const words = scene.onScreenText.split(/\s+/).filter(Boolean);
  const exitFrames = Math.min(10, Math.floor(durationInFrames / 5));
  const exitOpacity = interpolate(
    frame,
    [durationInFrames - exitFrames, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const exitY = interpolate(
    frame,
    [durationInFrames - exitFrames, durationInFrames],
    [0, -16],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const subOpacity = interpolate(frame, [10, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lineWidth = interpolate(frame, [5, 24], [0, 160], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: isVertical ? "0 64px" : "0 130px",
        opacity: exitOpacity,
        transform: `translateY(${exitY}px)`,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          maxWidth: isVertical ? 900 : 1400,
          gap: 28,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: isVertical ? "12px 18px" : "14px 24px",
          }}
        >
          {words.map((word, idx) => {
            const enter = spring({
              frame: Math.max(0, frame - idx * 3),
              fps,
              config: {
                damping: theme.springDamping,
                stiffness: theme.springStiffness,
              },
            });
            const y = interpolate(enter, [0, 1], [48, 0]);
            const blurPx = interpolate(enter, [0, 0.7, 1], [6, 1, 0], {
              extrapolateRight: "clamp",
            });
            const isHighlight = idx === words.length - 1;
            return (
              <span
                key={`${word}-${idx}`}
                style={{
                  fontSize: isVertical ? 76 : 94,
                  fontWeight: theme.headlineWeight,
                  letterSpacing: theme.headlineTracking,
                  textTransform: theme.headlineTransform,
                  lineHeight: 1.06,
                  fontFamily: theme.displayFont,
                  color: isHighlight ? "transparent" : theme.textPrimary,
                  backgroundImage: isHighlight
                    ? `linear-gradient(120deg, ${primaryColor}, ${secondaryColor})`
                    : undefined,
                  WebkitBackgroundClip: isHighlight ? "text" : undefined,
                  backgroundClip: isHighlight ? "text" : undefined,
                  opacity: enter,
                  filter: blurPx > 0.3 ? `blur(${blurPx}px)` : undefined,
                  transform: `translateY(${y}px)`,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>

        <div
          style={{
            height: theme.isLight ? 3 : 4,
            width: lineWidth,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`,
          }}
        />

        {scene.subText ? (
          <div
            style={{
              fontSize: isVertical ? 28 : 30,
              fontWeight: 500,
              color: theme.textSecondary,
              letterSpacing: "0.02em",
              fontFamily: theme.bodyFont,
              opacity: subOpacity,
              maxWidth: 980,
            }}
          >
            {scene.subText}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

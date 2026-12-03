import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { VisualStyleTheme } from "../styles";

interface CinematicBackgroundProps {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  styleVariant?: string;
  theme: VisualStyleTheme;
}

export const CinematicBackground: React.FC<CinematicBackgroundProps> = ({
  primaryColor,
  secondaryColor,
  accentColor,
  styleVariant = "charcoal-glow",
  theme,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const driftX = interpolate(frame, [0, Math.max(1, durationInFrames)], [-42, 46]);
  const driftY = interpolate(frame, [0, Math.max(1, durationInFrames)], [28, -32]);
  const pulse = 0.88 + Math.sin(frame * 0.055) * 0.12;
  const streakShift = interpolate(frame, [0, Math.max(1, durationInFrames)], [-180, 220]);

  const isBlue = styleVariant.includes("blue");
  const isGrid = styleVariant.includes("grid") || theme.id === "modern-saas";

  if (theme.isLight) {
    // Minimal Premium: warm alabaster paper, subtle architectural Swiss grid, gentle soft color wash
    return (
      <AbsoluteFill style={{ backgroundColor: theme.canvasBg, overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            width: "55%",
            height: "55%",
            top: "-15%",
            right: "-10%",
            borderRadius: "50%",
            background: `radial-gradient(circle, ${primaryColor}1A 0%, transparent 72%)`,
            transform: `translate(${driftX * 0.5}px, ${driftY * 0.5}px)`,
            filter: "blur(60px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: "45%",
            height: "45%",
            bottom: "-12%",
            left: "-8%",
            borderRadius: "50%",
            background: `radial-gradient(circle, ${secondaryColor}15 0%, transparent 72%)`,
            transform: `translate(${-driftX * 0.4}px, ${-driftY * 0.4}px)`,
            filter: "blur(60px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `linear-gradient(to right, ${theme.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${theme.gridColor} 1px, transparent 1px)`,
            backgroundSize: "72px 72px",
          }}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.canvasBg,
        overflow: "hidden",
      }}
    >
      {/* Primary luminous orb */}
      <div
        style={{
          position: "absolute",
          width: "66%",
          height: "66%",
          top: "-20%",
          left: "-12%",
          borderRadius: "50%",
          background: `radial-gradient(circle, ${
            isBlue ? secondaryColor : primaryColor
          }${theme.id === "corporate-enterprise" ? "2C" : "46"} 0%, transparent 70%)`,
          transform: `translate(${driftX}px, ${driftY}px) scale(${pulse})`,
          filter: "blur(68px)",
        }}
      />

      {/* Secondary electric orb */}
      <div
        style={{
          position: "absolute",
          width: "58%",
          height: "58%",
          bottom: "-22%",
          right: "-10%",
          borderRadius: "50%",
          background: `radial-gradient(circle, ${
            isBlue ? accentColor : secondaryColor
          }${theme.id === "corporate-enterprise" ? "26" : "3E"} 0%, transparent 72%)`,
          transform: `translate(${-driftX * 0.8}px, ${-driftY * 0.8}px)`,
          filter: "blur(76px)",
        }}
      />

      {/* Diagonal energy beams for High-Energy Startup style */}
      {theme.showEnergyStreaks ? (
        <div
          style={{
            position: "absolute",
            inset: "-40%",
            transform: `rotate(-18deg) translateX(${streakShift}px)`,
            backgroundImage: `linear-gradient(90deg, transparent 0%, ${primaryColor}14 48%, ${accentColor}22 50%, transparent 54%)`,
            filter: "blur(8px)",
          }}
        />
      ) : null}

      {/* Architectural perspective grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(to right, ${theme.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${theme.gridColor} 1px, transparent 1px)`,
          backgroundSize: isGrid ? "56px 56px" : "80px 80px",
          maskImage:
            "radial-gradient(ellipse at center, rgba(0,0,0,0.92) 25%, transparent 88%)",
        }}
      />

      {/* Filmic vignette */}
      {theme.showFilmVignette ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 50%, transparent 46%, rgba(2,3,7,0.82) 100%)",
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

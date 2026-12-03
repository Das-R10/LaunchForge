import type { VisualStyle } from "@/lib/types";

export interface VisualStyleTheme {
  id: VisualStyle;
  label: string;
  description: string;
  isLight: boolean;
  canvasBg: string;
  surfaceBg: string;
  surfaceBorder: string;
  chromeBg: string;
  textPrimary: string;
  textSecondary: string;
  gridColor: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  headlineWeight: number;
  headlineTracking: string;
  headlineTransform: "none" | "uppercase";
  cardRadius: number;
  springDamping: number;
  springStiffness: number;
  cameraZoomMax: number;
  showFilmVignette: boolean;
  showEnergyStreaks: boolean;
}

export const VISUAL_STYLE_THEMES: Record<VisualStyle, VisualStyleTheme> = {
  "cinematic-dark": {
    id: "cinematic-dark",
    label: "Cinematic Dark",
    description: "Editorial serif-sans pairing, obsidian lighting, slow cinema dolly, subtle vignette.",
    isLight: false,
    canvasBg: "#06080D",
    surfaceBg: "rgba(15, 19, 30, 0.88)",
    surfaceBorder: "rgba(255, 255, 255, 0.14)",
    chromeBg: "#111521",
    textPrimary: "#F8FAFC",
    textSecondary: "#B4C0D3",
    gridColor: "rgba(255, 255, 255, 0.028)",
    displayFont: "'Georgia', 'Times New Roman', serif",
    bodyFont: "'Inter', 'Segoe UI', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', 'Consolas', monospace",
    headlineWeight: 700,
    headlineTracking: "-0.025em",
    headlineTransform: "none",
    cardRadius: 24,
    springDamping: 16,
    springStiffness: 92,
    cameraZoomMax: 1.045,
    showFilmVignette: true,
    showEnergyStreaks: false,
  },
  "minimal-premium": {
    id: "minimal-premium",
    label: "Minimal Premium",
    description: "Warm alabaster light canvas, architectural Swiss grid, razor-sharp ink typography.",
    isLight: true,
    canvasBg: "#F6F5F0",
    surfaceBg: "rgba(255, 255, 255, 0.94)",
    surfaceBorder: "rgba(15, 23, 42, 0.12)",
    chromeBg: "#ECEAE3",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    gridColor: "rgba(15, 23, 42, 0.045)",
    displayFont: "'Inter', 'Helvetica Neue', system-ui, sans-serif",
    bodyFont: "'Inter', 'Helvetica Neue', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', 'Consolas', monospace",
    headlineWeight: 800,
    headlineTracking: "-0.04em",
    headlineTransform: "none",
    cardRadius: 18,
    springDamping: 20,
    springStiffness: 115,
    cameraZoomMax: 1.02,
    showFilmVignette: false,
    showEnergyStreaks: false,
  },
  "modern-saas": {
    id: "modern-saas",
    label: "Modern SaaS",
    description: "Midnight glassmorphism, soft violet/electric-blue halos, crisp product UI spotlights.",
    isLight: false,
    canvasBg: "#090D16",
    surfaceBg: "rgba(18, 24, 38, 0.88)",
    surfaceBorder: "rgba(167, 139, 250, 0.22)",
    chromeBg: "#131929",
    textPrimary: "#FFFFFF",
    textSecondary: "#94A3B8",
    gridColor: "rgba(148, 163, 184, 0.055)",
    displayFont: "'Inter', 'Segoe UI', system-ui, sans-serif",
    bodyFont: "'Inter', 'Segoe UI', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', 'Consolas', monospace",
    headlineWeight: 800,
    headlineTracking: "-0.03em",
    headlineTransform: "none",
    cardRadius: 24,
    springDamping: 14,
    springStiffness: 120,
    cameraZoomMax: 1.035,
    showFilmVignette: true,
    showEnergyStreaks: false,
  },
  "high-energy-startup": {
    id: "high-energy-startup",
    label: "High-Energy Startup",
    description: "Punchy uppercase kinetic typography, snappy overshoot motion, diagonal energy beams.",
    isLight: false,
    canvasBg: "#040508",
    surfaceBg: "rgba(12, 16, 28, 0.92)",
    surfaceBorder: "rgba(56, 189, 248, 0.35)",
    chromeBg: "#0F172A",
    textPrimary: "#FFFFFF",
    textSecondary: "#CBD5E1",
    gridColor: "rgba(56, 189, 248, 0.06)",
    displayFont: "'Impact', 'Arial Black', 'Inter', sans-serif",
    bodyFont: "'Inter', 'Segoe UI', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', 'Consolas', monospace",
    headlineWeight: 900,
    headlineTracking: "-0.015em",
    headlineTransform: "uppercase",
    cardRadius: 16,
    springDamping: 11,
    springStiffness: 175,
    cameraZoomMax: 1.06,
    showFilmVignette: true,
    showEnergyStreaks: true,
  },
  "corporate-enterprise": {
    id: "corporate-enterprise",
    label: "Corporate Enterprise",
    description: "Deep executive navy, structured metric callouts, steady precision camera glide.",
    isLight: false,
    canvasBg: "#0A111F",
    surfaceBg: "rgba(15, 25, 45, 0.92)",
    surfaceBorder: "rgba(148, 163, 184, 0.2)",
    chromeBg: "#111D35",
    textPrimary: "#F8FAFC",
    textSecondary: "#94A3B8",
    gridColor: "rgba(148, 163, 184, 0.04)",
    displayFont: "'Segoe UI', 'Inter', system-ui, sans-serif",
    bodyFont: "'Segoe UI', 'Inter', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', 'Consolas', monospace",
    headlineWeight: 700,
    headlineTracking: "-0.025em",
    headlineTransform: "none",
    cardRadius: 14,
    springDamping: 22,
    springStiffness: 95,
    cameraZoomMax: 1.02,
    showFilmVignette: false,
    showEnergyStreaks: false,
  },
};

export function getVisualStyleTheme(style?: string | null): VisualStyleTheme {
  if (style && style in VISUAL_STYLE_THEMES) {
    return VISUAL_STYLE_THEMES[style as VisualStyle];
  }
  return VISUAL_STYLE_THEMES["cinematic-dark"];
}

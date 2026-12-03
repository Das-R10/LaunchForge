# Visual Style System (The 5 LaunchForge Themes)

Extracted directly from `VISUAL_STYLE_THEMES` in `src/remotion/styles.ts` and consumed by `AdComposition.tsx` and all scene components.

---

## Style Token Matrix

| Token | `cinematic-dark` | `minimal-premium` | `modern-saas` | `high-energy-startup` | `corporate-enterprise` |
|---|---|---|---|---|---|
| **Mood / Positioning** | Editorial serif-sans film, obsidian lighting, subtle vignette | Warm alabaster light canvas, architectural Swiss grid | Midnight glassmorphism, violet/blue halos, UI spotlight | High-contrast bold kinetic type, diagonal energy beams | Executive navy, structured metric cards, steady glide |
| **Best Fit When** | `tone` is `cinematic`; flagship launch films | `tone` is `minimal`/`clean` or overview highlights `design` | Default for developer/SaaS tools | `tone` is `playful`, `bold`, or `fast` | `tone` is `executive`, audience is `enterprise`, or overview cites `security`/`compliance` |
| **Light vs Dark** | Dark (`isLight: false`) | **Light (`isLight: true`)** | Dark (`isLight: false`) | Dark (`isLight: false`) | Dark (`isLight: false`) |
| **Canvas Background** | `#06080D` | `#F6F5F0` | `#090D16` | `#040508` | `#0A111F` |
| **Surface Fill** | `rgba(15, 19, 30, 0.88)` | `rgba(255, 255, 255, 0.94)` | `rgba(18, 24, 38, 0.88)` | `rgba(12, 16, 28, 0.92)` | `rgba(15, 25, 45, 0.92)` |
| **Surface Border** | `rgba(255, 255, 255, 0.14)` | `rgba(15, 23, 42, 0.12)` | `rgba(167, 139, 250, 0.22)` | `rgba(56, 189, 248, 0.35)` | `rgba(148, 163, 184, 0.2)` |
| **Window Chrome Bg** | `#111521` | `#ECEAE3` | `#131929` | `#0F172A` | `#111D35` |
| **Text Primary / Secondary** | `#F8FAFC` / `#B4C0D3` | `#0F172A` / `#475569` | `#FFFFFF` / `#94A3B8` | `#FFFFFF` / `#CBD5E1` | `#F8FAFC` / `#94A3B8` |
| **Grid Line Color** | `rgba(255, 255, 255, 0.028)` (`80px` step) | `rgba(15, 23, 42, 0.045)` (`72px` step) | `rgba(148, 163, 184, 0.055)` (`56px` step) | `rgba(56, 189, 248, 0.06)` | `rgba(148, 163, 184, 0.04)` |
| **Display Font** | `'Georgia', 'Times New Roman', serif` | `'Inter', 'Helvetica Neue', system-ui, sans-serif` | `'Inter', 'Segoe UI', system-ui, sans-serif` | `'Impact', 'Arial Black', 'Inter', sans-serif` | `'Segoe UI', 'Inter', system-ui, sans-serif` |
| **Body Font** | `'Inter', 'Segoe UI', system-ui, sans-serif` | `'Inter', 'Helvetica Neue', system-ui, sans-serif` | `'Inter', 'Segoe UI', system-ui, sans-serif` | `'Inter', 'Segoe UI', system-ui, sans-serif` | `'Segoe UI', 'Inter', system-ui, sans-serif` |
| **Mono Font** | `'JetBrains Mono', 'Consolas', monospace` | `'JetBrains Mono', 'Consolas', monospace` | `'JetBrains Mono', 'Consolas', monospace` | `'JetBrains Mono', 'Consolas', monospace` | `'JetBrains Mono', 'Consolas', monospace` |
| **Headline Weight / Tracking / Case** | `700` / `-0.025em` / `none` | `800` / `-0.04em` / `none` | `800` / `-0.03em` / `none` | `900` / `-0.015em` / **`uppercase`** | `700` / `-0.025em` / `none` |
| **Card Corner Radius** | `24px` | `18px` | `24px` | `16px` | `14px` *(CTA pill also uses `14px` rounded rect vs `999px` pill)* |
| **Spring Physics (`damping` / `stiffness`)** | `16` / `92` (measured, weighted) | `20` / `115` (crisp, damped) | `14` / `120` (responsive SaaS snap) | `11` / `175` (punchy overshoot) | `22` / `95` (steady executive settle) |
| **Camera Dolly Zoom Max** | `1.045` (4.5% drift) | `1.02` (subtle 2% drift) | `1.035` (3.5% drift) | `1.06` (energetic 6% push) | `1.02` (restraint 2% glide) |
| **Film Vignette (`showFilmVignette`)** | `true` | `false` | `true` | `true` | `false` |
| **Diagonal Energy Streaks (`showEnergyStreaks`)** | `false` | `false` | `false` | **`true`** | `false` |

---

## How Style Translates to Scene Composition & Prompts

When generating image/video prompts or describing motion direction for connected generation tools:
- Incorporate the selected theme's `canvasBg`, `isLight` polarity, `headlineTransform`, font feel (editorial serif vs architectural Swiss vs bold condensed uppercase), corner geometry (`cardRadius`), camera dolly range, and atmospheric lighting (`film vignette` vs `energy beams` vs `clean paper grid`).
- Never mix a light canvas aesthetic (`minimal-premium` `#F6F5F0`) into a dark obsidian scene (`cinematic-dark` `#06080D`) within the same storyboard.

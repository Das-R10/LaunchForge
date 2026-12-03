# LaunchForge AI

**AI-Powered Product Advertisement & Marketing Video Generator**

LaunchForge AI transforms GitHub repositories, live product websites, product screenshots, and manual specifications into evidence-grounded creative concepts, editable motion storyboards, voiceovers, music beds, 1080p Remotion MP4 advertisements, and launch-ready marketing copy.

## Features
- **Multi-Source Product Discovery**: Public/private GitHub repository analysis (REST API, zero code execution), SSRF-protected website crawling, screenshot/logo/audio uploads, and manual product briefs.
- **Product Intelligence Engine**: Evidence-grounded analysis distinguishing implemented functionality from roadmap items, plus buyer personas, USP, differentiators, and marketing angles (OpenAI structured JSON + deterministic local fallback).
- **Creative Concept Generator**: Produces three distinct ad concepts (*Cinematic Launch*, *Problem → Solution*, *Fast-Paced SaaS Showcase*) for 15s, 20s, and 30s spots.
- **Visual Storyboard Studio**: Interactive multi-track timeline editor with per-scene narration, headlines, duration, Remotion template selection, motion animations, transitions, and asset pinning.
- **Asset Generation Studio**: Provider adapters for image backgrounds, thumbnails, motion clips, voiceover synthesis (OpenAI TTS / ElevenLabs / Windows SAPI fallback), and FFmpeg ambient music beds.
- **Remotion Video Pipeline**: Live in-browser `@remotion/player` preview + persistent background `@remotion/renderer` H.264 MP4 rendering (`16:9`, `9:16`, `1:1` at `24`/`30` FPS) with FFmpeg audio ducking and retry support.
- **Marketing Campaign Kit**: Alternative hooks, Instagram, LinkedIn, YouTube, Product Hunt copy, hashtags, and thumbnails.

## Quick Start (Zero-Config Local Mode)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment template (optional — works out of the box without external keys):
   ```bash
   cp .env.example .env.local
   ```
3. Run database schema initialization & seed sample data:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Start the studio:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` (or sign in as seeded demo user `demo@launchforge.ai` / `DemoPassword123!`).

## Production Postgres & Supabase Setup
Apply `supabase/migrations/001_initial_schema.sql` to your PostgreSQL / Supabase database (includes all 12 tables, UUID primary keys, indexes, and Row Level Security policies), then configure `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `OPENAI_API_KEY`.

## Testing & Verification
```bash
npm run typecheck
npm test
npm run build
```

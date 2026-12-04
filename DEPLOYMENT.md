# LaunchForge AI — Production Deployment Architecture & Guide

This guide documents how **LaunchForge AI** runs in split production across **Netlify** (Frontend UI), **Render** (Backend API Web Service + Persistent Remotion/FFmpeg Worker), and **Supabase** (PostgreSQL Database + Persistent Object Storage).

---

## 1. Architecture Separation Overview

| Layer | Host | What Runs Here | Key Guardrails |
|---|---|---|---|
| **Frontend UI** | **Netlify** (`netlify.toml`) | Next.js App Router pages (`/`, `/auth`, `/dashboard`, `/history`, `/projects/**`) and client-side `@remotion/player` live preview | `DEPLOY_ROLE=frontend`, zero DB/AI secrets stored on Netlify, zero Remotion/FFmpeg execution inside Netlify Functions (`/api/*` non-health rejected cleanly with HTTP `503` if hit directly). |
| **Backend API** | **Render Web Service** (`launchforge-api` in `render.yaml`) | Next.js API routes (`/api/auth/*`, `/api/projects/**`, `/api/health`) running inside Debian Docker image with Chromium + FFmpeg | `DEPLOY_ROLE=api`, `RENDER_WORKER_MODE=external`, `REQUIRE_POSTGRES=true`, `STORAGE_STRICT=true`, strict origin CORS (`src/middleware.ts`), queues render jobs into Postgres without rendering videos synchronously in web requests. |
| **Persistent Render Worker** | **Render Background Worker** (`launchforge-worker` in `render.yaml`) | Standalone worker loop (`npm run worker` -> `src/worker/index.ts`) using `@remotion/bundler`, `@remotion/renderer`, Chromium, and FFmpeg | `DEPLOY_ROLE=worker`, `STORAGE_STRICT=true`, polls `render_jobs`, hydrates media/screenshots from Supabase Storage to `/tmp` scratch (`ensureStoredFileLocal`), mixes voice + ducked music, renders 1080p MP4 + thumbnail, uploads outputs directly back to Supabase Storage, and unlinks `/tmp` intermediates. |
| **Database & Storage** | **Supabase** | Managed PostgreSQL (`DATABASE_URL`) + public/signed Storage bucket (`launchforge-assets`) | All uploaded screenshots, generated audio, and rendered `.mp4`/`.jpg` exports live persistently in Supabase Storage rather than ephemeral container filesystems. |

### Cross-Domain Auth & Security Design
- All client requests use [src/lib/api-client.ts](src/lib/api-client.ts) (`apiFetch`, `apiUrl`, `resolveMediaUrl`) targeting `NEXT_PUBLIC_API_URL` (`https://<render-api>.onrender.com`) with `credentials: "include"`.
- On HTTPS split origins (`*.netlify.app` <-> `*.onrender.com`), [src/lib/auth/session.ts](src/lib/auth/session.ts) issues `HttpOnly; SameSite=None; Secure` cookies AND supports `Authorization: Bearer <token>` headers so browsers blocking third-party cookies (Safari ITP / Chrome Privacy Sandbox) stay authenticated across login, signup, and GitHub OAuth (`#lf_token` hash handoff absorbed once into `sessionStorage` and scrubbed from URL).
- Strict CORS is enforced in [src/middleware.ts](src/middleware.ts) for `/api/*` matching exact `CORS_ALLOWED_ORIGINS` / `FRONTEND_URL` origins with `Access-Control-Allow-Credentials: true`.

---

## 2. Step-by-Step Deployment Commands

### Step 1 — Configure Supabase (PostgreSQL + Storage)
1. Create a new Supabase project and note:
   - **Database URI (`DATABASE_URL`)**: Session or Transaction pooler Postgres connection string from *Project Settings -> Database* (ensure SSL is enabled; [src/lib/db/client.ts](src/lib/db/client.ts) automatically enables TLS for remote Postgres hosts).
   - **Project URL (`NEXT_PUBLIC_SUPABASE_URL`)**, **Anon Key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)**, and **Service Role Key (`SUPABASE_SERVICE_ROLE_KEY`)** from *Project Settings -> API*.
2. Apply database schema migrations using Supabase SQL Editor or `psql`:
   ```bash
   psql "$DATABASE_URL" -f supabase/migrations/001_initial_schema.sql
   psql "$DATABASE_URL" -f supabase/migrations/002_phase2_studio_upgrades.sql
   ```
   *(Alternatively, with `DATABASE_URL` exported locally, run `npm run db:migrate`.)*
3. Create the Supabase Storage bucket named `launchforge-assets` (**Public** read access recommended so `<video>`, `<audio>`, and `<img>` elements render without signed-URL expiry during preview playback).

---

### Step 2 — Deploy Render Backend API & Persistent Worker
Render reads [render.yaml](render.yaml) and builds the shared [Dockerfile](Dockerfile) containing Node 22, Chromium, shared libraries, fonts, and FFmpeg.

1. Push your repository to GitHub (never commit `.env` or `.env.local`).
2. In Render Dashboard -> **Blueprints** -> **New Blueprint Instance**, select your repository and approve creation of:
   - `launchforge-api` (Web Service)
   - `launchforge-worker` (Background Worker, `standard` 2GB RAM recommended for 1080p Chromium rendering)
3. Set the required `sync: false` secrets on **both** Render services:
   - `DATABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `OPENAI_API_KEY` (recommended; plus optional `ELEVENLABS_API_KEY`, `REPLICATE_API_TOKEN`, `RUNWAY_API_KEY`, `GITHUB_TOKEN`)
4. Set these additional variables on **`launchforge-api`**:
   - `API_BASE_URL=https://<your-render-api>.onrender.com`
   - `FRONTEND_URL=https://<your-netlify-site>.netlify.app` *(update right after Netlify gives your domain)*
   - `CORS_ALLOWED_ORIGINS=https://<your-netlify-site>.netlify.app`
   - Optional GitHub OAuth: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (set GitHub OAuth **Authorization callback URL** to `https://<your-render-api>.onrender.com/api/auth/github/callback`)
5. Verify Render API health once live:
   ```bash
   curl https://<your-render-api>.onrender.com/api/health
   ```
   Confirm HTTP `200` with `"database": { "ok": true, "mode": "postgres" }`, `"storage": { "ok": true, "mode": "supabase" }`, and `"ffmpeg": { "ok": true }`.

---

### Step 3 — Deploy Frontend on Netlify
1. Connect the same GitHub repository in Netlify (or deploy via Netlify CLI):
   ```bash
   npm install -g netlify-cli
   netlify login
   netlify init
   ```
2. Set Netlify Environment Variables (Site Configuration -> Environment Variables):
   ```text
   DEPLOY_ROLE=frontend
   NEXT_PUBLIC_API_URL=https://<your-render-api>.onrender.com
   NEXT_PUBLIC_APP_URL=https://<your-netlify-site>.netlify.app
   ```
   *(Do NOT place `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_AUTH_SECRET`, or `OPENAI_API_KEY` on Netlify.)*
3. Trigger deploy:
   ```bash
   netlify deploy --build --prod
   ```
4. Copy the live Netlify URL (`https://<your-netlify-site>.netlify.app`) back into Render `launchforge-api`'s `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` and trigger a fast env reload/deploy if needed.

---

### Step 4 — Seed Optional Demo Account & Smoke Test
1. Optionally seed the demo account into Supabase Postgres (from a machine with `DATABASE_URL` set):
   ```bash
   DATABASE_URL="postgresql://..." npm run db:seed
   ```
2. On your live Netlify URL, test the full pipeline end-to-end:
   - Sign up or log in -> verify `/dashboard` loads without CORS errors.
   - Create advertisement from a public GitHub repo + public website -> inspect AI product summary + Playwright screenshots stored in Supabase Storage.
   - Generate storyboard + voiceover/music -> enqueue `1080p` MP4 render -> confirm Render Worker claims job in `render_jobs` and uploads final MP4/thumbnail to Supabase Storage -> play & download MP4 cleanly from Export page.

---

## 3. Remaining Production Blockers & Caveats

Because verification in this workspace ran locally without live Netlify, Render, or Supabase credentials connected:
1. **Unverified Cloud Provisioning:** Live connectivity against hosted Supabase Postgres Pooler, Supabase Storage bucket permissions, Render Docker builds, and live Netlify HTTPS cross-origin headers must be smoke-tested after setting cloud environment variables.
2. **Container Build Verification Required:** `Dockerfile` has not been built via `docker build` locally if Docker daemon is not running in your cloud build test yet; Render will run `docker build` during Blueprint creation (watch the first build log for `chromium` / `ffmpeg` layer completion).
3. **Worker RAM Requirement:** Remotion `@remotion/renderer` launches Chromium to encode `1920x1080` frames. Do NOT downgrade `launchforge-worker` below `2 GB` RAM (`standard` plan) or lower `REMOTION_CONCURRENCY=1`, otherwise multi-tab Chromium encoding can OOM on 512 MB instances.
4. **Supabase Bucket Visibility:** Ensure `launchforge-assets` is created as a **Public** bucket in Supabase Storage before rendering or uploading assets (`getPublicUrl` is returned to `<video>`, `<audio>`, and `<img>` tags).
5. **External API Rate Limits & Costs:** AI analysis, OpenAI TTS/Images, ElevenLabs, Runway, Replicate, and private GitHub repos depend on setting valid paid keys on the Render services; without them, LaunchForge falls back cleanly to deterministic analysis + `local-ffmpeg-ambient-synth` audio.

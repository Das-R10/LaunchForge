export const CORE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'email',
  avatar_url TEXT,
  github_username TEXT,
  github_token_encrypted TEXT,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'creator', 'pro', 'agency')),
  credit_balance INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'creator', 'pro', 'agency')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trialing', 'past_due', 'canceled')),
  monthly_credits INTEGER NOT NULL DEFAULT 100,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tagline TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'analyzing', 'analyzed', 'concept_selected', 'storyboard_ready', 'assets_ready', 'rendering', 'completed', 'failed')),
  source_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  github_url TEXT,
  website_url TEXT,
  manual_input JSONB NOT NULL DEFAULT '{}'::jsonb,
  brand_kit JSONB NOT NULL DEFAULT '{}'::jsonb,
  active_concept_id UUID,
  active_storyboard_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at DESC);

CREATE TABLE IF NOT EXISTS product_analyses (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  model_used TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  evidence_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  report_json JSONB NOT NULL,
  raw_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_analyses_project_id ON product_analyses(project_id);
CREATE INDEX IF NOT EXISTS idx_product_analyses_user_id ON product_analyses(user_id);

CREATE TABLE IF NOT EXISTS creative_concepts (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  concept_key TEXT NOT NULL,
  title TEXT NOT NULL,
  rationale TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  hook TEXT NOT NULL,
  script TEXT NOT NULL,
  visual_direction TEXT NOT NULL,
  cta TEXT NOT NULL,
  estimated_duration_sec INTEGER NOT NULL DEFAULT 20,
  is_selected BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_creative_concepts_project_id ON creative_concepts(project_id);
CREATE INDEX IF NOT EXISTS idx_creative_concepts_user_id ON creative_concepts(user_id);

CREATE TABLE IF NOT EXISTS storyboards (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  concept_id UUID REFERENCES creative_concepts(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9', '9:16', '1:1')),
  target_duration_sec INTEGER NOT NULL DEFAULT 20 CHECK (target_duration_sec IN (15, 20, 30)),
  fps INTEGER NOT NULL DEFAULT 30 CHECK (fps IN (24, 30)),
  music_mood TEXT DEFAULT 'energetic-synth',
  voice_style TEXT DEFAULT 'onyx',
  visual_style TEXT NOT NULL DEFAULT 'cinematic-dark',
  music_volume DOUBLE PRECISION NOT NULL DEFAULT 0.25,
  voice_volume DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  music_fade_in_sec DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  music_fade_out_sec DOUBLE PRECISION NOT NULL DEFAULT 1.5,
  quality_report JSONB,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_storyboards_project_id ON storyboards(project_id);
CREATE INDEX IF NOT EXISTS idx_storyboards_user_id ON storyboards(user_id);

CREATE TABLE IF NOT EXISTS storyboard_scenes (
  id UUID PRIMARY KEY,
  storyboard_id UUID NOT NULL REFERENCES storyboards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scene_number INTEGER NOT NULL,
  start_sec DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration_sec DOUBLE PRECISION NOT NULL DEFAULT 4,
  narration TEXT NOT NULL DEFAULT '',
  on_screen_text TEXT NOT NULL DEFAULT '',
  sub_text TEXT NOT NULL DEFAULT '',
  visual_description TEXT NOT NULL DEFAULT '',
  background_style TEXT NOT NULL DEFAULT 'charcoal-glow',
  animation_type TEXT NOT NULL DEFAULT 'spring-up',
  transition_type TEXT NOT NULL DEFAULT 'crossfade',
  template_component TEXT NOT NULL DEFAULT 'ProductReveal',
  asset_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_storyboard_scenes_storyboard_id ON storyboard_scenes(storyboard_id, scene_number);
CREATE INDEX IF NOT EXISTS idx_storyboard_scenes_user_id ON storyboard_scenes(user_id);

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video', 'voice', 'music', 'screenshot', 'logo', 'thumbnail')),
  provider TEXT NOT NULL,
  name TEXT NOT NULL,
  prompt TEXT,
  storage_key TEXT NOT NULL,
  public_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  duration_sec DOUBLE PRECISION,
  file_size_bytes BIGINT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assets_project_id ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_assets_user_id ON assets(user_id);
CREATE INDEX IF NOT EXISTS idx_assets_kind ON assets(project_id, kind);

CREATE TABLE IF NOT EXISTS render_jobs (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  storyboard_id UUID NOT NULL REFERENCES storyboards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  stage TEXT NOT NULL DEFAULT 'queued',
  attempt INTEGER NOT NULL DEFAULT 1,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  aspect_ratio TEXT NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9', '9:16', '1:1')),
  resolution TEXT NOT NULL DEFAULT '1080p',
  fps INTEGER NOT NULL DEFAULT 30 CHECK (fps IN (24, 30)),
  watermarked BOOLEAN NOT NULL DEFAULT FALSE,
  logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  error_message TEXT,
  worker_id TEXT,
  heartbeat_at TIMESTAMPTZ,
  visual_style TEXT NOT NULL DEFAULT 'cinematic-dark',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_render_jobs_project_id ON render_jobs(project_id);
CREATE INDEX IF NOT EXISTS idx_render_jobs_user_id ON render_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_render_jobs_status ON render_jobs(status);

CREATE TABLE IF NOT EXISTS render_outputs (
  id UUID PRIMARY KEY,
  render_job_id UUID NOT NULL REFERENCES render_jobs(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  format TEXT NOT NULL DEFAULT 'mp4',
  aspect_ratio TEXT NOT NULL,
  resolution TEXT NOT NULL,
  fps INTEGER NOT NULL,
  duration_sec DOUBLE PRECISION NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  storage_key TEXT NOT NULL,
  download_url TEXT NOT NULL,
  thumbnail_url TEXT,
  watermarked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_render_outputs_project_id ON render_outputs(project_id);
CREATE INDEX IF NOT EXISTS idx_render_outputs_user_id ON render_outputs(user_id);

CREATE TABLE IF NOT EXISTS campaign_copy (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  render_output_id UUID REFERENCES render_outputs(id) ON DELETE SET NULL,
  alternative_hooks JSONB NOT NULL DEFAULT '[]'::jsonb,
  instagram_caption TEXT NOT NULL,
  linkedin_announcement TEXT NOT NULL,
  youtube_title TEXT NOT NULL,
  youtube_description TEXT NOT NULL,
  product_hunt_tagline TEXT NOT NULL,
  hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
  short_description TEXT NOT NULL,
  thumbnail_asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_copy_project_id ON campaign_copy(project_id);
CREATE INDEX IF NOT EXISTS idx_campaign_copy_user_id ON campaign_copy(user_id);

CREATE TABLE IF NOT EXISTS usage_transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  credits_delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  provider TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_transactions_user_id ON usage_transactions(user_id, created_at DESC);

ALTER TABLE storyboards ADD COLUMN IF NOT EXISTS visual_style TEXT NOT NULL DEFAULT 'cinematic-dark';
ALTER TABLE storyboards ADD COLUMN IF NOT EXISTS music_volume DOUBLE PRECISION NOT NULL DEFAULT 0.25;
ALTER TABLE storyboards ADD COLUMN IF NOT EXISTS voice_volume DOUBLE PRECISION NOT NULL DEFAULT 1.0;
ALTER TABLE storyboards ADD COLUMN IF NOT EXISTS music_fade_in_sec DOUBLE PRECISION NOT NULL DEFAULT 0.8;
ALTER TABLE storyboards ADD COLUMN IF NOT EXISTS music_fade_out_sec DOUBLE PRECISION NOT NULL DEFAULT 1.5;
ALTER TABLE storyboards ADD COLUMN IF NOT EXISTS quality_report JSONB;
ALTER TABLE render_jobs ADD COLUMN IF NOT EXISTS worker_id TEXT;
ALTER TABLE render_jobs ADD COLUMN IF NOT EXISTS heartbeat_at TIMESTAMPTZ;
ALTER TABLE render_jobs ADD COLUMN IF NOT EXISTS visual_style TEXT NOT NULL DEFAULT 'cinematic-dark';
ALTER TABLE usage_transactions ADD COLUMN IF NOT EXISTS cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE usage_transactions ADD COLUMN IF NOT EXISTS provider TEXT;
`;

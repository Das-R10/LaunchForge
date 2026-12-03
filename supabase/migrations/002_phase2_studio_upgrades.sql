-- LaunchForge AI — Phase 2 Studio, Quality, Cost & Worker Upgrades
ALTER TABLE storyboards
  ADD COLUMN IF NOT EXISTS visual_style TEXT NOT NULL DEFAULT 'cinematic-dark',
  ADD COLUMN IF NOT EXISTS music_volume DOUBLE PRECISION NOT NULL DEFAULT 0.25,
  ADD COLUMN IF NOT EXISTS voice_volume DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS music_fade_in_sec DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  ADD COLUMN IF NOT EXISTS music_fade_out_sec DOUBLE PRECISION NOT NULL DEFAULT 1.5,
  ADD COLUMN IF NOT EXISTS quality_report JSONB;

ALTER TABLE render_jobs
  ADD COLUMN IF NOT EXISTS worker_id TEXT,
  ADD COLUMN IF NOT EXISTS heartbeat_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS visual_style TEXT NOT NULL DEFAULT 'cinematic-dark';

ALTER TABLE usage_transactions
  ADD COLUMN IF NOT EXISTS cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS provider TEXT;

CREATE INDEX IF NOT EXISTS idx_render_jobs_queued_claim ON render_jobs(status, heartbeat_at, created_at);

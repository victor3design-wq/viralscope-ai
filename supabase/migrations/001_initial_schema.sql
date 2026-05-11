-- ============================================================
-- VIRALSCOPE AI — Supabase Schema
-- Run this in Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Plans ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS plans (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL UNIQUE,   -- 'free' | 'pro' | 'premium'
  display_name    TEXT NOT NULL,
  price_eur_cents INTEGER NOT NULL DEFAULT 0,
  credits         INTEGER NOT NULL,
  max_searches    INTEGER,                -- NULL = unlimited
  max_ai_analyses INTEGER,
  stripe_price_id TEXT,
  features        JSONB NOT NULL DEFAULT '[]',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed plans
INSERT INTO plans (name, display_name, price_eur_cents, credits, max_searches, max_ai_analyses, features) VALUES
  ('free',    'Free',    0,    100,    5,    3,  '["100 créditos", "5 búsquedas/mes", "3 análisis IA", "Historial 7 días"]'),
  ('pro',     'Pro',     2900, 84000,  NULL, NULL,'["84.000 créditos/mes", "Búsquedas ilimitadas", "Análisis IA avanzados", "Explorador de nichos", "Exportación CSV", "Soporte prioritario"]'),
  ('premium', 'Premium', 7900, 500000, NULL, NULL,'["500.000 créditos/mes", "Análisis masivo", "API access", "5 usuarios", "Webhooks"]')
ON CONFLICT (name) DO NOTHING;

-- ── Users (extends Supabase auth.users) ───────────────────────
CREATE TABLE IF NOT EXISTS user_profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email        TEXT,
  full_name    TEXT,
  avatar_url   TEXT,
  plan_name    TEXT NOT NULL DEFAULT 'free' REFERENCES plans(name),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Credits ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS credits (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id        UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_name      TEXT NOT NULL DEFAULT 'free',
  total_credits  INTEGER NOT NULL DEFAULT 100,
  used_credits   INTEGER NOT NULL DEFAULT 0,
  reset_date     TIMESTAMPTZ NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action       TEXT NOT NULL,  -- 'search' | 'ai_analysis' | 'ideas_gen' | 'titles_gen' | 'thumbnail_analysis'
  credits_used INTEGER NOT NULL,
  metadata     JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Searches ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS searches (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  keyword             TEXT NOT NULL,
  filters             JSONB NOT NULL DEFAULT '{}',
  result_count        INTEGER NOT NULL DEFAULT 0,
  opportunities_count INTEGER NOT NULL DEFAULT 0,
  credits_used        INTEGER NOT NULL DEFAULT 5,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Videos ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS videos (
  id               TEXT PRIMARY KEY,   -- YouTube video ID
  search_id        UUID REFERENCES searches(id) ON DELETE SET NULL,
  user_id          UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  channel_id       TEXT NOT NULL,
  channel_title    TEXT NOT NULL,
  channel_subs     INTEGER NOT NULL DEFAULT 0,
  view_count       BIGINT NOT NULL DEFAULT 0,
  views_per_day    INTEGER NOT NULL DEFAULT 0,
  outlier_score    DECIMAL(6,2) NOT NULL DEFAULT 0,
  outlier_category TEXT NOT NULL DEFAULT 'normal',
  is_opportunity   BOOLEAN NOT NULL DEFAULT FALSE,
  thumbnail_url    TEXT,
  published_at     TIMESTAMPTZ,
  duration         TEXT,
  tags             JSONB DEFAULT '[]',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Channels ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS channels (
  id                  TEXT PRIMARY KEY,  -- YouTube channel ID
  title               TEXT NOT NULL,
  subscriber_count    INTEGER NOT NULL DEFAULT 0,
  video_count         INTEGER NOT NULL DEFAULT 0,
  view_count          BIGINT NOT NULL DEFAULT 0,
  avg_views_per_video INTEGER NOT NULL DEFAULT 0,
  country             TEXT,
  thumbnail_url       TEXT,
  last_updated        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Video Analysis ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS video_analysis (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  video_id            TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  why_it_worked       TEXT,
  hook_type           TEXT,
  title_structure     TEXT,
  main_promise        TEXT,
  dominant_emotion    TEXT,
  target_audience     TEXT,
  replicable_format   TEXT,
  similar_ideas       JSONB DEFAULT '[]',
  opportunity_score   INTEGER DEFAULT 0,
  analysis_model      TEXT DEFAULT 'claude-sonnet-4',
  credits_used        INTEGER DEFAULT 3,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Generated Ideas ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS generated_ideas (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_keyword       TEXT NOT NULL,
  video_ideas          JSONB DEFAULT '[]',
  title_alternatives   JSONB DEFAULT '[]',
  hooks                JSONB DEFAULT '[]',
  storytelling_angles  JSONB DEFAULT '[]',
  shorts_formats       JSONB DEFAULT '[]',
  long_video_formats   JSONB DEFAULT '[]',
  credits_used         INTEGER DEFAULT 5,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Niches ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS niches (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                 TEXT NOT NULL,
  keywords             JSONB DEFAULT '[]',
  video_count          INTEGER DEFAULT 0,
  avg_views            BIGINT DEFAULT 0,
  avg_outlier_score    DECIMAL(4,2) DEFAULT 0,
  competition_level    TEXT DEFAULT 'medium',  -- low | medium | high
  growth_potential     TEXT DEFAULT 'medium',
  monetization_level   TEXT DEFAULT 'medium',
  estimated_cpm        DECIMAL(5,2) DEFAULT 5.00,
  last_updated         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Thumbnail Prompts ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS thumbnail_prompts (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id          TEXT REFERENCES videos(id) ON DELETE SET NULL,
  visual_description TEXT,
  pattern_used      TEXT,
  dominant_colors   JSONB DEFAULT '[]',
  visual_emotion    TEXT,
  text_overlay      TEXT,
  composition       TEXT,
  base_prompt       TEXT NOT NULL,
  prompt_variations JSONB DEFAULT '[]',
  credits_used      INTEGER DEFAULT 2,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Stripe Subscriptions ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS stripe_subscriptions (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id    TEXT NOT NULL UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  stripe_price_id       TEXT,
  plan_name             TEXT NOT NULL DEFAULT 'free',
  status                TEXT NOT NULL DEFAULT 'active',
  current_period_end    TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes ───────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_searches_user_id ON searches(user_id);
CREATE INDEX IF NOT EXISTS idx_searches_created_at ON searches(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_search_id ON videos(search_id);
CREATE INDEX IF NOT EXISTS idx_videos_outlier ON videos(outlier_score DESC);
CREATE INDEX IF NOT EXISTS idx_videos_is_opportunity ON videos(is_opportunity);
CREATE INDEX IF NOT EXISTS idx_video_analysis_video_id ON video_analysis(video_id);
CREATE INDEX IF NOT EXISTS idx_generated_ideas_user_id ON generated_ideas(user_id);
CREATE INDEX IF NOT EXISTS idx_niches_user_id ON niches(user_id);
CREATE INDEX IF NOT EXISTS idx_credits_user_id ON credits(user_id);

-- ── Row Level Security ────────────────────────────────────────
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE niches ENABLE ROW LEVEL SECURITY;
ALTER TABLE thumbnail_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can only see their own data
CREATE POLICY "Users own data" ON user_profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "Users own credits" ON credits FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own searches" ON searches FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own videos" ON videos FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own analysis" ON video_analysis FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own ideas" ON generated_ideas FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own niches" ON niches FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own thumbnails" ON thumbnail_prompts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own subscriptions" ON stripe_subscriptions FOR ALL USING (auth.uid() = user_id);

-- ── Auth Trigger: init credits on signup ──────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Create profile
  INSERT INTO public.user_profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');

  -- Init free credits
  INSERT INTO public.credits (user_id, plan_name, total_credits, used_credits, reset_date)
  VALUES (NEW.id, 'free', 100, 0, NOW() + INTERVAL '30 days');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

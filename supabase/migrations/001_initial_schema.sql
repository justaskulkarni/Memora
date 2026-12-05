-- ================================================================
-- Memora: Initial Database Schema
-- Run this in the Supabase SQL Editor
-- ================================================================

-- ----------------------------------------------------------------
-- 1. PROFILES
-- Synced from auth.users via trigger
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  color       TEXT NOT NULL DEFAULT '#6366f1',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS categories_user_id_idx ON public.categories(user_id);

-- ----------------------------------------------------------------
-- 3. LEARNING UNITS
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.learning_units (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id      UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  description      TEXT,
  notes            TEXT NOT NULL DEFAULT '',
  resource_url     TEXT,
  recall_prompt    TEXT,
  revision_mode    TEXT NOT NULL DEFAULT 'active_recall'
                     CHECK (revision_mode IN ('active_recall', 'read')),
  stage            INTEGER NOT NULL DEFAULT 1 CHECK (stage >= 1),
  next_revision_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_revised_at  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS lu_user_id_idx          ON public.learning_units(user_id);
CREATE INDEX IF NOT EXISTS lu_next_revision_idx    ON public.learning_units(user_id, next_revision_at);
CREATE INDEX IF NOT EXISTS lu_category_idx         ON public.learning_units(category_id);
CREATE INDEX IF NOT EXISTS lu_created_at_idx       ON public.learning_units(user_id, created_at DESC);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lu_set_updated_at ON public.learning_units;
CREATE TRIGGER lu_set_updated_at
  BEFORE UPDATE ON public.learning_units
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------
-- 4. REVISION HISTORY
-- Never overwritten — append-only
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.revision_history (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learning_unit_id UUID NOT NULL REFERENCES public.learning_units(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating           TEXT NOT NULL CHECK (rating IN ('again', 'hard', 'good', 'easy')),
  stage_before     INTEGER NOT NULL,
  stage_after      INTEGER NOT NULL,
  interval_days    INTEGER NOT NULL,
  revised_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS rh_user_id_idx          ON public.revision_history(user_id);
CREATE INDEX IF NOT EXISTS rh_unit_id_idx          ON public.revision_history(learning_unit_id);
CREATE INDEX IF NOT EXISTS rh_revised_at_idx       ON public.revision_history(user_id, revised_at DESC);

-- ================================================================
-- ROW LEVEL SECURITY
-- ================================================================

-- profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile"   ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- categories
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own categories" ON public.categories FOR ALL USING (auth.uid() = user_id);

-- learning_units
ALTER TABLE public.learning_units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own units" ON public.learning_units FOR ALL USING (auth.uid() = user_id);

-- revision_history
ALTER TABLE public.revision_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own history"   ON public.revision_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own history" ON public.revision_history FOR INSERT WITH CHECK (auth.uid() = user_id);
-- Note: revision_history is append-only (no UPDATE/DELETE policies)

-- ================================================================
-- OPTIONAL: Seed default categories for the user
-- (Run after signing in with your Google account)
-- Replace 'YOUR_USER_ID' with your actual auth.users UUID
-- ================================================================
/*
INSERT INTO public.categories (user_id, name, color) VALUES
  ('YOUR_USER_ID', 'System Design', '#6366f1'),
  ('YOUR_USER_ID', 'Computer Science Fundamentals', '#8b5cf6'),
  ('YOUR_USER_ID', 'Operating Systems', '#3b82f6'),
  ('YOUR_USER_ID', 'DBMS', '#06b6d4'),
  ('YOUR_USER_ID', 'Computer Networks', '#14b8a6'),
  ('YOUR_USER_ID', 'Programming Languages', '#22c55e'),
  ('YOUR_USER_ID', 'Software Design Patterns', '#f97316'),
  ('YOUR_USER_ID', 'Cloud Computing', '#eab308'),
  ('YOUR_USER_ID', 'General', '#a1a1aa');
*/

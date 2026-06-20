-- ============================================================================
-- Our Infinite Notebook — Database Schema
-- ============================================================================
-- Run this in your Supabase SQL Editor to set up all tables.
-- ============================================================================

-- Notebooks
CREATE TABLE IF NOT EXISTS notebooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code_hash TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Members (max 2 per notebook, enforced by trigger)
CREATE TABLE IF NOT EXISTS notebook_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id UUID REFERENCES notebooks(id) ON DELETE CASCADE,
  user_token TEXT NOT NULL,
  display_name TEXT NOT NULL,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(notebook_id, user_token)
);

-- Enforce max 2 members per notebook
CREATE OR REPLACE FUNCTION check_max_members()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM notebook_members WHERE notebook_id = NEW.notebook_id) >= 2 THEN
    RAISE EXCEPTION 'Notebook already has 2 members';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_max_members
  BEFORE INSERT ON notebook_members
  FOR EACH ROW EXECUTE FUNCTION check_max_members();

-- Canvas elements (text, images, decorations, polaroids)
CREATE TABLE IF NOT EXISTS canvas_elements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id UUID REFERENCES notebooks(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('text', 'image', 'decoration', 'polaroid')),
  data JSONB NOT NULL,
  position_x FLOAT NOT NULL DEFAULT 0,
  position_y FLOAT NOT NULL DEFAULT 0,
  rotation FLOAT NOT NULL DEFAULT 0,
  scale_x FLOAT NOT NULL DEFAULT 1,
  scale_y FLOAT NOT NULL DEFAULT 1,
  z_index INTEGER NOT NULL DEFAULT 0,
  created_by TEXT, -- No FK — app-level auth only
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Spatial index for viewport culling performance
CREATE INDEX IF NOT EXISTS canvas_elements_position ON canvas_elements (position_x, position_y);
CREATE INDEX IF NOT EXISTS canvas_elements_notebook ON canvas_elements (notebook_id);

-- Strokes (freehand drawing)
CREATE TABLE IF NOT EXISTS strokes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notebook_id UUID REFERENCES notebooks(id) ON DELETE CASCADE,
  points JSONB NOT NULL,
  tool TEXT NOT NULL,
  color TEXT NOT NULL,
  size FLOAT NOT NULL,
  opacity FLOAT NOT NULL DEFAULT 1,
  bounding_box JSONB,
  created_by TEXT, -- No FK — app-level auth only
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS strokes_notebook ON strokes (notebook_id);

-- Auto-update updated_at on canvas_elements
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER canvas_elements_updated_at
  BEFORE UPDATE ON canvas_elements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Row Level Security
ALTER TABLE notebooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notebook_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_elements ENABLE ROW LEVEL SECURITY;
ALTER TABLE strokes ENABLE ROW LEVEL SECURITY;

-- RLS Policies — fully permissive since auth is handled at app level
-- (both users share a link, no Supabase auth — anon key used)

-- Notebooks: allow read, create, and update
CREATE POLICY "Allow all on notebooks"
  ON notebooks FOR ALL
  USING (true)
  WITH CHECK (true);

-- Members: allow all operations
CREATE POLICY "Allow all on notebook_members"
  ON notebook_members FOR ALL
  USING (true)
  WITH CHECK (true);

-- Canvas elements: allow all operations
CREATE POLICY "Allow all on canvas_elements"
  ON canvas_elements FOR ALL
  USING (true)
  WITH CHECK (true);

-- Strokes: allow all operations
CREATE POLICY "Allow all on strokes"
  ON strokes FOR ALL
  USING (true)
  WITH CHECK (true);

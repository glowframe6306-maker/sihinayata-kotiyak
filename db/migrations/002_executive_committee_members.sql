CREATE TABLE IF NOT EXISTS executive_committee_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (btrim(full_name) <> '' AND char_length(full_name) <= 200),
  position TEXT NOT NULL CHECK (btrim(position) <> '' AND char_length(position) <= 200),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  photo_url TEXT NOT NULL DEFAULT '',
  photo_pathname TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

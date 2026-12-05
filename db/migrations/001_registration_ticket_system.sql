CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE SEQUENCE IF NOT EXISTS registration_ticket_number_seq;

CREATE TABLE IF NOT EXISTS registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key UUID NOT NULL UNIQUE,
  submission_token_hash CHAR(64) NOT NULL,
  ticket_number TEXT UNIQUE,
  full_name TEXT NOT NULL,
  age TEXT NOT NULL,
  phone TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Individual', 'Couple', 'Family')),
  dream TEXT NOT NULL,
  terms_accepted_at TIMESTAMPTZ NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_state TEXT NOT NULL DEFAULT 'pending_upload'
    CHECK (submission_state IN ('pending_upload', 'submitted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  draft_expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS registrations_submitted_at_idx
  ON registrations (submitted_at DESC)
  WHERE submission_state = 'submitted';
CREATE INDEX IF NOT EXISTS registrations_name_trgm_idx
  ON registrations USING GIN (full_name gin_trgm_ops)
  WHERE submission_state = 'submitted';
CREATE INDEX IF NOT EXISTS registrations_phone_trgm_idx
  ON registrations USING GIN (phone gin_trgm_ops)
  WHERE submission_state = 'submitted';
CREATE INDEX IF NOT EXISTS registrations_ticket_trgm_idx
  ON registrations USING GIN (ticket_number gin_trgm_ops)
  WHERE submission_state = 'submitted';

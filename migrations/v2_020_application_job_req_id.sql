-- v2_020_application_job_req_id.sql
-- Adds an optional job requisition identifier to applications.

-- ============================================================
-- UP
-- ============================================================

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS job_req_id TEXT
  CHECK (job_req_id IS NULL OR char_length(job_req_id) <= 25);

-- ============================================================
-- DOWN
-- ============================================================

ALTER TABLE applications
  DROP COLUMN IF EXISTS job_req_id;

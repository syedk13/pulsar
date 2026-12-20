-- Pulsar migration 5: one stored review per check-in and model version.
-- POST /analyze now upserts on (checkin_id, model_version), so a retry or a double tap
-- updates the existing anomaly_results row instead of adding a second one.
-- Apply after 20261123010000_one_checkin_per_day.sql. Safe to re-run.

-- 1. Remove duplicates the old delete-then-insert could leave behind (two overlapping
--    requests). Keep the newest row per (checkin_id, model_version).
delete from public.anomaly_results a
using public.anomaly_results b
where a.checkin_id is not null
  and a.checkin_id = b.checkin_id
  and a.model_version = b.model_version
  and (a.created_at, a.id) < (b.created_at, b.id);

-- 2. The constraint the upsert targets. A plain (not partial) unique index, because
--    PostgREST's on_conflict cannot name an index predicate. Rows with a null checkin_id
--    (a profile with no check-ins yet) are not constrained: NULLs are distinct.
create unique index if not exists anomaly_results_checkin_model_uidx
  on public.anomaly_results (checkin_id, model_version);

-- 3. The unique index leads with checkin_id, so the plain lookup index is redundant.
drop index if exists public.anomaly_results_checkin_idx;

"""Data access for /analyze, /profiles/{id}/trends and /mission-context. Server-side only:
uses SUPABASE_SECRET_KEY, which bypasses RLS, so every crew query filters by profile
explicitly. Tests swap in a fake via FastAPI dependency overrides and never touch the network."""

import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from functools import cached_property
from typing import Any, Protocol

from app.config import Settings
from app.context import SERIES_TYPES, Reading, SeriesMeta
from app.errors import ServiceUnavailable
from app.ml import AnalysisResult, Checkin
from app.schemas import MissionEventOut
from app.trends import HistoryCheckin

CHECKIN_COLUMNS = "id, recorded_at, sleep_duration_hours, resting_heart_rate, mood_rating"


class AnalysisRepository(Protocol):
    def profile_owned_by(self, profile_id: str, user_id: str) -> bool: ...

    def get_checkin(self, profile_id: str, checkin_id: str) -> Checkin | None: ...

    def latest_checkin(self, profile_id: str) -> Checkin | None: ...

    def checkins_before(self, profile_id: str, before: datetime, limit: int) -> list[Checkin]:
        """Up to `limit` check-ins recorded before `before`, oldest first."""
        ...

    def save_result(self, profile_id: str, result: AnalysisResult) -> None:
        """Store the result. Idempotent: one row per (check-in, model version), or per
        (profile, model version) when there is no check-in; saving again updates it."""
        ...


class TrendsRepository(Protocol):
    def profile_owned_by(self, profile_id: str, user_id: str) -> bool: ...

    def checkin_history(self, profile_id: str) -> list[HistoryCheckin]:
        """Every check-in of the profile with its provenance, oldest first."""
        ...


class ContextRepository(Protocol):
    def environment(self) -> tuple[dict[str, list[Reading]], dict[str, SeriesMeta]]:
        """Readings per measurement type (oldest first) and each series' latest metadata."""
        ...

    def mission_events(self) -> list[MissionEventOut]: ...


PAGE_SIZE = 1000  # PostgREST's default max rows per request
ENVIRONMENT_CACHE_SECONDS = 300  # environment data changes only when new readings are loaded


def _num(value: Any) -> float | None:
    return None if value is None else float(value)


def checkin_from_row(row: dict[str, Any]) -> Checkin:
    return Checkin(
        id=row["id"],
        recorded_at=datetime.fromisoformat(row["recorded_at"]),
        sleep_duration_hours=_num(row["sleep_duration_hours"]),
        resting_heart_rate=_num(row["resting_heart_rate"]),
        mood_rating=_num(row["mood_rating"]),
    )


RESULT_CONFLICT_KEY = "checkin_id,model_version"


def result_row(profile_id: str, result: AnalysisResult) -> dict[str, Any]:
    return {
        "profile_id": profile_id,
        "checkin_id": result.checkin_id,
        "score": result.score,
        "review_label": result.label,
        "explanation": result.details,
        "model_version": result.model_version,
    }


class SupabaseRepository:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._env_lock = threading.Lock()
        self._env_cache: tuple[float, Any] | None = None

    @cached_property
    def _client(self):
        if not (self._settings.supabase_url and self._settings.supabase_secret_key):
            raise ServiceUnavailable("SUPABASE_URL and SUPABASE_SECRET_KEY must be set.")
        from supabase import create_client

        return create_client(self._settings.supabase_url, self._settings.supabase_secret_key)

    def _run(self, query):
        try:
            return query.execute().data
        except ServiceUnavailable:
            raise
        except Exception as exc:  # network or PostgREST error
            raise ServiceUnavailable("Database request failed.") from exc

    def profile_owned_by(self, profile_id: str, user_id: str) -> bool:
        rows = self._run(
            self._client.table("crew_profiles")
            .select("id")
            .eq("id", profile_id)
            .eq("user_id", user_id)
            .limit(1)
        )
        return bool(rows)

    def get_checkin(self, profile_id: str, checkin_id: str) -> Checkin | None:
        rows = self._run(
            self._client.table("health_checkins")
            .select(CHECKIN_COLUMNS)
            .eq("profile_id", profile_id)
            .eq("id", checkin_id)
            .limit(1)
        )
        return checkin_from_row(rows[0]) if rows else None

    def latest_checkin(self, profile_id: str) -> Checkin | None:
        rows = self._run(
            self._client.table("health_checkins")
            .select(CHECKIN_COLUMNS)
            .eq("profile_id", profile_id)
            .order("recorded_at", desc=True)
            .limit(1)
        )
        return checkin_from_row(rows[0]) if rows else None

    def checkins_before(self, profile_id: str, before: datetime, limit: int) -> list[Checkin]:
        rows = self._run(
            self._client.table("health_checkins")
            .select(CHECKIN_COLUMNS)
            .eq("profile_id", profile_id)
            .lt("recorded_at", before.isoformat())
            .order("recorded_at", desc=True)
            .limit(limit)
        )
        return [checkin_from_row(r) for r in reversed(rows)]

    def save_result(self, profile_id: str, result: AnalysisResult) -> None:
        row = result_row(profile_id, result)
        if result.checkin_id:
            # One row per (check-in, model version), enforced by a unique index (migration 5).
            # A retry or a double tap updates that row; created_at becomes this analysis' time.
            row["created_at"] = datetime.now(UTC).isoformat()
            self._run(
                self._client.table("anomaly_results").upsert(row, on_conflict=RESULT_CONFLICT_KEY)
            )
            return
        # No check-ins yet: checkin_id is null, which a unique index cannot match.
        self._run(
            self._client.table("anomaly_results")
            .delete()
            .eq("profile_id", profile_id)
            .eq("model_version", result.model_version)
            .is_("checkin_id", "null")
        )
        self._run(self._client.table("anomaly_results").insert(row))

    # --- trends (M5) ---

    def checkin_history(self, profile_id: str) -> list[HistoryCheckin]:
        rows: list[dict[str, Any]] = []
        while True:
            page = self._run(
                self._client.table("health_checkins")
                .select(CHECKIN_COLUMNS + ", source, is_simulated")
                .eq("profile_id", profile_id)
                .order("recorded_at")
                .order("id")
                .range(len(rows), len(rows) + PAGE_SIZE - 1)
            )
            rows.extend(page)
            if len(page) < PAGE_SIZE:
                break
        return [HistoryCheckin(checkin_from_row(r), r["source"], r["is_simulated"]) for r in rows]

    # --- mission context (M5) ---

    def _readings_page(self, mtype: str, offset: int) -> list[dict[str, Any]]:
        return self._run(
            self._client.table("environment_readings")
            .select("recorded_at, value, is_stale")
            .eq("measurement_type", mtype)
            .order("recorded_at")
            .order("id")
            .range(offset, offset + PAGE_SIZE - 1)
        )

    def _series(
        self, mtype: str, pool: ThreadPoolExecutor
    ) -> tuple[list[Reading], SeriesMeta | None]:
        latest = self._run(
            self._client.table("environment_readings")
            .select("source, instrument, unit, location_context, is_simulated")
            .eq("measurement_type", mtype)
            .order("recorded_at", desc=True)
            .limit(1)
        )
        count = (
            self._client.table("environment_readings")
            .select("id", count="exact", head=True)
            .eq("measurement_type", mtype)
            .execute()
            .count
            or 0
        )
        pages = pool.map(lambda off: self._readings_page(mtype, off), range(0, count, PAGE_SIZE))
        readings = [
            Reading(datetime.fromisoformat(r["recorded_at"]), float(r["value"]), r["is_stale"])
            for page in pages
            for r in page
        ]
        meta = SeriesMeta(**latest[0]) if latest else None
        return readings, meta

    def environment(self) -> tuple[dict[str, list[Reading]], dict[str, SeriesMeta]]:
        with self._env_lock:
            cache = self._env_cache
            if cache and time.monotonic() - cache[0] < ENVIRONMENT_CACHE_SECONDS:
                return cache[1]
            readings: dict[str, list[Reading]] = {}
            meta: dict[str, SeriesMeta] = {}
            try:
                with ThreadPoolExecutor(max_workers=8) as pool:
                    for mtype in SERIES_TYPES:
                        rs, m = self._series(mtype, pool)
                        readings[mtype] = rs
                        if m:
                            meta[mtype] = m
            except ServiceUnavailable:
                raise
            except Exception as exc:
                raise ServiceUnavailable("Database request failed.") from exc
            self._env_cache = (time.monotonic(), (readings, meta))
            return readings, meta

    def mission_events(self) -> list[MissionEventOut]:
        rows = self._run(
            self._client.table("mission_events")
            .select("event_type, level, start_time, end_time, source, is_simulated, link")
            .order("start_time")
            .limit(PAGE_SIZE)
        )
        return [MissionEventOut(**r) for r in rows]

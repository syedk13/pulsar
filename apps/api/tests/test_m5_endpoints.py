"""GET /profiles/{id}/trends and GET /mission-context (M5), with fakes and the in-process
synthetic dataset (seed 2026). No network."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.context import Reading, SeriesMeta, build_context, hourly
from app.main import (
    app,
    get_auth_verifier,
    get_context_repository,
    get_trends_repository,
    utc_now,
)
from app.ml import MODEL_VERSION, Checkin, analyze_checkin
from app.schemas import MissionContextResponse, MissionEventOut, TrendsResponse
from app.synthetic import generate
from app.synthetic.config import DEFAULT_SEED
from app.trends import USUAL_BAND_SPREADS, HistoryCheckin, review_history
from tests.conftest import steady

USER_A, USER_B = "user-a", "user-b"
PROFILE_A, PROFILE_B = str(uuid4()), str(uuid4())
AUTH = {"Authorization": "Bearer token-a"}


@pytest.fixture(scope="module")
def dataset():
    return generate(DEFAULT_SEED)


def _dt(value: str | datetime) -> datetime:
    return value if isinstance(value, datetime) else datetime.fromisoformat(value)


def synthetic_history(dataset, code: str) -> list[HistoryCheckin]:
    pid = next(p["id"] for p in dataset.tables["crew_profiles"] if p["profile_code"] == code)
    rows = sorted(
        (r for r in dataset.tables["health_checkins"] if r["profile_id"] == pid),
        key=lambda r: _dt(r["recorded_at"]),
    )
    return [
        HistoryCheckin(
            Checkin(
                r["id"],
                _dt(r["recorded_at"]),
                r["sleep_duration_hours"],
                r["resting_heart_rate"],
                r["mood_rating"],
            ),
            r["source"],
            r["is_simulated"],
        )
        for r in rows
    ]


def synthetic_environment(dataset) -> tuple[dict[str, list[Reading]], dict[str, SeriesMeta]]:
    readings: dict[str, list[Reading]] = {}
    meta: dict[str, SeriesMeta] = {}
    for r in dataset.tables["environment_readings"]:
        mtype = r["measurement_type"]
        readings.setdefault(mtype, []).append(
            Reading(_dt(r["recorded_at"]), float(r["value"]), r["is_stale"])
        )
        meta[mtype] = SeriesMeta(
            r["source"], r["instrument"], r["unit"], r["location_context"], r["is_simulated"]
        )
    for rs in readings.values():
        rs.sort(key=lambda x: x.recorded_at)
    return readings, meta


class FakeAuth:
    tokens = {"token-a": USER_A, "token-b": USER_B}

    def user_id(self, access_token: str) -> str | None:
        return self.tokens.get(access_token)


class FakeTrendsRepository:
    def __init__(self, history: list[HistoryCheckin]) -> None:
        self.owners = {PROFILE_A: USER_A, PROFILE_B: USER_B}
        self.history = {PROFILE_A: history, PROFILE_B: []}

    def profile_owned_by(self, profile_id: str, user_id: str) -> bool:
        return self.owners.get(profile_id) == user_id

    def checkin_history(self, profile_id: str) -> list[HistoryCheckin]:
        return self.history[profile_id]


class FakeContextRepository:
    def __init__(self, dataset) -> None:
        self.env = synthetic_environment(dataset)
        self.events = [
            MissionEventOut(**{k: e[k] for k in MissionEventOut.model_fields})
            for e in dataset.tables["mission_events"]
        ]

    def environment(self):
        return self.env

    def mission_events(self):
        return self.events


@pytest.fixture
def client(dataset):
    history = [
        HistoryCheckin(replace(c, id=str(uuid4())), "synthetic", True) for c in steady(18)
    ] + [
        HistoryCheckin(
            Checkin(str(uuid4()), steady(19)[-1].recorded_at, 6.5, 80, None), "self_report", False
        )
    ]
    app.dependency_overrides[get_auth_verifier] = lambda: FakeAuth()
    app.dependency_overrides[get_trends_repository] = lambda: FakeTrendsRepository(history)
    app.dependency_overrides[get_context_repository] = lambda: FakeContextRepository(dataset)
    app.dependency_overrides[utc_now] = lambda: datetime(2026, 12, 2, 12, tzinfo=UTC)
    yield TestClient(app)
    app.dependency_overrides.clear()


# --- /profiles/{id}/trends ---


def test_trends_requires_token(client):
    assert client.get(f"/profiles/{PROFILE_A}/trends").status_code == 401


def test_trends_hides_other_profiles(client):
    response = client.get(f"/profiles/{PROFILE_B}/trends", headers=AUTH)
    assert response.status_code == 404
    unknown = client.get(f"/profiles/{uuid4()}/trends", headers=AUTH)
    assert unknown.status_code == 404


def test_trends_reviews_every_checkin_like_analyze(client):
    response = client.get(f"/profiles/{PROFILE_A}/trends", headers=AUTH)
    assert response.status_code == 200
    body = TrendsResponse.model_validate(response.json())
    assert body.model_version == MODEL_VERSION
    assert len(body.checkins) == 19
    assert [c.review.label for c in body.checkins[:7]] == ["insufficient_data"] * 7

    last = body.checkins[-1]
    assert last.source == "self_report" and last.is_simulated is False
    assert last.mood_rating is None  # missing stays missing
    assert last.review.label == "worth_reviewing"
    assert [c.feature for c in last.review.contributing_changes] == ["resting_heart_rate"]
    assert last.review.indicators["mood_rating"].status == "not_recorded"
    assert last.review.indicators["mood_rating"].usual_low is None
    assert len(last.review.window) == 14
    assert [w.id for w in last.review.window] == [c.id for c in body.checkins[-15:-1]]

    rhr = last.review.indicators["resting_heart_rate"]
    assert rhr.usual_low == pytest.approx(rhr.baseline - USUAL_BAND_SPREADS * rhr.spread)
    assert rhr.usual_high == pytest.approx(rhr.baseline + USUAL_BAND_SPREADS * rhr.spread)


def test_trends_matches_analyze_on_synthetic_crew_c(dataset):
    history = synthetic_history(dataset, "CREW-C")
    reviewed = review_history(history)
    checkins = [h.checkin for h in history]
    for i in (10, 30, len(history) - 1):
        direct = analyze_checkin(checkins[i], checkins[:i])
        assert reviewed[i].review.label == direct.label
        assert reviewed[i].review.score == direct.score
    flagged = [t for t in reviewed if t.review.label == "worth_reviewing"]
    assert flagged
    assert all(
        {c.feature for c in t.review.contributing_changes} == {"resting_heart_rate"}
        for t in flagged
        if t.recorded_at >= datetime(2026, 10, 12, tzinfo=UTC)
    )


# --- /mission-context ---


def test_mission_context_requires_token(client):
    assert client.get("/mission-context").status_code == 401


def test_mission_context_series_labels_and_staleness(client):
    response = client.get("/mission-context", headers=AUTH)
    assert response.status_code == 200
    body = MissionContextResponse.model_validate(response.json())
    types = [s.measurement_type for s in body.series]
    assert types == [
        "dose_equivalent_rate",
        "ppco2",
        "acceleration_quasi_steady",
        "proton_flux_ge10mev",
    ]
    lengths = {len(s.points) for s in body.series}
    assert len(lengths) == 1  # one shared hourly timeline
    for s in body.series:
        assert s.is_simulated is True
        assert s.is_stale is True  # the simulated mission ended on 2026-10-30
        assert "not" in s.note and ("personal dose" in s.note or "body" in s.note)

    co2 = next(s for s in body.series if s.measurement_type == "ppco2")
    assert [r.value for r in co2.reference_lines] == [3.0, 2.5]
    flux = next(s for s in body.series if s.measurement_type == "proton_flux_ge10mev")
    assert [r.label.split()[0] for r in flux.reference_lines] == ["S1", "S2", "S3", "S4", "S5"]

    labels = {(lab.label, lab.start.date().isoformat()) for lab in body.labels}
    assert ("ppco2_above_1h_limit", "2026-09-12") in labels
    assert ("solar_storm_S2", "2026-09-27") in labels
    assert not any(lab.label == "ppco2_above_7d_guidance" for lab in body.labels)
    assert all(lab.is_simulated and lab.source for lab in body.labels)
    assert {e.event_type for e in body.events} == {"S_SCALE", "CO2_EXCURSION"}


def test_mission_context_feed_gap_is_a_gap_not_zero(client):
    body = MissionContextResponse.model_validate(
        client.get("/mission-context", headers=AUTH).json()
    )
    co2 = next(s for s in body.series if s.measurement_type == "ppco2")
    gap = [p for p in co2.points if p.t.date().isoformat() == "2026-10-03" and 12 <= p.t.hour < 18]
    assert len(gap) == 6 and all(p.mean is None and p.max is None for p in gap)


def test_context_is_fresh_when_recent():
    t0 = datetime(2026, 12, 2, 12, tzinfo=UTC)
    readings = {
        "ppco2": [Reading(t0 - timedelta(minutes=5 * i), 2.0, False) for i in range(12)][::-1]
    }
    meta = {"ppco2": SeriesMeta("synthetic", "sim-co2-monitor", "mmHg", "US Lab", True)}
    body = build_context(readings, meta, [], t0)
    co2 = next(s for s in body.series if s.measurement_type == "ppco2")
    assert co2.is_stale is False and co2.stale_reason is None
    missing = next(s for s in body.series if s.measurement_type == "dose_equivalent_rate")
    assert missing.is_stale is True and missing.stale_reason == "No readings."


def test_hourly_keeps_empty_hours_null():
    t0 = datetime(2026, 9, 1, tzinfo=UTC)
    points = hourly(
        [Reading(t0, 1.0, False), Reading(t0 + timedelta(hours=2), 3.0, False)],
        t0,
        t0 + timedelta(hours=2),
    )
    assert [p.mean for p in points] == [1.0, None, 3.0]


def test_storm_is_one_label_at_its_peak_level(dataset):
    readings, meta = synthetic_environment(dataset)
    body = build_context(readings, meta, [], datetime(2026, 12, 2, tzinfo=UTC))
    storms = [lab for lab in body.labels if lab.label.startswith("solar_storm_")]
    assert [lab.label for lab in storms] == ["solar_storm_S2"]
    event = next(e for e in dataset.tables["mission_events"] if e["event_type"] == "S_SCALE")
    assert storms[0].start == _dt(event["start_time"])
    assert storms[0].end == _dt(event["end_time"])
    co2 = [lab for lab in body.labels if lab.label == "ppco2_above_1h_limit"]
    assert len(co2) == 1

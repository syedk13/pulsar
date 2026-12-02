"""Request/response shapes for the API contract (see docs/api-contract.md).

Type definitions only — no validation logic beyond field types, no business logic.
"""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    demo_mode: bool


class AnalyzeRequest(BaseModel):
    profile_id: UUID
    checkin_id: UUID | None = Field(default=None, description="null = the latest check-in")


class ContributingChange(BaseModel):
    feature: Literal["sleep_duration_hours", "resting_heart_rate", "mood_rating"]
    observed: float
    baseline: float = Field(description="Median of the baseline window")
    unit: str
    basis: Literal["this_checkin", "last_3_checkins"] = Field(
        description="Whether `observed` is this check-in's value or the average of the last 3"
    )


class AnalyzeResponse(BaseModel):
    checkin_id: UUID | None = Field(description="The check-in analysed; null if there is none")
    score: float | None = Field(description="Isolation Forest score in (0, 1); null if no score")
    label: Literal["within_baseline", "worth_reviewing", "insufficient_data"]
    explanation: str
    contributing_changes: list[ContributingChange]
    model_version: str


# --- GET /profiles/{profile_id}/trends (read-only, M5) ---

IndicatorField = Literal["sleep_duration_hours", "resting_heart_rate", "mood_rating"]
ReviewLabel = Literal["within_baseline", "worth_reviewing", "insufficient_data"]


class WindowCheckin(BaseModel):
    id: str
    recorded_at: datetime


class IndicatorReview(BaseModel):
    status: Literal["used", "not_recorded", "short_history"]
    values_in_window: int
    observed: float | None
    baseline: float | None = Field(description="Median of the baseline window (your usual)")
    spread: float | None = Field(description="Robust day-to-day spread (scaled MAD, floored)")
    usual_low: float | None = Field(description="baseline - 2 spreads")
    usual_high: float | None = Field(description="baseline + 2 spreads")
    unit: str


class CheckinReview(BaseModel):
    label: ReviewLabel
    score: float | None
    explanation: str
    contributing_changes: list[ContributingChange]
    flag_path: Literal["combination", "single_indicator"] | None
    window: list[WindowCheckin] = Field(description="The earlier check-ins used as the baseline")
    indicators: dict[IndicatorField, IndicatorReview]


class TrendCheckin(BaseModel):
    id: str
    recorded_at: datetime
    sleep_duration_hours: float | None
    resting_heart_rate: float | None
    mood_rating: float | None
    source: Literal["self_report", "wearable", "synthetic"]
    is_simulated: bool
    review: CheckinReview


class MissionInfo(BaseModel):
    label: str
    start: datetime
    days: int
    is_simulated: bool


class TrendsResponse(BaseModel):
    profile_id: UUID
    model_version: str
    usual_band: str = Field(description="How usual_low/usual_high are built")
    mission: MissionInfo
    checkins: list[TrendCheckin] = Field(description="Oldest first")


# --- GET /mission-context (read-only, M5) ---


class ContextPoint(BaseModel):
    t: datetime = Field(description="Start of the UTC hour")
    mean: float | None
    max: float | None


class ReferenceLine(BaseModel):
    value: float
    label: str
    source: str


class ContextSeries(BaseModel):
    measurement_type: str
    title: str
    unit: str
    note: str
    source: str
    instrument: str
    location_context: str
    is_simulated: bool
    latest_at: datetime | None
    latest_value: float | None
    is_stale: bool
    stale_reason: str | None
    reference_lines: list[ReferenceLine]
    points: list[ContextPoint] = Field(description="Hourly; null mean/max = no readings")


class EnvironmentLabel(BaseModel):
    label: str
    start: datetime
    end: datetime
    peak: float
    unit: str
    rule: str
    source: str
    is_simulated: bool
    active: bool = Field(description="True if it applies at the latest reading")


class MissionEventOut(BaseModel):
    event_type: str
    level: str | None
    start_time: datetime
    end_time: datetime | None
    source: str
    is_simulated: bool
    link: str | None


class MissionContextResponse(BaseModel):
    generated_at: datetime
    stale_after_minutes: int
    note: str
    series: list[ContextSeries]
    labels: list[EnvironmentLabel]
    events: list[MissionEventOut]

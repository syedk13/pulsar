"""Whole-history review for the Health Trends screen (M5). Pure functions, no I/O.

Runs the same model as POST /analyze (app.ml.analyze_checkin) over every check-in, each
against the check-ins before it, so the trend view and /analyze always agree. Nothing is
stored: POST /analyze stays the only writer of anomaly_results.
"""

from collections.abc import Sequence
from dataclasses import dataclass

from app.ml import analyze_checkin
from app.ml.analyze import DEVIATION_CHANGE, AnalysisResult
from app.ml.features import baseline_window
from app.ml.types import Checkin
from app.schemas import (
    CheckinReview,
    ContributingChange,
    IndicatorReview,
    TrendCheckin,
    WindowCheckin,
)

USUAL_BAND_SPREADS = DEVIATION_CHANGE
USUAL_BAND_RULE = (
    f"your usual (median of the last 14 earlier check-ins) plus or minus "
    f"{USUAL_BAND_SPREADS:g} day-to-day spreads; a value outside it differs from your usual"
)


@dataclass(frozen=True)
class HistoryCheckin:
    checkin: Checkin
    source: str
    is_simulated: bool


def _review(result: AnalysisResult, window: Sequence[Checkin]) -> CheckinReview:
    indicators = {}
    for field, ind in result.details.get("indicators", {}).items():
        base, spread = ind["baseline"], ind["spread"]
        has_band = ind["status"] == "used" and base is not None and spread is not None
        indicators[field] = IndicatorReview(
            status=ind["status"],
            values_in_window=ind["values_in_window"],
            observed=ind["observed"],
            baseline=base,
            spread=spread,
            usual_low=base - USUAL_BAND_SPREADS * spread if has_band else None,
            usual_high=base + USUAL_BAND_SPREADS * spread if has_band else None,
            unit=ind["unit"],
        )
    return CheckinReview(
        label=result.label,
        score=result.score,
        explanation=result.explanation,
        contributing_changes=[
            ContributingChange(**c.__dict__) for c in result.contributing_changes
        ],
        flag_path=result.details.get("flag_path"),
        window=[WindowCheckin(id=c.id, recorded_at=c.recorded_at) for c in window],
        indicators=indicators,
    )


def review_history(history: Sequence[HistoryCheckin]) -> list[TrendCheckin]:
    """`history` is the profile's check-ins oldest first. Each is analysed against the ones
    before it, exactly as POST /analyze would analyse it."""
    checkins = [h.checkin for h in history]
    out = []
    for i, h in enumerate(history):
        earlier = checkins[:i]
        result = analyze_checkin(h.checkin, earlier)
        c = h.checkin
        out.append(
            TrendCheckin(
                id=c.id,
                recorded_at=c.recorded_at,
                sleep_duration_hours=c.sleep_duration_hours,
                resting_heart_rate=c.resting_heart_rate,
                mood_rating=c.mood_rating,
                source=h.source,
                is_simulated=h.is_simulated,
                review=_review(result, baseline_window(earlier)),
            )
        )
    return out

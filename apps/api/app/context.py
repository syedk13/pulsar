"""Mission-context panel data (M5): hourly environment series, official-limit labels and
events. Pure functions, no I/O.

Environment context only. Nothing here describes a person, is a personal dose, or feeds
the crew health model; labels use official environment limits from app/limits.py.
"""

from collections import deque
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.limits import (
    PPCO2_1H_LIMIT_MMHG,
    PPCO2_7D_GUIDANCE_MMHG,
    S_SCALE_STORM_THRESHOLD_PFU,
    S_SCALE_THRESHOLDS_PFU,
    s_scale_label,
    s_scale_level,
)
from app.schemas import (
    ContextPoint,
    ContextSeries,
    EnvironmentLabel,
    MissionContextResponse,
    MissionEventOut,
    ReferenceLine,
)

STALE_AFTER = timedelta(minutes=30)
HOUR = timedelta(hours=1)
# Readings that dip under the storm threshold for less than this stay one storm, so noise at
# the tail of an event does not split it into several labels (the generator's S_SCALE event
# likewise runs from the first to the last reading at or above 10 pfu).
STORM_MERGE_GAP = timedelta(hours=1)

SOURCE_V2_6004 = "NASA-STD-3001 Vol 2 Rev D, V2 6004"
SOURCE_TB_004 = "OCHMO-TB-004 guidance (NASA-STD-3001)"
SOURCE_NOAA = "NOAA space weather S-scale"

PANEL_NOTE = (
    "Mission context describes the station and space weather, not any crew member. These "
    "readings are not personal dose and are not used in anyone's health review."
)


@dataclass(frozen=True)
class SeriesSpec:
    measurement_type: str
    title: str
    note: str
    reference_lines: tuple[ReferenceLine, ...] = ()


SERIES: tuple[SeriesSpec, ...] = (
    SeriesSpec(
        "dose_equivalent_rate",
        "Module radiation dose rate",
        "Module dose equivalent rate: instrument reading, not personal dose. "
        "No official alert value is published for this reading (NASA-STD-3001 V2 6164).",
    ),
    SeriesSpec(
        "ppco2",
        "Cabin CO2",
        "Cabin CO2 partial pressure from a module monitor: instrument reading, not personal dose.",
        (
            ReferenceLine(value=PPCO2_1H_LIMIT_MMHG, label="1-hour limit", source=SOURCE_V2_6004),
            ReferenceLine(
                value=PPCO2_7D_GUIDANCE_MMHG, label="7-day guideline", source=SOURCE_TB_004
            ),
        ),
    ),
    SeriesSpec(
        "acceleration_quasi_steady",
        "Microgravity",
        "Quasi-steady acceleration of the station: instrument reading, not a body measurement. "
        "No official limit applies.",
    ),
    SeriesSpec(
        "proton_flux_ge10mev",
        "Solar proton flux",
        "≥10 MeV proton flux at geostationary orbit: space weather reading, not personal dose.",
        tuple(
            ReferenceLine(value=t, label=f"{lvl} {name}", source=SOURCE_NOAA)
            for lvl, name, t in reversed(S_SCALE_THRESHOLDS_PFU)
        ),
    ),
)
SERIES_TYPES = tuple(s.measurement_type for s in SERIES)


@dataclass(frozen=True)
class Reading:
    recorded_at: datetime
    value: float
    is_stale: bool


@dataclass(frozen=True)
class SeriesMeta:
    """Metadata of a series' latest reading."""

    source: str
    instrument: str
    unit: str
    location_context: str
    is_simulated: bool


def _hour(t: datetime) -> datetime:
    return t.replace(minute=0, second=0, microsecond=0)


def hourly(readings: Sequence[Reading], start: datetime, end: datetime) -> list[ContextPoint]:
    """Hourly mean and max from `start` to `end` (UTC hours). Hours with no readings stay
    null, so charts show a gap instead of an invented value."""
    buckets: dict[datetime, list[float]] = {}
    for r in readings:
        buckets.setdefault(_hour(r.recorded_at), []).append(r.value)
    out = []
    t = _hour(start)
    while t <= end:
        vals = buckets.get(t)
        out.append(
            ContextPoint(
                t=t,
                mean=round(sum(vals) / len(vals), 4) if vals else None,
                max=round(max(vals), 4) if vals else None,
            )
        )
        t += HOUR
    return out


def _spans(
    flags: Iterable[tuple[datetime, float, bool]], merge_gap: timedelta = timedelta(0)
) -> list[tuple[datetime, datetime, float]]:
    """Runs where the flag is True: (start, end, peak value). Runs separated by less than
    `merge_gap` are joined."""
    spans: list[tuple[datetime, datetime, float]] = []
    for t, v, on in flags:
        if not on:
            continue
        if spans and t - spans[-1][1] <= max(merge_gap, timedelta(minutes=5)):
            start, _end, peak = spans[-1]
            spans[-1] = (start, t, max(peak, v))
        else:
            spans.append((t, t, v))
    return spans


def rolling_means(readings: Sequence[Reading], window: timedelta) -> list[float]:
    """Trailing time-window mean at each reading (readings oldest first)."""
    q: deque[Reading] = deque()
    total, out = 0.0, []
    for r in readings:
        q.append(r)
        total += r.value
        while q[0].recorded_at <= r.recorded_at - window:
            total -= q.popleft().value
        out.append(total / len(q))
    return out


def co2_labels(readings: Sequence[Reading], simulated: bool) -> list[EnvironmentLabel]:
    labels = []
    last = readings[-1].recorded_at if readings else None
    for name, window, limit, rule, source, inclusive in (
        (
            "ppco2_above_1h_limit",
            timedelta(hours=1),
            PPCO2_1H_LIMIT_MMHG,
            f"1-hour mean ppCO2 above {PPCO2_1H_LIMIT_MMHG:g} mmHg",
            SOURCE_V2_6004,
            False,
        ),
        (
            "ppco2_above_7d_guidance",
            timedelta(days=7),
            PPCO2_7D_GUIDANCE_MMHG,
            f"7-day mean ppCO2 at or above {PPCO2_7D_GUIDANCE_MMHG:g} mmHg",
            SOURCE_TB_004,
            True,
        ),
    ):
        means = rolling_means(readings, window)
        flags = (
            (r.recorded_at, m, m >= limit if inclusive else m > limit)
            for r, m in zip(readings, means, strict=True)
        )
        for start, end, peak in _spans(flags):
            labels.append(
                EnvironmentLabel(
                    label=name,
                    start=start,
                    end=end,
                    peak=round(peak, 3),
                    unit="mmHg",
                    rule=rule,
                    source=source,
                    is_simulated=simulated,
                    active=end == last,
                )
            )
    return labels


def storm_labels(readings: Sequence[Reading], simulated: bool) -> list[EnvironmentLabel]:
    last = readings[-1].recorded_at if readings else None
    flags = ((r.recorded_at, r.value, r.value >= S_SCALE_STORM_THRESHOLD_PFU) for r in readings)
    labels = []
    for start, end, peak in _spans(flags, STORM_MERGE_GAP):
        level = s_scale_level(peak)
        assert level is not None
        labels.append(
            EnvironmentLabel(
                label=f"solar_storm_{level}",
                start=start,
                end=end,
                peak=round(peak, 3),
                unit="pfu",
                rule=f"NOAA {level} ({s_scale_label(level)}): ≥10 MeV proton flux peaked at "
                f"{peak:.0f} pfu",
                source=SOURCE_NOAA,
                is_simulated=simulated,
                active=end == last,
            )
        )
    return labels


def build_context(
    readings: dict[str, Sequence[Reading]],
    meta: dict[str, SeriesMeta],
    events: Sequence[MissionEventOut],
    now: datetime,
) -> MissionContextResponse:
    """`readings` per measurement type, oldest first."""
    present = [r for rs in readings.values() for r in rs[:1] + rs[-1:]]
    start = min((r.recorded_at for r in present), default=now)
    end = max((r.recorded_at for r in present), default=now)

    series = []
    for spec in SERIES:
        rs = readings.get(spec.measurement_type, [])
        m = meta.get(spec.measurement_type)
        latest = rs[-1] if rs else None
        if latest is None:
            stale, reason = True, "No readings."
        elif latest.is_stale:
            stale, reason = True, "The latest reading is marked stale by its source."
        elif now - latest.recorded_at > STALE_AFTER:
            stale, reason = True, "No new reading in the last 30 minutes."
        else:
            stale, reason = False, None
        series.append(
            ContextSeries(
                measurement_type=spec.measurement_type,
                title=spec.title,
                unit=m.unit if m else "",
                note=spec.note,
                source=m.source if m else "",
                instrument=m.instrument if m else "",
                location_context=m.location_context if m else "",
                is_simulated=m.is_simulated if m else False,
                latest_at=latest.recorded_at if latest else None,
                latest_value=latest.value if latest else None,
                is_stale=stale,
                stale_reason=reason,
                reference_lines=list(spec.reference_lines),
                points=hourly(rs, start, end),
            )
        )

    def simulated(mtype: str) -> bool:
        return bool(meta.get(mtype) and meta[mtype].is_simulated)

    labels = co2_labels(readings.get("ppco2", []), simulated("ppco2")) + storm_labels(
        readings.get("proton_flux_ge10mev", []), simulated("proton_flux_ge10mev")
    )
    labels.sort(key=lambda lab: lab.start)
    return MissionContextResponse(
        generated_at=now,
        stale_after_minutes=int(STALE_AFTER.total_seconds() // 60),
        note=PANEL_NOTE,
        series=series,
        labels=labels,
        events=sorted(events, key=lambda e: e.start_time),
    )

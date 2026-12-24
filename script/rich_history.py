"""Give the rich house thirty days of past, in the recorder of the development instance.

Home Assistant must be stopped: the rows go straight into its database, built with its
own tables, and its recorder reads them when it starts again. Nothing here is real. The
states are invented from a week of habits (lights in the evening, shutters at sunrise
and dusk, a heating that follows a schedule, sensors that follow the day), with fixed
seeds so that two runs make the same house. Each device has a state a day before the
window, which is what makes the editor say the history is complete; a device that came
a few days ago has none, and one that stopped answering ends in `unavailable`.

Only rows older than the first row a device already has are written, and a device that
already has a past is left alone: running it twice changes nothing.
"""

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from datetime import time as day_time
import json
import os
from pathlib import Path
import random
import socket
import sys
import time
from typing import Any, Final
import uuid
from zoneinfo import ZoneInfo

from homeassistant.components.recorder import db_schema, migration
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from . import rich_house
from .load_examples import CONFIG
from .load_rich import ensure_configuration
from .rich_house import Item

Row = tuple[float, str, dict[str, Any]]

DAY: Final = 86_400.0
# Days of past before today: one more than the window, and a day of margin, so that
# the editor still finds a state at the start of its window after a day or two.
PAST_DAYS: Final = 32
# A device that has a row older than this has a past already.
KEPT_DAYS: Final = 25
SAMPLE: Final = 1_800.0
CONFIGURATION: Final = "recorder:\n  auto_purge: false"
# 16 bytes, as a context has: a row without one makes the recorder migrate it.
CONTEXT: Final = bytes(16)
# What an entity that nobody touches says, by domain.
CONSTANT: Final = {
    "alarm_control_panel": "disarmed",
    "automation": "on",
    "calendar": "off",
    "camera": "idle",
    "remote": "on",
    "script": "off",
    "timer": "idle",
    "todo": "0",
    "input_boolean": "off",
}


@dataclass(frozen=True)
class Day:
    """One day of the past, in the time zone of the house."""

    ago: int
    midnight: float
    weekday: int
    summer: bool
    winter: bool

    @property
    def weekend(self) -> bool:
        """Say whether it is a Saturday or a Sunday."""
        return self.weekday >= 5

    def at(self, hours: float) -> float:
        """Return the moment of this day, in hours since midnight."""
        return self.midnight + hours * 3600


def past_days(now: float, zone: ZoneInfo) -> list[Day]:
    """Return the days of the past, the oldest first, today last."""
    today = datetime.fromtimestamp(now, zone).date()
    days = []
    for ago in range(PAST_DAYS, -1, -1):
        when: date = today - timedelta(days=ago)
        midnight = datetime.combine(when, day_time(0), zone).timestamp()
        days.append(
            Day(
                ago,
                midnight,
                when.weekday(),
                when.month in (6, 7, 8, 9),
                when.month in (11, 12, 1, 2, 3),
            )
        )
    return days


Spans = Callable[[random.Random, Day], list[tuple[float, float]]]


def _span(start: float, hours: float) -> tuple[float, float]:
    return (start, start + hours)


def _evening(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    if rng.random() < 0.15:
        return []
    late = 1.0 if day.weekend else 0.0
    return [_span(18 + rng.random() * 1.5, 4 + late + rng.random())]


def _busy(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    spans = [_span(6.4 + rng.random() * 0.6, 1.5)] if not day.weekend else []
    return [*spans, _span(17 + rng.random(), 6 + rng.random())]


def _morning(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    if rng.random() < 0.1:
        return []
    start = 8.0 + rng.random() if day.weekend else 6.3 + rng.random() * 0.8
    return [_span(start, 1.2 + rng.random() * 0.8)]


def _night(rng: random.Random, _day: Day) -> list[tuple[float, float]]:
    spans = [_span(21.3 + rng.random(), 1.5)] if rng.random() < 0.7 else []
    if rng.random() < 0.2:
        spans.append(_span(3 + rng.random(), 0.1))
    return spans


def _dinner(rng: random.Random, _day: Day) -> list[tuple[float, float]]:
    return (
        [_span(18 + rng.random() * 0.8, 2 + rng.random())]
        if rng.random() < 0.85
        else []
    )


def _workday(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    if day.weekend or rng.random() < 0.1:
        return []
    return [_span(8.3 + rng.random() * 0.5, 9)]


def _weekend(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    return [_span(9 + rng.random(), 2.5)] if day.weekend and rng.random() < 0.6 else []


def _rare(rng: random.Random, _day: Day) -> list[tuple[float, float]]:
    return (
        [_span(8 + rng.random() * 12, 1 + rng.random())] if rng.random() < 0.08 else []
    )


def _summer(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    return (
        [_span(10 + rng.random() * 2, 6)] if day.summer and rng.random() < 0.6 else []
    )


def _winter(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    if not day.winter or rng.random() < 0.2:
        return []
    return [_span(5.8 + rng.random() * 0.6, 2.5), _span(18 + rng.random(), 3)]


def _plug(rng: random.Random, _day: Day) -> list[tuple[float, float]]:
    return (
        [_span(7 + rng.random() * 13, 1 + rng.random() * 2)]
        if rng.random() < 0.6
        else []
    )


def _media(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    if rng.random() < 0.25:
        return []
    evening = _span(19 + rng.random(), 2 + rng.random())
    return [_span(14 + rng.random(), 2), evening] if day.weekend else [evening]


def _watering(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    # Nothing is watered in winter.
    return [_span(6.0 + rng.random() * 0.2, 0.33)] if day.summer and day.ago % 2 else []


def _weekly(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    return [_span(10 + rng.random(), 0.75)] if day.weekday in (0, 3) else []


def _garage(rng: random.Random, day: Day) -> list[tuple[float, float]]:
    if day.weekend:
        return [_span(10 + rng.random(), 0.1), _span(17 + rng.random(), 0.1)]
    return [_span(8 + rng.random() * 0.4, 0.05), _span(18 + rng.random() * 0.6, 0.1)]


def _always(_rng: random.Random, _day: Day) -> list[tuple[float, float]]:
    return []


SPANS: Final[dict[str, Spans]] = {
    "evening": _evening,
    "busy": _busy,
    "morning": _morning,
    "night": _night,
    "dinner": _dinner,
    "workday": _workday,
    "weekend": _weekend,
    "rare": _rare,
    "summer": _summer,
    "winter": _winter,
    "plug": _plug,
    "media": _media,
    "watering": _watering,
    "weekly": _weekly,
    "garage": _garage,
    "never": lambda _rng, _day: [],
}
# How often a light on is dimmed or brightened while it is on: a gesture that counts.
ADJUST: Final = {"busy": 0.6, "evening": 0.15, "night": 0.1, "dinner": 0.1}
LEVELS: Final = (40, 80, 120, 160, 200, 255)


def _key(item: Item) -> str:
    return item.usage.partition(":")[0]


def _days_in(item: Item) -> float | None:
    """Return the number after the colon of the usage, if there is one."""
    number = item.usage.partition(":")[2]
    try:
        return float(number)
    except ValueError:
        return None


def _spans(
    item: Item, rng: random.Random, days: list[Day]
) -> list[tuple[float, float, float]]:
    """Return the moments the device is used: start, end, and the day it is."""
    profile = _key(item)
    if profile in ("", "unreachable", "arrived"):
        profile = DEFAULT.get(item.domain, "rare")
    make = SPANS.get(profile, _rare)
    found = []
    for day in days:
        found.extend((day.at(a), day.at(b), day.ago) for a, b in make(rng, day))
    return found


DEFAULT: Final = {
    "light": "evening",
    "switch": "plug",
    "fan": "rare",
    "media_player": "media",
    "siren": "never",
    "humidifier": "night",
}


def _light_rows(item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    rows: list[Row] = []
    chance = ADJUST.get(_key(item) or "evening", 0.05)
    for start, end, _ago in _spans(item, rng, days):
        level = rng.choice(LEVELS)
        rows.append((start, "on", {"brightness": level}))
        gestures = (1 if rng.random() < chance else 0) + (
            1 if rng.random() < chance / 2 else 0
        )
        if _key(item) == "busy":
            gestures += rng.randint(1, 2)
        for moment in sorted(
            rng.uniform(start + 120, end - 60) for _ in range(gestures)
        ):
            level = rng.choice([x for x in LEVELS if x != level])
            rows.append((moment, "on", {"brightness": level}))
        rows.append((end, "off", {}))
    return rows


def _plain_rows(
    item: Item,
    rng: random.Random,
    days: list[Day],
    on: str,
    attributes: dict[str, Any] | None = None,
) -> list[Row]:
    rows: list[Row] = []
    for start, end, _ago in _spans(item, rng, days):
        rows.append((start, on, dict(attributes or {})))
        rows.append((end, "off", {}))
    return rows


def _player_rows(item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    rows: list[Row] = []
    for start, end, _ago in _spans(item, rng, days):
        volume = rng.choice((0.2, 0.3, 0.4, 0.5))
        rows.append((start, "playing", {"volume_level": volume}))
        if rng.random() < 0.25:
            volume = rng.choice((0.15, 0.35, 0.55, 0.65))
            rows.append(
                (
                    rng.uniform(start + 300, end - 60),
                    "playing",
                    {"volume_level": volume},
                )
            )
        rows.append((end, "off", {}))
    return rows


def _cover_rows(item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    rows: list[Row] = []
    profile = _key(item)
    for day in days:
        if profile == "garage":
            for a, b in _garage(rng, day):
                rows += [
                    (day.at(a), "open", {"current_position": 100}),
                    (day.at(b), "closed", {"current_position": 0}),
                ]
            continue
        if profile in ("rare", "summer"):
            if (profile == "rare" and rng.random() < 0.1) or _summer(rng, day):
                rows += [
                    (day.at(10), "open", {"current_position": 100}),
                    (day.at(17), "closed", {"current_position": 0}),
                ]
            continue
        if rng.random() < 0.12:
            continue
        rise = 8.5 + rng.random() if day.weekend else 6.8 + rng.random() * 1.2
        dusk = (20.3 if day.summer else 17.2) + rng.random() * 0.9
        rows.append((day.at(rise), "open", {"current_position": 100}))
        if rng.random() < 0.15:
            rows.append(
                (
                    day.at(12 + rng.random() * 2),
                    "open",
                    {"current_position": rng.choice((30, 60))},
                )
            )
        rows.append((day.at(dusk), "closed", {"current_position": 0}))
    return rows


def _valve_rows(item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    rows: list[Row] = []
    for start, end, _ago in _spans(item, rng, days):
        rows += [(start, "open", {}), (end, "closed", {})]
    return rows


def _lock_rows(_item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    rows: list[Row] = []
    for day in days:
        for hour, minutes, chance in (
            (7.8, 3, 1.0),
            (12.4, 2, 0.5),
            (18.3, 5, 1.0),
            (21.9, 1, 0.3),
        ):
            if rng.random() < chance:
                start = day.at(hour + rng.random() * 0.3)
                rows += [(start, "unlocked", {}), (start + minutes * 60, "locked", {})]
    return rows


def _climate_rows(item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    profile = _key(item)
    rows: list[Row] = []
    if profile == "summer":
        return rows
    target = item.state[1].get("temperature", 19.0) if item.state else 19.0
    if profile == "morning":
        for day in days:
            rows += [
                (day.at(6.0 + rng.random() * 0.5), "heat", {"temperature": 22.0}),
                (day.at(8.5), "off", {}),
            ]
        return rows
    if rng.random() < 0.45:
        schedule = (
            (6.2, target + 1),
            (9.0, target - 2),
            (17.3, target + 1),
            (22.5, target - 1.5),
        )
        for day in days:
            for hour, level in schedule:
                rows.append(
                    (
                        day.at(hour + rng.random() * 0.2),
                        "heat",
                        {"temperature": round(level * 2) / 2},
                    )
                )
        return rows
    for day in days:
        if rng.random() < 0.18:
            rows.append(
                (
                    day.at(7 + rng.random() * 14),
                    "heat",
                    {"temperature": rng.choice((19.0, 19.5, 20.0, 20.5))},
                )
            )
    return rows


def _heater_rows(_item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    return [
        (
            day.at(6 + rng.random() * 15),
            "eco",
            {"temperature": rng.choice((50.0, 55.0, 60.0))},
        )
        for day in days
        if rng.random() < 0.2
    ]


def _robot_rows(
    item: Item, rng: random.Random, days: list[Day], working: str
) -> list[Row]:
    rows: list[Row] = []
    for start, end, _ago in _spans(item, rng, days):
        rows += [(start, working, {}), (end, "docked", {})]
    return rows


def _contact_rows(item: Item, rng: random.Random, days: list[Day]) -> list[Row]:
    kind = item.options.get("device_class", "door")
    rows: list[Row] = []
    for day in days:
        events: list[tuple[float, float]] = []
        match kind:
            case "door":
                events = [
                    (day.at(rng.uniform(6.5, 22.5)), rng.uniform(20, 90))
                    for _ in range(rng.randint(6, 14))
                ]
            case "motion":
                events = [
                    (day.at(rng.uniform(7, 23)), rng.uniform(30, 150))
                    for _ in range(rng.randint(14, 32))
                ]
            case "window":
                events = [
                    (day.at(rng.uniform(8, 18)), rng.uniform(600, 2400))
                    for _ in range(rng.randint(0, 2))
                ]
            case "occupancy":
                events = [(day.at(9), 9 * 3600)] if not day.weekend else []
            case "garage_door":
                events = [
                    (day.at(rng.uniform(7.5, 8.5)), 240),
                    (day.at(rng.uniform(17.5, 19)), 300),
                ]
        last = 0.0
        for start, length in sorted(events):
            if start <= last + 1:
                continue
            rows += [(start, "on", {}), (start + length, "off", {})]
            last = start + length
    return rows


def _sensor_rows(
    item: Item, rng: random.Random, days: list[Day], zone: ZoneInfo
) -> list[Row]:
    if _key(item) == "energy":
        kilowatts = float(item.usage.partition(":")[2])
        hours = int((days[-1].midnight + DAY - days[0].midnight) // 3600)
        return [
            (
                days[0].midnight + hour * 3600,
                str(
                    round(
                        (days[0].midnight + hour * 3600 - 1.7e9) / 3600 * kilowatts, 2
                    )
                ),
                {},
            )
            for hour in range(hours + 1)
        ]
    curve = item.curve
    if curve is None:
        return []
    kind = str(item.options.get("device_class"))
    noise = {"temperature": 0.3, "humidity": 2.0, "carbon_dioxide": 18.0}.get(
        kind, max(curve.amplitude / 20, 0.1)
    )
    rows: list[Row] = []
    drift = 0.0
    for day in days:
        if kind == "temperature":
            drift = max(-1.5, min(1.5, drift + rng.uniform(-0.5, 0.5)))
        moment = day.midnight
        while moment < day.midnight + DAY:
            local = datetime.fromtimestamp(moment, zone)
            value = curve.at(local.hour + local.minute / 60) + drift
            value += rng.uniform(-noise, noise)
            if curve.floor is not None:
                value = max(curve.floor, value)
            rows.append((moment, str(float(round(value, curve.digits))), {}))
            moment += SAMPLE
    return rows


ROWS: Final[dict[str, Callable[..., list[Row]]]] = {
    "light": _light_rows,
    "cover": _cover_rows,
    "valve": _valve_rows,
    "lock": _lock_rows,
    "climate": _climate_rows,
    "water_heater": _heater_rows,
    "media_player": _player_rows,
    "binary_sensor": _contact_rows,
}


def raw_rows(
    item: Item, rng: random.Random, days: list[Day], zone: ZoneInfo
) -> list[Row]:
    """Return what the device did, before the start and the end are fitted."""
    domain = item.domain
    # A YAML entity says what its template says: its past is only its first state.
    if item.how == "yaml":
        return []
    if domain == "sensor":
        return _sensor_rows(item, rng, days, zone)
    if domain in ROWS:
        return ROWS[domain](item, rng, days)
    if domain in ("switch", "siren", "fan"):
        return _plain_rows(item, rng, days, "on")
    if domain == "humidifier":
        return _plain_rows(item, rng, days, "on", {"humidity": 50})
    if domain == "vacuum":
        return _robot_rows(item, rng, days, "cleaning")
    if domain == "lawn_mower":
        return _robot_rows(item, rng, days, "mowing")
    return []


def start_state(item: Item) -> Row | None:
    """Return the first row of a device, a day before the window: what it was then."""
    domain = item.domain
    if domain in ("light", "switch", "siren", "fan", "humidifier", "media_player"):
        return (0.0, "on" if _key(item) == "always" else "off", {})
    if domain == "cover":
        closed = _key(item) in ("garage", "rare", "summer")
        return (
            0.0,
            "closed" if closed else "open",
            {"current_position": 0 if closed else 100},
        )
    if domain == "valve":
        return (0.0, "closed", {})
    if domain == "lock":
        return (0.0, "locked", {})
    if domain == "climate":
        return (
            0.0,
            "off" if _key(item) in ("morning", "summer") else "heat",
            {"temperature": 19.0},
        )
    if domain == "water_heater":
        return (0.0, "eco", {"temperature": 55.0})
    if domain == "vacuum":
        return (0.0, "docked", {})
    if domain == "lawn_mower":
        return (0.0, "docked", {})
    if domain == "binary_sensor":
        return (0.0, "off", {})
    if item.state is not None and domain in ("number", "select"):
        return (0.0, item.state[0], {})
    return None


def timeline(item: Item, days: list[Day], zone: ZoneInfo, now: float) -> list[Row]:
    """Return the rows of one device, oldest first; none if it has no past to give."""
    rng = random.Random(item.entity_id)
    if item.disabled:
        return []
    arrived = _days_in(item) if _key(item) == "arrived" else None
    gone = _days_in(item) if _key(item) == "unreachable" else None
    usable = [day for day in days if arrived is None or day.ago <= arrived]
    rows = raw_rows(item, rng, usable, zone)
    first = start_state(item)
    if first is None and item.domain in CONSTANT:
        first = (0.0, CONSTANT[item.domain], {})
    if first is None and not rows:
        return []
    first_moment = days[0].midnight + 3600 if arrived is None else now - arrived * DAY
    rows = sorted(
        (row for row in rows if row[0] > first_moment and row[0] < now - 120),
        key=lambda row: row[0],
    )
    if first is not None:
        rows.insert(0, (first_moment, first[1], first[2]))
    elif rows:
        rows.insert(0, (first_moment, rows[0][1], rows[0][2]))
    if gone is not None:
        rows = [row for row in rows if row[0] < now - gone * DAY]
        rows.append((now - gone * DAY, "unavailable", {}))
    elif item.state is not None and rows[-1][1] != item.state[0]:
        # Five minutes ago, unless a change of the day came after that.
        settled = max(now - 300, rows[-1][0] + 1)
        rows.append((settled, item.state[0], dict(item.state[1])))
    return _named(rows, item)


def _named(rows: list[Row], item: Item) -> list[Row]:
    """Keep each row's attributes to the ones the editor reads, and the name."""
    return [
        (moment, state, {"friendly_name": item.name, **attributes})
        for moment, state, attributes in rows
    ]


def follow(item: Item, source: list[Row], now: float, days: list[Day]) -> list[Row]:
    """Return the rows of a power sensor that reads what a switch does."""
    _profile, watts, standby = item.usage.split(":")
    rng = random.Random(item.entity_id)
    rows: list[Row] = []
    state = "off"
    seen = 0
    moment = days[0].midnight + 3600
    while moment < now - 120:
        while seen < len(source) and source[seen][0] <= moment:
            state = source[seen][1]
            seen += 1
        value = int(watts) + rng.randint(0, 45) if state == "on" else int(standby)
        rows.append((moment, str(float(value)), {"friendly_name": item.name}))
        moment += SAMPLE / 2
    return rows


def build(items: Iterable[Item], zone: ZoneInfo, now: float) -> dict[str, list[Row]]:
    """Return the rows of every device of the house, by entity."""
    days = past_days(now, zone)
    rows: dict[str, list[Row]] = {}
    followers = []
    for item in items:
        if item.follows:
            followers.append(item)
            continue
        made = timeline(item, days, zone, now)
        if made:
            rows[item.entity_id] = made
            if item.how == "wrap":
                mirror = {"open": "on", "closed": "off", "on": "on", "off": "off"}
                rows[item.source_id] = [
                    (moment, mirror.get(state, state), {}) for moment, state, _a in made
                ]
    for item in followers:
        rows[item.entity_id] = follow(item, rows.get(item.follows or "", []), now, days)
    return rows


def answering(port: int) -> bool:
    """Say whether something listens on this port of the computer."""
    with socket.socket() as probe:
        probe.settimeout(0.5)
        return probe.connect_ex(("127.0.0.1", port)) == 0


def refuse_if_running(config: Path) -> None:
    """Stop here if the Home Assistant of this folder is running."""
    lock = config / ".ha_run.lock"
    if lock.exists():
        try:
            pid = json.loads(lock.read_text(encoding="utf-8")).get("pid")
            if pid:
                os.kill(pid, 0)
        except OSError, ValueError:
            pass
        else:
            sys.exit("Home Assistant is running: stop it first, then run this again.")
    http = config / ".storage" / "http"
    port = 8123
    if http.exists():
        stable = json.loads(http.read_text(encoding="utf-8"))["data"]["stable"]
        port = stable.get("server_port", port)
    if answering(port):
        sys.exit(f"Something answers on port {port}: stop Home Assistant first.")


def zone_of(config: Path) -> ZoneInfo:
    """Return the time zone Home Assistant is set to, UTC when it was never set."""
    path = config / ".storage" / "core.config"
    if path.exists():
        name = json.loads(path.read_text(encoding="utf-8"))["data"].get("time_zone")
        if name:
            return ZoneInfo(name)
    return ZoneInfo("UTC")


def open_database(path: Path) -> sessionmaker[Session]:
    """Open the recorder's database, or make it with Home Assistant's own tables."""
    new = not path.exists()
    engine = create_engine(f"sqlite:///{path}")
    if new:
        migration.pre_migrate_schema(engine)
        db_schema.Base.metadata.create_all(engine)
    maker = sessionmaker(engine)
    if new:
        migration.initialize_database(maker)
    with maker() as session:
        version = session.scalar(
            select(func.max(db_schema.SchemaChanges.schema_version))
        )
    if version != db_schema.SCHEMA_VERSION:
        sys.exit(
            f"The database is at version {version}, this Home Assistant writes "
            f"{db_schema.SCHEMA_VERSION}: start it once so that it migrates, stop it, "
            "and run this again."
        )
    return maker


def write(maker: sessionmaker[Session], rows: dict[str, list[Row]], now: float) -> int:
    """Put the rows in the database; return how many were written."""
    written = 0
    with maker() as session, session.begin():
        if not session.scalar(select(func.count(db_schema.RecorderRuns.run_id))):
            # A last run that ended a moment ago: no warning at the next start.
            session.add(
                db_schema.RecorderRuns(
                    start=datetime.fromtimestamp(now - 60, UTC),
                    end=datetime.fromtimestamp(now, UTC),
                )
            )
        metas = {
            meta.entity_id: meta
            for meta in session.scalars(select(db_schema.StatesMeta))
        }
        attributes: dict[str, int] = {}
        for entity_id, history in sorted(rows.items()):
            meta = metas.get(entity_id)
            if meta is None:
                meta = db_schema.StatesMeta(entity_id=entity_id)
                session.add(meta)
                session.flush()
                metas[entity_id] = meta
            earliest = session.scalar(
                select(func.min(db_schema.States.last_updated_ts)).where(
                    db_schema.States.metadata_id == meta.metadata_id
                )
            )
            if earliest is not None and earliest < now - KEPT_DAYS * DAY:
                continue
            ceiling = min(now, earliest) - 1 if earliest is not None else now
            changed = history[0][0]
            previous = None
            for moment, state, shared in history:
                if moment >= ceiling:
                    break
                text = json.dumps(shared, separators=(",", ":"), sort_keys=True)
                if text not in attributes:
                    row = db_schema.StateAttributes(
                        hash=db_schema.StateAttributes.hash_shared_attrs_bytes(
                            text.encode()
                        ),
                        shared_attrs=text,
                    )
                    session.add(row)
                    session.flush()
                    attributes[text] = row.attributes_id
                if state != previous:
                    changed = moment
                session.add(
                    db_schema.States(
                        state=state,
                        metadata_id=meta.metadata_id,
                        attributes_id=attributes[text],
                        last_updated_ts=moment,
                        last_changed_ts=None if changed == moment else changed,
                        origin_idx=0,
                        context_id_bin=CONTEXT,
                    )
                )
                previous = state
                written += 1
    return written


def backdate(config: Path, items: Iterable[Item], now: float) -> int:
    """Date the entities of the registry in the past; return how many were."""
    path = config / ".storage" / "core.entity_registry"
    if not path.exists():
        return 0
    document = json.loads(path.read_text(encoding="utf-8"))
    by_id = {entity: item for item in items for entity in rich_house.entity_ids(item)}
    count = 0
    for entry in document["data"]["entities"]:
        item = by_id.get(entry["entity_id"])
        if item is None:
            continue
        recent = _days_in(item) if _key(item) == "arrived" else None
        if recent is not None:
            ago = recent * DAY
        else:
            ago = (45 + random.Random(entry["entity_id"]).random() * 300) * DAY
        stamp = datetime.fromtimestamp(now - ago, UTC).isoformat()
        entry["created_at"] = entry["modified_at"] = stamp
        count += 1
    path.write_text(json.dumps(document, indent=2), encoding="utf-8")
    return count


def haunt(config: Path, items: Iterable[Item]) -> int:
    """Put the devices that do not answer in the registry; return how many.

    A template entity writes `unknown` before it learns it is unavailable, at every
    start: that would cut the run of `unavailable` states the editor reads to know since
    when a device is silent. An entry of the registry that no integration claims gets
    its `unavailable` state straight at the start, and the run goes on: it is what a
    device of an integration that cannot reach it looks like. The entry is a copy of
    one the helpers made, so it has all the fields this Home Assistant keeps.
    """
    registry = config / ".storage" / "core.entity_registry"
    areas = config / ".storage" / "core.area_registry"
    if not registry.exists() or not areas.exists():
        return 0
    document = json.loads(registry.read_text(encoding="utf-8"))
    entities = document["data"]["entities"]
    model = next(
        (e for e in entities if e["platform"] == "template" and not e["device_id"]),
        None,
    )
    ids = {area["name"]: area["id"] for area in _areas(areas)}
    known = {entry["entity_id"] for entry in entities}
    count = 0
    for item in items:
        if item.how != "ghost" or item.entity_id in known or model is None:
            continue
        slug = item.entity_id.partition(".")[2]
        entities.append(
            {
                **model,
                "entity_id": item.entity_id,
                "id": uuid.uuid5(uuid.NAMESPACE_URL, item.entity_id).hex,
                "unique_id": f"rich-house-{slug}",
                "platform": "rich_house",
                "config_entry_id": None,
                "config_subentry_id": None,
                "area_id": ids.get(item.room or ""),
                "name": None,
                "original_name": item.name,
                "object_id_base": None,
                "suggested_object_id": slug,
                "original_device_class": item.options.get("device_class"),
                "unit_of_measurement": item.options.get("unit_of_measurement"),
                "translation_key": None,
                "capabilities": None,
                "supported_features": 0,
                "hidden_by": None,
                "disabled_by": None,
                "entity_category": None,
                "device_class": None,
            }
        )
        count += 1
    registry.write_text(json.dumps(document, indent=2), encoding="utf-8")
    return count


def _areas(path: Path) -> list[dict[str, Any]]:
    return json.loads(path.read_text(encoding="utf-8"))["data"]["areas"]


def main(config: Path) -> None:
    """Do all of it."""
    refuse_if_running(config)
    added = ensure_configuration(config, [CONFIGURATION])
    if added:
        print(
            "configuration.yaml: the recorder keeps everything now (auto_purge: false)."
        )
    elif "purge_keep_days" in (config / "configuration.yaml").read_text(
        encoding="utf-8"
    ):
        print("Check that the recorder of configuration.yaml keeps at least 32 days.")
    now = time.time()
    items = [
        item
        for item in rich_house.EVERYTHING
        if item.how != "config" or item.domain != "scene"
    ]
    rows = build(items, zone_of(config), now)
    maker = open_database(config / "home-assistant_v2.db")
    written = write(maker, rows, now)
    silent = haunt(config, rich_house.EVERYTHING)
    dated = backdate(config, rich_house.EVERYTHING, now)
    print(f"{written} states for {len(rows)} entities, over {PAST_DAYS} days.")
    print(f"{dated} entities of the registry dated in the past.")
    print(f"{silent} devices that do not answer put in the registry.")
    print("Start Home Assistant again: script/develop.")


if __name__ == "__main__":
    main(CONFIG)

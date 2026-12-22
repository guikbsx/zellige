"""How each device was used over the last 30 days, and since when it is gone.

The only module that touches `homeassistant.components.recorder.history`: no page
of the documentation describes it, but Home Assistant's own history panel calls
it the same way (specs/003-editor/research.md, R11; "Non documenté" in AGENTS.md).
Whatever it cannot read is "no history", and the proposal then goes by the shape of
each domain: the history is a bonus, never a condition. The same goes for the start of
an outage, where the state of the device is the fallback (R110).
"""

import asyncio
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta
import logging
import time
from typing import Final, cast

from homeassistant.components import recorder
from homeassistant.components.recorder import get_instance, history
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, State, split_entity_id
from homeassistant.util import dt as dt_util

from .sizing import WINDOW_DAYS, Usage

# Seconds the proposal waits for the history before it goes on without it (SC-002).
TIMEOUT: Final = 2.5
# Rows of a setting less than this far apart are one gesture: a slide of the finger
# or a shutter on the move writes one row each time its level changes.
GESTURE_GAP: Final = 30.0
# The attributes that are a setting of a device, by domain.
SETTINGS: Final = {
    "climate": ("temperature", "target_temp_low", "target_temp_high"),
    "cover": ("current_position",),
    "fan": ("percentage",),
    "humidifier": ("humidity",),
    "light": ("brightness",),
    "media_player": ("volume_level",),
    "valve": ("current_position",),
    "water_heater": ("temperature",),
}
# A row of these says nothing of what the device does: it is on its way, or gone.
SKIPPED: Final = frozenset(
    {"unavailable", "unknown", "opening", "closing", "locking", "unlocking"}
)
# A device in one of these is not adjusted: only a device that is on is.
INACTIVE: Final = frozenset({"off", "standby"})
# How far back the start of an outage is looked for. A purge keeps less, never more.
OUTAGE_DAYS: Final = 365

_LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class Report:
    """The usage of the devices that have a history, and how much it covers."""

    usage: dict[str, Usage]
    # complete: every device is known from the start of the window; partial: some
    # are not, or only some have rows; none: nothing could be read.
    history: str


NONE: Final = Report({}, "none")


async def async_read(hass: HomeAssistant, entity_ids: Iterable[str]) -> Report:
    """Count what each device did, or answer `none` if the history cannot be read."""
    ids = sorted(set(entity_ids))
    if not ids or recorder.DOMAIN not in hass.config.components:
        return NONE
    end = dt_util.utcnow()
    start = end - timedelta(days=WINDOW_DAYS)
    deadline = time.monotonic() + TIMEOUT
    try:
        async with asyncio.timeout(TIMEOUT):
            return await get_instance(hass).async_add_executor_job(
                _read, hass, ids, start, end, deadline
            )
    except TimeoutError:
        _LOGGER.info(
            "The history took more than %s s: the proposal goes without", TIMEOUT
        )
    except Exception as err:  # noqa: BLE001 -- whatever the database says, the proposal still comes
        _LOGGER.warning(
            "The history cannot be read, the proposal goes without: %s", err
        )
    return NONE


def _read(
    hass: HomeAssistant,
    entity_ids: list[str],
    start: datetime,
    end: datetime,
    deadline: float,
) -> Report:
    """Read and count, one device at a time. Runs in the executor of the recorder.

    A thread that has begun cannot be cancelled: one device at a time lets it give
    up between two, once the answer is no longer waited for.
    """
    start_ts = start.timestamp()
    usage: dict[str, Usage] = {}
    known = 0
    for entity_id in entity_ids:
        if time.monotonic() > deadline:
            raise TimeoutError
        settings = SETTINGS.get(split_entity_id(entity_id)[0], ())
        states = history.get_significant_states(
            hass,
            start,
            end,
            [entity_id],
            include_start_time_state=True,
            # A change of attribute is a row of its own, and only a device with
            # settings needs them: a plug that reports its power does not.
            significant_changes_only=not settings,
            no_attributes=not settings,
        ).get(entity_id)
        if not states:
            continue
        usage[entity_id] = _count(cast("list[State]", states), settings)
        # The state at the start of the window says the device was there.
        known += states[0].last_updated_timestamp <= start_ts
    if not usage:
        return NONE
    return Report(usage, "complete" if known == len(entity_ids) else "partial")


def _count(states: list[State], settings: tuple[str, ...]) -> Usage:
    """Count the settings and the toggles in the rows of one device.

    The first row may be the state of the start of the window: it has no row before
    it, so nothing is counted on it, and it only sets the scene.
    """
    toggles = adjusted = 0
    previous: str | None = None
    levels: dict[str, object] = {}
    gesture_at: float | None = None
    for row in states:
        if row.state in SKIPPED:
            continue
        moment = row.last_updated_timestamp
        if previous is not None and row.state != previous:
            toggles += 1
        on = previous not in INACTIVE and row.state not in INACTIVE
        changed = False
        for attribute in settings:
            level = row.attributes.get(attribute)
            before = levels.get(attribute)
            levels[attribute] = level
            if on and None not in (before, level) and level != before:
                changed = True
        if changed:
            if gesture_at is None or moment - gesture_at > GESTURE_GAP:
                adjusted += 1
            gesture_at = moment
        previous = row.state
    return Usage(settings=adjusted, toggles=toggles)


async def async_outages(
    hass: HomeAssistant, entity_ids: Iterable[str]
) -> dict[str, datetime | None]:
    """Return when each device began to be unavailable, as far as the history knows.

    A device the history was read for but says nothing of has `None`. Nothing is said
    of the others when the history cannot be read, so that the next try reads again.
    """
    ids = sorted(set(entity_ids))
    if not ids or recorder.DOMAIN not in hass.config.components:
        return {}
    end = dt_util.utcnow()
    start = end - timedelta(days=OUTAGE_DAYS)
    deadline = time.monotonic() + TIMEOUT
    try:
        async with asyncio.timeout(TIMEOUT):
            return await get_instance(hass).async_add_executor_job(
                _outages, hass, ids, start, end, deadline
            )
    except TimeoutError:
        _LOGGER.info("The history took more than %s s: the state is taken", TIMEOUT)
    except Exception as err:  # noqa: BLE001 -- whatever the database says, the state is taken
        _LOGGER.warning("The history cannot be read, the state is taken: %s", err)
    return {}


def _outages(
    hass: HomeAssistant,
    entity_ids: list[str],
    start: datetime,
    end: datetime,
    deadline: float,
) -> dict[str, datetime | None]:
    """Read the unbroken run of unavailable rows that ends each history."""
    began: dict[str, datetime | None] = {}
    for entity_id in entity_ids:
        if time.monotonic() > deadline:
            raise TimeoutError
        rows = history.get_significant_states(
            hass,
            start,
            end,
            [entity_id],
            include_start_time_state=True,
            significant_changes_only=True,
            no_attributes=True,
        ).get(entity_id, [])
        began[entity_id] = None
        for row in reversed(cast("list[State]", rows)):
            if row.state != STATE_UNAVAILABLE:
                break
            # A restart writes the same state again, with a time of its own: the
            # first row of the run is the start.
            began[entity_id] = row.last_changed
    return began

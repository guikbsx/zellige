"""Build a past in the recorder: states at the times they would have happened."""

import time
from typing import Any

from homeassistant.core import HomeAssistant
from pytest_homeassistant.components.recorder.common import async_wait_recording_done

DAY = 86_400.0


def ago(days: float, seconds: float = 0.0) -> float:
    """Return a moment of the past, as seconds since the epoch."""
    return time.time() - days * DAY + seconds


async def record(
    hass: HomeAssistant, entity_id: str, *rows: tuple[float, str, dict[str, Any]]
) -> None:
    """Make an entity live through these states, at these times, in this order."""
    for moment, state, attributes in rows:
        hass.states.async_set(entity_id, state, attributes, timestamp=moment)
    await async_wait_recording_done(hass)

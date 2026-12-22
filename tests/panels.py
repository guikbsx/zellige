"""What the tests of the panels share: a stored file, and how to tell the time."""

from datetime import datetime, timedelta
from typing import Any

from homeassistant.util import dt as dt_util

KEY = "zellige.editor"

PANEL = "k3m9x2q7v1b8n4c6"
OTHER = "b7d2f9a4c1e8m5q3"
THIRD = "z9y8x7w6v5u4t3s2"

# A moment that every test of the panels starts from.
START = datetime(2026, 12, 22, 9, 40, 0, tzinfo=dt_util.UTC)


def seen(delta: timedelta | float = 0) -> str:
    """Return a time, `delta` after the start, as the server writes it."""
    if not isinstance(delta, timedelta):
        delta = timedelta(seconds=delta)
    return (START + delta).isoformat(timespec="seconds")


def panel(
    panel_id: str = PANEL,
    number: int = 1,
    name: str | None = None,
    screen_id: str | None = None,
    seen_at: str | None = None,
) -> dict[str, Any]:
    """Return a panel as the file and the events hold it."""
    return {
        "id": panel_id,
        "number": number,
        "name": name,
        "screen_id": screen_id,
        "seen_at": seen_at or seen(),
    }


def stored(
    panels: list[dict[str, Any]],
    next_number: int | None = None,
    *,
    suggestions: dict[str, Any] | None = None,
    minor: int = 1,
) -> dict[str, Any]:
    """Return the file `zellige.editor` as Home Assistant keeps it."""
    return {
        "version": 1,
        "minor_version": minor,
        "key": KEY,
        "data": {
            "panels": panels,
            "next_number": next_number or len(panels) + 1,
            "suggestions": suggestions or {},
        },
    }

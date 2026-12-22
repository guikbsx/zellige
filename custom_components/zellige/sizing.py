"""The size each device is proposed, from how it was used the last 30 days.

The thresholds are the only numbers of the rule: change them here, nothing else
knows them (specs/003-editor/data-model.md, "L'usage des 30 derniers jours").
"""

from dataclasses import dataclass
from typing import Final

from .domains import Domain
from .text import fold

# Days of history that count.
WINDOW_DAYS: Final = 30
# Settings in that time that earn a large tile: about two a week.
LARGE_FROM_SETTINGS: Final = 8
# A square page holds this many large tiles at most; a larger page, as many for its
# size (specs/004-screen-formats, FR-006).
MAX_LARGE: Final = 2
SQUARE_PLACES: Final = 12


@dataclass(frozen=True)
class Usage:
    """What a device did over the window.

    A setting is a gesture on a level (brightness, position, set point, volume,
    speed, target humidity) while the device is on; a toggle is a change of state.
    """

    settings: int = 0
    toggles: int = 0


@dataclass(frozen=True)
class Choice:
    """A size, and the reason the editor gives for it."""

    size: str
    # adjusted_often, state_glance, toggle_only, domain_shape or large_limit.
    code: str
    # The number the reason is about, if it has one.
    count: int | None


def choose(row: Domain, usage: Usage | None) -> Choice:
    """Return the size of a device; `usage` is None when nothing is known of it."""
    if usage is None:
        return Choice(row["proposed"], "domain_shape", None)
    if "large" in row["sizes"] and usage.settings >= LARGE_FROM_SETTINGS:
        return Choice("large", "adjusted_often", usage.settings)
    if row["proposed"] == "medium":
        return Choice("medium", "state_glance", usage.settings)
    return Choice("small", "toggle_only", usage.toggles)


def large_allowed(places: int) -> int:
    """Return how many large tiles a page of that many places holds at most."""
    return MAX_LARGE * places // SQUARE_PLACES


def capped(
    row: Domain, choice: Choice, large_on_page: int, limit: int = MAX_LARGE
) -> Choice:
    """Bring a large tile down when its page already holds enough of them."""
    if choice.size != "large" or large_on_page < limit:
        return choice
    size = "medium" if "medium" in row["sizes"] else "small"
    return Choice(size, "large_limit", choice.count)


def rank(entity_id: str, name: str, usage: Usage | None) -> tuple[int, str, str]:
    """Return a sort key: the most used first, then by name, then by identifier."""
    gestures = usage.settings + usage.toggles if usage else 0
    return -gestures, fold(name), entity_id

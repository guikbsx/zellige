"""The dimming level of each screen, as the wall draws it (R21).

The level is held by the « Brightness » number of the screen, which Home Assistant
restores after a restart. This object is what the walls follow: it keeps the last level
told, through the reloads of the entry, so that a wall is never lit up for the moment
between an unload and a load. The level is not in the document of the screens: an
administrator who edits a screen never meets a conflict because an automation dimmed it.
"""

from collections.abc import Callable, Collection

from homeassistant.core import CALLBACK_TYPE, callback
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN

# The whole range: 100 leaves the wall as it is, and 0 dims it as far as it may go.
MIN_LEVEL = 0
MAX_LEVEL = 100


class Display:
    """The level of the screens that have one, from 0 to 100."""

    def __init__(self) -> None:
        """Start with no level: a screen that has none is not dimmed."""
        self._levels: dict[str, int] = {}
        self._listeners: set[Callable[[], None]] = set()

    @property
    def levels(self) -> dict[str, int]:
        """Return the levels, by screen."""
        return dict(sorted(self._levels.items()))

    @callback
    def async_set(self, screen_id: str, level: int) -> None:
        """Take the level of a screen, and tell the walls if it is not the same."""
        if self._levels.get(screen_id) == level:
            return
        self._levels[screen_id] = level
        self._notify()

    @callback
    def async_forget(self, screen_id: str) -> None:
        """Forget the level of a screen: it is not dimmed any more."""
        if self._levels.pop(screen_id, None) is not None:
            self._notify()

    @callback
    def async_keep_screens(self, screen_ids: Collection[str]) -> None:
        """Forget the levels of the screens that are gone."""
        gone = [screen_id for screen_id in self._levels if screen_id not in screen_ids]
        for screen_id in gone:
            del self._levels[screen_id]
        if gone:
            self._notify()

    @callback
    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` on every change, until unsubscribed."""
        self._listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._listeners.discard(listener)

        return unsubscribe

    @callback
    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()


DISPLAY: HassKey[Display] = HassKey(f"{DOMAIN}_display")

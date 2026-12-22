"""What the editor remembers apart from the screens: the panels that are there.

A wall sends a signal every 30 seconds (R14). For each wall the server keeps an
identifier the wall drew at random, a number, a name the administrator may give, the
screen it shows and the time. It is a file of its own, `zellige.editor`, so that a
signal never moves the version of a screen that someone is editing (R6), and it is
written late: a restart loses a minute at most (A-19).
"""

from collections.abc import Callable, Mapping
from datetime import datetime, timedelta
import logging
from typing import Any, Final, TypedDict

from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey
import probatio

from .const import DOMAIN

STORAGE_KEY: Final = f"{DOMAIN}.editor"
STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 1

MAX_PANELS: Final = 50
# A panel that has said nothing for this long is forgotten.
FORGET_AFTER: Final = timedelta(days=90)
# A signal that comes back sooner, for the same screen, is taken for nothing.
REPEAT_WITHIN: Final = timedelta(seconds=5)
# Seconds before a change is written: see `Memory._touch`.
SAVE_DELAY: Final = 60

PANEL_ID: Final = r"^[a-z0-9]{16,32}\Z"
NAME_MAX_LENGTH: Final = 40

_LOGGER = logging.getLogger(__name__)


class Panel(TypedDict):
    """A wall panel, as the file keeps it and as the editor is told."""

    id: str
    number: int
    name: str | None
    screen_id: str | None
    seen_at: str


class PanelError(Exception):
    """A change that is refused. Its code is stable: the editor tests it (A-24)."""

    code: str

    def __init__(self, message: str) -> None:
        """Say why: the editor writes the sentence, not the server."""
        super().__init__(message)
        self.message = message


class LimitReachedError(PanelError):
    """Fifty panels are known already."""

    code = "limit_reached"


class NotFoundError(PanelError):
    """No panel has this identifier."""

    code = "not_found"


def _whole(value: object) -> int:
    # `True` is an `int` to Python, not to a file.
    if type(value) is not int:
        msg = "expected a whole number"
        raise probatio.Invalid(msg)
    return value


def _time(value: object) -> str:
    try:
        moment = datetime.fromisoformat(value) if isinstance(value, str) else None
    except ValueError:
        moment = None
    if moment is None or moment.tzinfo is None:
        msg = "expected a date with its time zone"
        raise probatio.Invalid(msg)
    return str(value)


_NUMBER = probatio.All(_whole, probatio.Range(min=1))
_NAME = probatio.All(str, probatio.Length(min=1, max=NAME_MAX_LENGTH))

_PANEL = probatio.Schema(
    {
        probatio.Required("id"): probatio.All(str, probatio.Match(PANEL_ID)),
        probatio.Required("number"): _NUMBER,
        probatio.Optional("name", default=None): probatio.Any(None, _NAME),
        probatio.Optional("screen_id", default=None): probatio.Any(None, str),
        probatio.Required("seen_at"): _time,
    },
    extra=probatio.REMOVE_EXTRA,
)


def _when(panel: Panel) -> datetime:
    return datetime.fromisoformat(panel["seen_at"])


def _stamp(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds")


def _read(data: object) -> tuple[list[Panel], int, dict[str, Any]]:
    """Read the panels the file holds, and leave out what cannot be read.

    A panel says itself again within 30 seconds, so a line that does not make sense is
    not worth stopping Zellige for (A-20): it is said in the log, and goes at the
    next write.
    The marks of the suggestions are another lot's: they are kept as they were read.
    """
    if not isinstance(data, Mapping):
        _LOGGER.warning("The saved panels cannot be read: the file is no document")
        return [], 1, {}
    items = data.get("panels", [])
    if not isinstance(items, list):
        _LOGGER.warning("The saved panels cannot be read: they are not a list")
        items = []
    panels: list[Panel] = []
    for item in items:
        try:
            panel: Panel = _PANEL(item)
        except probatio.Invalid as err:
            _LOGGER.warning("A saved panel cannot be read: %s", err)
            continue
        if all(other["id"] != panel["id"] for other in panels):
            panels.append(panel)
    # A number is never used twice: the counter outlives the panels forgotten.
    counter = data.get("next_number")
    highest = max((panel["number"] for panel in panels), default=0)
    if type(counter) is not int or counter <= highest:
        counter = highest + 1
    marks = data.get("suggestions")
    return panels, counter, dict(marks) if isinstance(marks, Mapping) else {}


class Memory:
    """The panels, kept in memory and written late.

    It outlives the reloads of the entry, so that a reload never reads back a file
    that is still waiting to be written (A-19).
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Start empty: `async_load` reads the file."""
        self._store = _store(hass)
        self._panels: list[Panel] = []
        self._next_number = 1
        # The marks of the suggestions live in the same file: kept as they are read.
        self._suggestions: dict[str, Any] = {}
        self._loaded = False
        self._write_planned = False
        self._listeners: set[Callable[[], None]] = set()
        # Moves with every signal that is taken into account, whether or not it changed
        # what is shown: whoever follows the panels sends the time again on its beat.
        self.heard = 0

    @property
    def panels(self) -> list[Panel]:
        """Return the panels, in the order of their arrival."""
        return [Panel(**panel) for panel in self._panels]

    async def async_load(self) -> None:
        """Read the file, once per run.

        A panel that has been silent for 90 days is left out. Raises
        `UnsupportedStorageVersionError` for a file of a newer major version.
        """
        if self._loaded:
            return
        if (data := await self._store.async_load()) is not None:
            panels, self._next_number, self._suggestions = _read(data)
            now = dt_util.utcnow()
            self._panels = [
                panel for panel in panels if now - _when(panel) < FORGET_AFTER
            ]
        self._loaded = True

    @callback
    def async_ping(self, panel_id: str, screen_id: str | None) -> None:
        """Take a signal of a panel: it is there, and it shows this screen.

        Raises `LimitReachedError` when it is a new panel and fifty are known.
        """
        now = dt_util.utcnow()
        panel = self._find(panel_id)
        if panel is None:
            self._forget_the_silent(now)
            if len(self._panels) >= MAX_PANELS:
                msg = f"{MAX_PANELS} panels are known"
                raise LimitReachedError(msg)
            panel = Panel(
                id=panel_id,
                number=self._next_number,
                name=None,
                screen_id=screen_id,
                seen_at=_stamp(now),
            )
            self._next_number += 1
            self._panels.append(panel)
            moved = True
        else:
            # A clock that was put back must not silence a panel for as long.
            if (
                panel["screen_id"] == screen_id
                and timedelta() <= now - _when(panel) < REPEAT_WITHIN
            ):
                return
            moved = panel["screen_id"] != screen_id
            panel["screen_id"] = screen_id
            panel["seen_at"] = _stamp(now)
        self.heard += 1
        self._touch()
        if moved:
            self.async_notify()

    @callback
    def async_rename(self, panel_id: str, name: str | None) -> None:
        """Give a panel a name, or take it back with `None`."""
        self._known(panel_id)["name"] = name
        self._touch()
        self.async_notify()

    @callback
    def async_forget(self, panel_id: str) -> None:
        """Forget a panel: the next signal it sends makes it a new one."""
        self._panels.remove(self._known(panel_id))
        self._touch()
        self.async_notify()

    async def async_remove(self) -> None:
        """Delete the file and the write that is waiting for it, and forget all."""
        await self._store.async_remove()
        self._reset()

    @callback
    def _reset(self) -> None:
        self._panels = []
        self._next_number = 1
        self._suggestions = {}
        self._loaded = False
        self._write_planned = False
        self.async_notify()

    @callback
    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` on every change of what is shown, until unsubscribed."""
        self._listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._listeners.discard(listener)

        return unsubscribe

    @callback
    def async_notify(self) -> None:
        """Tell the listeners to send what they follow again."""
        for listener in list(self._listeners):
            listener()

    def _find(self, panel_id: str) -> Panel | None:
        return next((panel for panel in self._panels if panel["id"] == panel_id), None)

    def _known(self, panel_id: str) -> Panel:
        if (panel := self._find(panel_id)) is None:
            msg = "no panel has this identifier"
            raise NotFoundError(msg)
        return panel

    def _forget_the_silent(self, now: datetime) -> None:
        self._panels = [
            panel for panel in self._panels if now - _when(panel) < FORGET_AFTER
        ]

    @callback
    def _touch(self) -> None:
        """Have the change written within a minute.

        The delay does not start over with each change: with a signal every 30 seconds,
        the write would never come. What is written is what the panels are then.
        """
        if not self._write_planned:
            self._write_planned = True
            self._store.async_delay_save(self._to_write, SAVE_DELAY)

    def _to_write(self) -> dict[str, Any]:
        self._write_planned = False
        return {
            "panels": self.panels,
            "next_number": self._next_number,
            "suggestions": self._suggestions,
        }


MEMORY: HassKey[Memory] = HassKey(f"{DOMAIN}_memory")


async def async_remove(hass: HomeAssistant) -> None:
    """Delete the file, even if the entry never loaded."""
    if memory := hass.data.get(MEMORY):
        # Its own store holds the write that is waiting: a new one would not stop it.
        await memory.async_remove()
    else:
        await _store(hass).async_remove()


def _store(hass: HomeAssistant) -> Store[Mapping[str, Any]]:
    return Store(
        hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
    )

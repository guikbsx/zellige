"""What the editor remembers apart from the screens: the panels, and the marks.

A wall sends a signal every 30 seconds (R14). For each wall the server keeps an
identifier the wall drew at random, a number, a name the administrator may give, the
screen it shows and the time; and, since 1.2, whether it was deleted or sent back to
the list of screens (specs/006-home-screens). The marks are the suggestions the
administrator set
aside, « Ignorer » or « Garder ». It is a file of its own, `zellige.editor`, so that
a signal or a mark never moves the version of a screen that someone is editing (R6),
and it is written late: a restart loses a minute at most (A-19).
"""

from collections.abc import Callable, Collection, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
import logging
from typing import Any, Final, NotRequired, TypedDict

from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey
import probatio

from .const import DOMAIN

STORAGE_KEY: Final = f"{DOMAIN}.editor"
STORAGE_VERSION: Final = 1
# 1.2 adds the marks of a deleted and of a dissociated panel, absent when false.
STORAGE_MINOR_VERSION: Final = 2

MAX_PANELS: Final = 50
# A panel that has said nothing for this long is forgotten.
FORGET_AFTER: Final = timedelta(days=90)
# A signal that comes back sooner, for the same screen and the same words, is taken for
# nothing.
REPEAT_WITHIN: Final = timedelta(seconds=5)
# A panel is online up to this long after its last signal, as the editor says it.
ONLINE_FOR: Final = timedelta(seconds=120)
# What a wall may say of the page in front: one to five, or « Home » (R21).
PAGES: Final = ("1", "2", "3", "4", "5", "home")
# Seconds before a change is written: see `Memory._touch`.
SAVE_DELAY: Final = 60

PANEL_ID: Final = r"^[a-z0-9]{16,32}\Z"
NAME_MAX_LENGTH: Final = 40
# The three situations a suggestion can be about (FR-049).
KINDS: Final = ("new_device", "unreachable", "gone")
MAX_ENTITY_ID_LENGTH: Final = 255

_LOGGER = logging.getLogger(__name__)


class Panel(TypedDict):
    """A wall panel, as the file keeps it and as the editor is told."""

    id: str
    number: int
    name: str | None
    screen_id: str | None
    seen_at: str
    # Removed by the administrator: not listed, and kept so that it does not come
    # back by itself, until it is restored (FR-050).
    deleted: NotRequired[bool]
    # Sent back to the list of screens, until it says it shows none (FR-051).
    dissociated: NotRequired[bool]


class Mark(TypedDict):
    """A suggestion set aside: the situation, and when it was."""

    kind: str
    entity_id: str
    marked_at: str
    # The start of the outage that was kept: only for `unreachable`.
    since: NotRequired[str]


@dataclass(frozen=True)
class Shown:
    """What the wall that spoke last says it shows: `None` when it does not say."""

    page: str | None
    asleep: bool | None
    seen_at: datetime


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

_MARK = probatio.Schema(
    {
        probatio.Required("kind"): probatio.In(KINDS),
        probatio.Required("entity_id"): probatio.All(
            str, probatio.Length(min=1, max=MAX_ENTITY_ID_LENGTH)
        ),
        probatio.Required("marked_at"): _time,
        probatio.Optional("since"): _time,
    },
    extra=probatio.REMOVE_EXTRA,
)

_PANEL = probatio.Schema(
    {
        probatio.Required("id"): probatio.All(str, probatio.Match(PANEL_ID)),
        probatio.Required("number"): _NUMBER,
        probatio.Optional("name", default=None): probatio.Any(None, _NAME),
        probatio.Optional("screen_id", default=None): probatio.Any(None, str),
        probatio.Required("seen_at"): _time,
        probatio.Optional("deleted"): bool,
        probatio.Optional("dissociated"): bool,
    },
    extra=probatio.REMOVE_EXTRA,
)


def _when(panel: Panel) -> datetime:
    return datetime.fromisoformat(panel["seen_at"])


def _stamp(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds")


def _read(data: object) -> tuple[list[Panel], int, dict[str, list[Mark]]]:
    """Read the panels and the marks the file holds, and leave out what cannot be read.

    A panel says itself again within 30 seconds, and a mark is a choice the
    administrator can make again, so a line that does not make sense is not worth
    stopping Zellige for (A-20): it is said in the log, and goes at the next write.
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
    return panels, counter, _read_marks(data.get("suggestions"))


def _read_marks(data: object) -> dict[str, list[Mark]]:
    marks: dict[str, list[Mark]] = {}
    for screen_id, items in data.items() if isinstance(data, Mapping) else ():
        if not isinstance(items, list):
            _LOGGER.warning("The saved marks of a screen cannot be read")
            continue
        kept: list[Mark] = []
        for item in items:
            try:
                kept.append(_MARK(item))
            except probatio.Invalid as err:
                _LOGGER.warning("A saved mark cannot be read: %s", err)
        if kept:
            marks[screen_id] = kept
    return marks


class _MemoryStore(Store[Mapping[str, Any]]):
    """The `Store` of the panels and marks (A-17)."""

    async def _async_migrate_func(
        self,
        old_major_version: int,  # noqa: ARG002
        old_minor_version: int,  # noqa: ARG002
        old_data: Mapping[str, Any],
    ) -> Mapping[str, Any]:
        """Keep the content: what 1.2 adds is absent from every panel of 1.1."""
        return old_data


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
        self._marks: dict[str, list[Mark]] = {}
        self._loaded = False
        self._write_planned = False
        self._listeners: set[Callable[[], None]] = set()
        self._mark_listeners: set[Callable[[], None]] = set()
        self._live_listeners: set[Callable[[], None]] = set()
        self._state_listeners: set[Callable[[], None]] = set()
        # What each wall says of the page in front and of its sleep. It is what a panel
        # shows now, not what Home Assistant must remember: it is not in the file.
        self._shown: dict[str, tuple[str | None, bool | None]] = {}
        # Moves with every signal that is taken into account, whether or not it changed
        # what is shown: whoever follows the panels sends the time again on its beat.
        self.heard = 0

    @property
    def panels(self) -> list[Panel]:
        """Return the panels not deleted, in the order of their arrival."""
        return [
            Panel(
                id=panel["id"],
                number=panel["number"],
                name=panel["name"],
                screen_id=panel["screen_id"],
                seen_at=panel["seen_at"],
            )
            for panel in self._panels
            if not panel.get("deleted")
        ]

    def state_of(self, panel_id: str) -> str:
        """Say what a wall has to do: nothing (`linked`), or what was asked of it."""
        panel = self._find(panel_id) or {}
        if panel.get("deleted"):
            return "deleted"
        return "dissociated" if panel.get("dissociated") else "linked"

    @property
    def marks(self) -> dict[str, list[Mark]]:
        """Return the marks of each screen, in the order they were made."""
        return {
            screen_id: [Mark(**mark) for mark in marks]
            for screen_id, marks in self._marks.items()
        }

    async def async_load(self) -> None:
        """Read the file, once per run.

        A panel that has been silent for 90 days is left out. Raises
        `UnsupportedStorageVersionError` for a file of a newer major version.
        """
        if self._loaded:
            return
        if (data := await self._store.async_load()) is not None:
            panels, self._next_number, self._marks = _read(data)
            now = dt_util.utcnow()
            self._panels = [
                panel for panel in panels if now - _when(panel) < FORGET_AFTER
            ]
        self._loaded = True

    @callback
    def async_ping(
        self,
        panel_id: str,
        screen_id: str | None,
        *,
        page: str | None = None,
        asleep: bool | None = None,
    ) -> None:
        """Take a signal of a panel: it is there, it shows this screen, and this of it.

        Raises `LimitReachedError` when it is a new panel and fifty are known.
        """
        now = dt_util.utcnow()
        panel = self._find(panel_id)
        if panel and panel.get("deleted"):
            # Its mark lasts as long as the wall speaks; nothing else changes.
            panel["seen_at"] = _stamp(now)
            self._touch()
            return
        if panel and panel.get("dissociated"):
            if screen_id is None:
                del panel["dissociated"]
                self._touch()
                self._notify_states()
            # It has not heard yet: the screen it still shows is not taken back.
            screen_id = None
        shown = (page, asleep)
        if panel is None:
            self._forget_the_silent(now)
            if len(self.panels) >= MAX_PANELS:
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
            moved = changed = True
        else:
            # A clock that was put back must not silence a panel for as long.
            same = (
                panel["screen_id"] == screen_id and self._shown.get(panel_id) == shown
            )
            if same and timedelta() <= now - _when(panel) < REPEAT_WITHIN:
                return
            moved = panel["screen_id"] != screen_id
            # A panel that had gone quiet is back, even if it says what it said.
            changed = (
                moved
                or self._shown.get(panel_id) != shown
                or now - _when(panel) >= ONLINE_FOR
            )
            panel["screen_id"] = screen_id
            panel["seen_at"] = _stamp(now)
        self._shown[panel_id] = shown
        self.heard += 1
        self._touch()
        if moved:
            self.async_notify()
        if changed:
            self._notify_live()

    def live_of(self, screen_id: str) -> Shown | None:
        """Say what the wall that spoke last says, among those online on this screen."""
        now = dt_util.utcnow()
        speaking = [
            panel
            for panel in self._panels
            if panel["screen_id"] == screen_id and now - _when(panel) < ONLINE_FOR
        ]
        if not speaking:
            return None
        latest = max(speaking, key=lambda panel: (_when(panel), panel["number"]))
        page, asleep = self._shown.get(latest["id"], (None, None))
        return Shown(page, asleep, _when(latest))

    @callback
    def async_rename(self, panel_id: str, name: str | None) -> None:
        """Give a panel a name, or take it back with `None`."""
        self._known(panel_id)["name"] = name
        self._touch()
        self.async_notify()

    @callback
    def async_delete(self, panel_id: str) -> None:
        """Delete a panel, online or not: it stays out until it is restored."""
        panel = self._known(panel_id)
        panel["deleted"] = True
        panel.pop("dissociated", None)
        self._unlink(panel)

    @callback
    def async_dissociate(self, panel_id: str) -> None:
        """Send a panel back to the list of screens; it stays known."""
        panel = self._known(panel_id)
        panel["dissociated"] = True
        self._unlink(panel)

    @callback
    def async_restore(self, panel_id: str) -> None:
        """Take a deleted panel back, with no screen; any other is left as it is."""
        panel = self._find(panel_id)
        if not panel or not panel.get("deleted"):
            return
        del panel["deleted"]
        panel["seen_at"] = _stamp(dt_util.utcnow())
        self._touch()
        self.async_notify()
        self._notify_states()

    @callback
    def _unlink(self, panel: Panel) -> None:
        """Take its screen from a panel, and tell everyone who follows."""
        panel["screen_id"] = None
        self._shown.pop(panel["id"], None)
        self._touch()
        self.async_notify()
        self._notify_live()
        self._notify_states()

    @callback
    def async_mark(
        self, screen_id: str, kind: str, entity_id: str, since: str | None
    ) -> None:
        """Set a suggestion aside; once more, for the same outage, changes nothing."""
        marks = self._marks.setdefault(screen_id, [])
        mark = Mark(kind=kind, entity_id=entity_id, marked_at=_stamp(dt_util.utcnow()))
        if since is not None:
            mark["since"] = since
        for index, known in enumerate(marks):
            if (known["kind"], known["entity_id"]) == (kind, entity_id):
                if known.get("since") == since:
                    return
                marks[index] = mark
                break
        else:
            marks.append(mark)
        self._touch()
        self._notify_marks()

    @callback
    def async_unmark(self, screen_id: str, kind: str, entity_id: str) -> None:
        """Take a suggestion back. A suggestion that is not set aside stays as it is."""
        marks = self._marks.get(screen_id, [])
        kept = [m for m in marks if (m["kind"], m["entity_id"]) != (kind, entity_id)]
        if len(kept) == len(marks):
            return
        self._set_marks(screen_id, kept)
        self._touch()
        self._notify_marks()

    def mark_of(self, screen_id: str, kind: str, entity_id: str) -> Mark | None:
        """Return the mark of a suggestion, if it is set aside."""
        return next(
            (
                Mark(**mark)
                for mark in self._marks.get(screen_id, [])
                if (mark["kind"], mark["entity_id"]) == (kind, entity_id)
            ),
            None,
        )

    @callback
    def async_keep_marks(self, live: Collection[tuple[str, str, str]]) -> None:
        """Forget the marks whose situation is no more: it may come back (FR-051).

        Nobody is told: the answer this goes with already leaves them out.
        """
        for screen_id, marks in list(self._marks.items()):
            kept = [m for m in marks if (screen_id, m["kind"], m["entity_id"]) in live]
            if len(kept) != len(marks):
                self._set_marks(screen_id, kept)
                self._touch()

    @callback
    def async_keep_screens(self, screen_ids: Collection[str]) -> None:
        """Forget the marks of the screens that are gone."""
        for screen_id in list(self._marks):
            if screen_id not in screen_ids:
                del self._marks[screen_id]
                self._touch()

    @callback
    def async_listen_live(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` when what a screen shows may have changed.

        A panel that is silent for two minutes changes nothing here: it is for who
        listens to look at the time.
        """
        self._live_listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._live_listeners.discard(listener)

        return unsubscribe

    @callback
    def async_listen_marks(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` when a mark is made or taken back, until unsubscribed."""
        self._mark_listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._mark_listeners.discard(listener)

        return unsubscribe

    async def async_remove(self) -> None:
        """Delete the file and the write that is waiting for it, and forget all."""
        await self._store.async_remove()
        self._reset()

    @callback
    def _reset(self) -> None:
        self._panels = []
        self._next_number = 1
        self._marks = {}
        self._shown = {}
        self._loaded = False
        self._write_planned = False
        self.async_notify()
        self._notify_marks()
        self._notify_live()
        self._notify_states()

    @callback
    def async_listen_states(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` when a panel may have been deleted or dissociated."""
        self._state_listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._state_listeners.discard(listener)

        return unsubscribe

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

    @callback
    def _notify_live(self) -> None:
        for listener in list(self._live_listeners):
            listener()

    @callback
    def _notify_marks(self) -> None:
        for listener in list(self._mark_listeners):
            listener()

    @callback
    def _notify_states(self) -> None:
        for listener in list(self._state_listeners):
            listener()

    def _set_marks(self, screen_id: str, marks: list[Mark]) -> None:
        if marks:
            self._marks[screen_id] = marks
        else:
            self._marks.pop(screen_id, None)

    def _find(self, panel_id: str) -> Panel | None:
        return next((panel for panel in self._panels if panel["id"] == panel_id), None)

    def _known(self, panel_id: str) -> Panel:
        if (panel := self._find(panel_id)) is None or panel.get("deleted"):
            msg = "no panel has this identifier"
            raise NotFoundError(msg)
        return panel

    def _forget_the_silent(self, now: datetime) -> None:
        self._panels = [
            panel for panel in self._panels if now - _when(panel) < FORGET_AFTER
        ]
        known = {panel["id"] for panel in self._panels}
        self._shown = {key: shown for key, shown in self._shown.items() if key in known}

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
            "panels": [Panel(**panel) for panel in self._panels],
            "next_number": self._next_number,
            "suggestions": self.marks,
        }


MEMORY: HassKey[Memory] = HassKey(f"{DOMAIN}_memory")


async def async_remove(hass: HomeAssistant) -> None:
    """Delete the file, even if the entry never loaded."""
    if memory := hass.data.get(MEMORY):
        # Its own store holds the write that is waiting: a new one would not stop it.
        await memory.async_remove()
    else:
        await _store(hass).async_remove()


def _store(hass: HomeAssistant) -> _MemoryStore:
    return _MemoryStore(
        hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
    )

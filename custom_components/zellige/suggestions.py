"""What the editor may suggest for a screen, worked out from Home Assistant on demand.

Three situations (FR-049): a device arrived in a room of the screen, a tile no longer
answers, a tile's device is gone or in another room. A screen without a room has no
suggestion (specs/006, FR-013). A suggestion only proposes:
nothing here ever changes a screen (FR-006, FR-050). What the administrator sets aside,
« Ignorer » or « Garder », is a mark in the memory of the editor; it goes away with its
situation, and the suggestion can then come back (FR-051).
"""

from datetime import datetime, timedelta
from typing import Final, NotRequired, TypedDict

from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import CoreState, HomeAssistant, split_entity_id
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey

from . import catalog, usage
from .const import DOMAIN
from .domains import Domain
from .layout import ADAPTIVE_PLACES, GRIDS, SIZES, Grid, Page, Screen
from .memory import MEMORY, Mark
from .rooms import area_id_of
from .storage import SCREENS

NEW_DEVICE: Final = "new_device"
UNREACHABLE: Final = "unreachable"
GONE: Final = "gone"
# The order of the cards of a screen.
KINDS: Final = (NEW_DEVICE, UNREACHABLE, GONE)
# A tile that does not answer is suggested once it has been so for this long.
UNREACHABLE_AFTER: Final = timedelta(days=3)


class Place(TypedDict):
    """Where a tile would go: a page of the screen and, on a grid, a place."""

    page: int
    # Not on an adaptive screen: the tile goes at the end of the page.
    col: NotRequired[int]
    row: NotRequired[int]


class Suggestion(TypedDict):
    """One card of the editor."""

    screen_id: str
    kind: str
    entity_id: str
    # `new_device`: when it arrived; `unreachable`: when the outage began; `gone`: none.
    since: str | None
    size: NotRequired[str]
    sizes: NotRequired[list[str]]
    place: NotRequired[Place | None]


class Ignored(Suggestion):
    """A suggestion that was set aside, and when."""

    marked_at: str


class Current(TypedDict):
    """What the editor is told: what is suggested, and what is set aside."""

    suggestions: list[Suggestion]
    ignored: list[Ignored]


def _stamp(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds")


def _entities(screen: Screen) -> list[str]:
    """Return the devices the tiles of a screen show, each one once."""
    found = (
        tile["entity_id"]
        for page in screen["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    )
    return list(dict.fromkeys(found))


def _first_free(pages: list[Page], size: str, grid: Grid | None) -> Place | None:
    """Return the first place of a size, reading the pages, then row by row."""
    width, height = SIZES[size]
    for number, page in enumerate(pages):
        if grid is None:
            used = sum(
                SIZES[tile["size"]][0] * SIZES[tile["size"]][1]
                for tile in page["tiles"]
            )
            if used + width * height <= ADAPTIVE_PLACES:
                return {"page": number}
            continue
        taken = {
            (tile["col"] + x, tile["row"] + y)
            for tile in page["tiles"]
            for x in range(SIZES[tile["size"]][0])
            for y in range(SIZES[tile["size"]][1])
        }
        for row in range(grid.rows - height + 1):
            for col in range(grid.columns - width + 1):
                if not taken & {
                    (col + x, row + y) for x in range(width) for y in range(height)
                }:
                    return {"page": number, "col": col, "row": row}
    return None


def _fit(screen: Screen, row: Domain) -> tuple[str, list[str], Place | None]:
    """Return the size to offer, the sizes that fit, and the place of the first."""
    grid = GRIDS.get(screen["format"])
    places = {size: _first_free(screen["pages"], size, grid) for size in row["sizes"]}
    sizes = [size for size, place in places.items() if place]
    # What the domain proposes if it fits, else the largest that does. A tall tile
    # is offered but never chosen: not every device of a domain has a gauge.
    chosen = [size for size in sizes if size != "tall"]
    size = (
        row["proposed"]
        if row["proposed"] in sizes
        else (chosen or [row["proposed"]])[-1]
    )
    return size, sizes, places.get(size)


class Suggestions:
    """What can be suggested, and what the administrator has set aside."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Start knowing nothing: it is all read when asked."""
        self._hass = hass
        # When each outage began, once the history said it: it holds while it lasts.
        self._began: dict[str, datetime | None] = {}
        # The devices the tiles show, for whoever follows their states.
        self.watched: frozenset[str] = frozenset()

    async def async_situations(self) -> list[Suggestion]:
        """Return every situation that holds now, for each screen, as a suggestion.

        An outage is there from its first minute: `async_current` waits three days.
        """
        hass = self._hass
        screens = hass.data[SCREENS]
        with_rooms = [
            screen for screen in screens.layout["screens"] if screen["area_ids"]
        ]
        listed = {screen["id"]: _entities(screen) for screen in with_rooms}
        self.watched = frozenset().union(*listed.values())
        down = await self._read_outages()
        new_devices = self._new_devices()
        found: list[Suggestion] = []
        for screen in with_rooms:
            on_screen = listed[screen["id"]]
            mine: list[Suggestion] = [
                self._new_device(screen, entity, screens.domains)
                for area_id in screen["area_ids"]
                for entity in new_devices.get(area_id, [])
                if entity["entity_id"] not in on_screen
            ]
            for entity_id in on_screen:
                if self._is_gone(screen, entity_id):
                    mine.append(_suggestion(screen, GONE, entity_id, None))
                elif entity_id in down:
                    since = self._began.get(entity_id) or down[entity_id]
                    mine.append(_suggestion(screen, UNREACHABLE, entity_id, since))
            found += sorted(
                mine, key=lambda one: (KINDS.index(one["kind"]), one["entity_id"])
            )
        return found

    async def async_current(self) -> Current:
        """Return what is suggested and what is set aside, and forget the stale marks.

        Nothing is said while Home Assistant starts: the states of the other
        integrations are not all there, and a mark must not be lost to that.
        """
        current: Current = {"suggestions": [], "ignored": []}
        hass = self._hass
        if hass.state is not CoreState.running:
            return current
        found = await self.async_situations()
        memory = hass.data[MEMORY]
        memory.async_keep_marks(
            {(one["screen_id"], one["kind"], one["entity_id"]) for one in found}
        )
        now = dt_util.utcnow()
        for one in found:
            if one["kind"] == UNREACHABLE and now - _moment(one) <= UNREACHABLE_AFTER:
                continue
            mark = memory.mark_of(one["screen_id"], one["kind"], one["entity_id"])
            if mark and not _is_another_outage(one, mark):
                current["ignored"].append({**one, "marked_at": mark["marked_at"]})
            else:
                current["suggestions"].append(one)
        return current

    async def _read_outages(self) -> dict[str, datetime]:
        """Return the tiles that do not answer, and since when their state says.

        The history knows better when it can say: what it said is kept for as long as
        the outage lasts, and what it could not say is asked again next time.
        """
        hass = self._hass
        down = {
            entity_id: state.last_changed
            for entity_id in self.watched
            if (state := hass.states.get(entity_id))
            and state.state == STATE_UNAVAILABLE
        }
        self._began = {
            entity_id: moment
            for entity_id, moment in self._began.items()
            if entity_id in down
        }
        if unknown := down.keys() - self._began.keys():
            self._began.update(await usage.async_outages(hass, unknown))
        return down

    def _new_devices(self) -> dict[str, list[catalog.Entity]]:
        """Return the devices a room would offer, by room."""
        rooms: dict[str, list[catalog.Entity]] = {}
        screens = self._hass.data[SCREENS]
        if not any(screen["area_ids"] for screen in screens.layout["screens"]):
            return rooms
        for entity in catalog.async_snapshot(self._hass, screens.domains)["entities"]:
            if entity["level"] == 1 and entity["area_id"]:
                rooms.setdefault(entity["area_id"], []).append(entity)
        return rooms

    def _new_device(
        self, screen: Screen, entity: catalog.Entity, domains: dict[str, Domain]
    ) -> Suggestion:
        size, sizes, place = _fit(
            screen, domains[split_entity_id(entity["entity_id"])[0]]
        )
        added = entity["added"]
        return {
            **_suggestion(
                screen,
                NEW_DEVICE,
                entity["entity_id"],
                datetime.fromisoformat(added) if added else None,
            ),
            "size": size,
            "sizes": sizes,
            "place": place,
        }

    def _is_gone(self, screen: Screen, entity_id: str) -> bool:
        """Say if the entity no longer exists, or is in no room of the screen.

        An entity that is in no room at all is not said to have left one: most of
        what is added by hand never was in a room.
        """
        hass = self._hass
        entry = er.async_get(hass).async_get(entity_id)
        if hass.states.get(entity_id) is None and (entry is None or entry.disabled):
            return True
        room = area_id_of(hass, entry)
        return bool(room and room not in screen["area_ids"])


def _suggestion(
    screen: Screen, kind: str, entity_id: str, since: datetime | None
) -> Suggestion:
    return {
        "screen_id": screen["id"],
        "kind": kind,
        "entity_id": entity_id,
        "since": _stamp(since) if since else None,
    }


def _moment(one: Suggestion) -> datetime:
    return datetime.fromisoformat(one["since"] or "")


def _is_another_outage(one: Suggestion, mark: Mark) -> bool:
    """Say if an outage began after the one the mark was made for."""
    return (
        one["kind"] == UNREACHABLE
        and "since" in mark
        and _moment(one) > datetime.fromisoformat(mark["since"])
    )


SUGGESTIONS: HassKey[Suggestions] = HassKey(f"{DOMAIN}_suggestions")

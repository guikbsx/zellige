"""The screen a room would make, with the reason for every tile.

Nothing is stored: the editor shows it, and only a gesture of the administrator
makes it a screen (FR-016). The same room gives the same proposal each time.
"""

from collections.abc import Collection
from typing import Final, TypedDict

from homeassistant.core import HomeAssistant, split_entity_id

from . import catalog, sizing, usage
from .catalog import Entity
from .domains import Domain, Domains
from .layout import (
    ADAPTIVE_PLACES,
    DEFAULT_FORMAT,
    GRIDS,
    SIZES,
    Grid,
    Header,
    Page,
    Tile,
)
from .sizing import Choice
from .text import fold

# Pages of the places of the format, at most five of them (FR-018).
MAX_PAGES: Final = 5
MAX_NAME: Final = 100
SLEEP_AFTER: Final = 60
# The two answers of `zellige/proposal/get` that are errors.
NOT_FOUND: Final = "not_found"
EMPTY_AREA: Final = "empty_area"


class ProposalError(Exception):
    """The proposal cannot be made, for a reason the editor can word."""

    def __init__(self, code: str) -> None:
        """Keep the code the editor tests: `NOT_FOUND` or `EMPTY_AREA`."""
        super().__init__(code)
        self.code = code


class Reason(TypedDict):
    """Why a tile has its size; the editor writes the sentence."""

    # An entity, or "lights_off".
    ref: str
    # adjusted_often, state_glance, toggle_only, domain_shape, large_limit,
    # scene or lights_off.
    code: str
    count: int | None


class Summary(TypedDict):
    """The line above the pages: "12 appareils, 2 pages"."""

    devices: int
    pages: int
    by_domain: dict[str, int]


class ProposedScreen(TypedDict):
    """A screen before it exists: it has neither an identifier nor a version."""

    name: str
    area_id: str
    format: str
    mode: str
    sleep_after: int
    remind_lights: bool
    header: Header
    pages: list[Page]
    home: None


class Proposal(TypedDict):
    """What `zellige/proposal/get` answers."""

    screen: ProposedScreen
    # Level one entities that did not fit in five pages.
    unplaced: list[str]
    reasons: list[Reason]
    # complete, partial or none: how much of the last 30 days the sizes come from.
    history: str
    summary: Summary


# Where a tile goes: a page, and on a grid its column and row.
type _Place = tuple[int, tuple[int, int] | None]


class _Pages:
    """The pages being filled, a tile at the first free place that holds it.

    Without a grid (an adaptive screen), a page is a list that takes tiles at its
    end while it has places left.
    """

    def __init__(self, grid: Grid | None) -> None:
        self._grid = grid
        self._large = sizing.large_allowed(
            grid.columns * grid.rows if grid else ADAPTIVE_PLACES
        )
        self.pages: list[list[Tile]] = []
        self.reasons: list[Reason] = []
        # What did not fit in the pages there is room for.
        self.unplaced: list[str] = []
        self._taken: list[set[tuple[int, int]]] = []

    def large_on(self, number: int) -> int:
        return sum(tile["size"] == "large" for tile in self.pages[number])

    def first_fit(self, size: str, *, full_of_large: bool = False) -> _Place | None:
        """Return the first place that holds a size, reading row by row.

        With `full_of_large`, only the pages that already hold the most large
        tiles are looked at.
        """
        width, height = SIZES[size]
        for number, taken in enumerate(self._taken):
            full = self.large_on(number) >= self._large
            # A page with its large tiles takes no more, even where one would fit.
            if (full_of_large and not full) or (size == "large" and full):
                continue
            if self._grid is None:
                used = sum(_places(tile["size"]) for tile in self.pages[number])
                if used + width * height <= ADAPTIVE_PLACES:
                    return number, None
                continue
            for row in range(self._grid.rows - height + 1):
                for col in range(self._grid.columns - width + 1):
                    if not taken & _cells(col, row, size):
                        return number, (col, row)
        return None

    def open(self) -> _Place | None:
        """Open the next page, if there is one left to open, and say where to put."""
        if len(self.pages) == MAX_PAGES:
            return None
        self.pages.append([])
        self._taken.append(set())
        return len(self.pages) - 1, (0, 0) if self._grid else None

    def place_device(self, entity_id: str, row: Domain, choice: Choice) -> None:
        """Place a device at its size, or one lower if its page has enough large."""
        place = self.first_fit(choice.size)
        if place is None and choice.size == "large":
            # A page with its large tiles keeps the next one at a lower size when
            # that still fits there; else the next page takes it (FR-019).
            lowered = sizing.capped(row, choice, self._large, self._large)
            where = self.first_fit(lowered.size, full_of_large=True)
            if where is not None:
                choice, place = lowered, where
        self._put(entity_id, choice, place)

    def place(self, entity_id: str, choice: Choice) -> None:
        """Place an entity at the first place that holds it."""
        self._put(entity_id, choice, self.first_fit(choice.size))

    def place_lights_off(self, lights: int) -> None:
        """Place the button for the lights, if any room is left."""
        place = self.first_fit("small") or self.open()
        if place is not None:
            self.put(place, "small", "lights_off")
            self.reasons.append(
                {"ref": "lights_off", "code": "lights_off", "count": lights}
            )

    def _put(self, entity_id: str, choice: Choice, place: _Place | None) -> None:
        place = place or self.open()
        if place is None:
            self.unplaced.append(entity_id)
            return
        self.put(place, choice.size, "entity", entity_id)
        self.reasons.append(
            {"ref": entity_id, "code": choice.code, "count": choice.count}
        )

    def put(
        self,
        place: _Place,
        size: str,
        kind: str,
        entity_id: str | None = None,
    ) -> None:
        number, spot = place
        tile: Tile = {"size": size, "kind": kind}
        if spot:
            tile["col"], tile["row"] = spot
            self._taken[number] |= _cells(*spot, size)
        if entity_id:
            tile["entity_id"] = entity_id
        self.pages[number].append(tile)


def _places(size: str) -> int:
    width, height = SIZES[size]
    return width * height


def _cells(col: int, row: int, size: str) -> set[tuple[int, int]]:
    width, height = SIZES[size]
    return {(col + x, row + y) for x in range(width) for y in range(height)}


def _free_name(base: str, taken: Collection[str]) -> str:
    """Return the name of the room, with a number once a screen has it already."""
    name, number = base[:MAX_NAME], 1
    while fold(name) in taken:
        number += 1
        suffix = f" {number}"
        name = base[: MAX_NAME - len(suffix)] + suffix
    return name


def _header(sensors: list[catalog.Sensor]) -> Header:
    """Take, for each place, the first sensor of the room by name."""

    def first(slot: str) -> str | None:
        found = [sensor for sensor in sensors if sensor["slot"] == slot]
        best = min(
            found,
            key=lambda sensor: (fold(sensor["name"]), sensor["entity_id"]),
            default=None,
        )
        return best["entity_id"] if best else None

    return {
        "temperature": first("temperature"),
        "humidity": first("humidity"),
        "third": first("third"),
    }


def _lights(entities: list[Entity]) -> int:
    """Count the lights "Tout éteindre" would turn off: the ones the wall counts."""
    return sum(
        split_entity_id(entity["entity_id"])[0] == "light"
        and entity["why"] in (None, "secondary")
        for entity in entities
    )


async def async_propose(
    hass: HomeAssistant,
    domains: Domains,
    area_id: str,
    taken_names: Collection[str],
    form: str = DEFAULT_FORMAT,
) -> Proposal:
    """Make the proposal of a room, or raise `ProposalError`.

    `taken_names` are the names of the screens that exist, as `fold` writes them.
    """
    snapshot = catalog.async_snapshot(hass, domains)
    area = next((area for area in snapshot["areas"] if area["id"] == area_id), None)
    if area is None:
        raise ProposalError(NOT_FOUND)
    here = [entity for entity in snapshot["entities"] if entity["area_id"] == area_id]
    of_room = [entity for entity in here if entity["level"] == 1]
    devices = [e for e in of_room if _find(domains, e) == "device"]
    scenes = [e for e in of_room if _find(domains, e) == "area"]
    if not devices:
        raise ProposalError(EMPTY_AREA)

    report = await usage.async_read(hass, [device["entity_id"] for device in devices])
    pages = _Pages(GRIDS.get(form))
    ranked = sorted(
        devices,
        key=lambda device: sizing.rank(
            device["entity_id"], device["name"], report.usage.get(device["entity_id"])
        ),
    )
    for device in ranked:
        row = domains[split_entity_id(device["entity_id"])[0]]
        choice = sizing.choose(row, report.usage.get(device["entity_id"]))
        pages.place_device(device["entity_id"], row, choice)
    for scene in sorted(scenes, key=lambda e: (fold(e["name"]), e["entity_id"])):
        size = domains[split_entity_id(scene["entity_id"])[0]]["proposed"]
        pages.place(scene["entity_id"], Choice(size, "scene", None))
    if lights := _lights(here):
        pages.place_lights_off(lights)

    by_domain: dict[str, int] = {}
    for device in devices:
        domain = split_entity_id(device["entity_id"])[0]
        by_domain[domain] = by_domain.get(domain, 0) + 1
    sensors = [sensor for sensor in snapshot["sensors"] if sensor["area_id"] == area_id]
    return {
        "screen": {
            "name": _free_name(area["name"], taken_names),
            "area_id": area_id,
            "format": form,
            "mode": "auto",
            "sleep_after": SLEEP_AFTER,
            "remind_lights": True,
            "header": _header(sensors),
            "pages": [{"tiles": tiles} for tiles in pages.pages],
            "home": None,
        },
        "unplaced": pages.unplaced,
        "reasons": pages.reasons,
        "history": report.history,
        "summary": {
            "devices": len(devices),
            "pages": len(pages.pages),
            "by_domain": dict(sorted(by_domain.items())),
        },
    }


def _find(domains: Domains, entity: Entity) -> str:
    return domains[split_entity_id(entity["entity_id"])[0]]["find"]

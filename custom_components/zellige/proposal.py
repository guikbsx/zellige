"""The screen one or several rooms would make, with the reason for every tile.

Nothing is stored: the editor shows it, and only a gesture of the administrator
makes it a screen (FR-016). The same rooms give the same proposal each time.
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
from .text import fold, free_name

# Pages of the places of the format, at most five of them (FR-018).
MAX_PAGES: Final = 5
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

    # The entity.
    ref: str
    # adjusted_often, state_glance, toggle_only, domain_shape, large_limit or scene.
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
    area_ids: list[str]
    format: str
    mode: str
    sleep_after: int
    remind_lights: bool
    header: Header
    pages: list[Page]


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
        # The pages the room being placed may use: from `_first`, up to `_limit`.
        self._first = 0
        self._limit = MAX_PAGES

    def start_room(self, rooms_after: int) -> None:
        """Begin a room on a page of its own, leaving one for each room after it.

        Once every page is taken, the rooms that remain share the places left.
        """
        used = len(self.pages)
        self._first = used if used < MAX_PAGES else 0
        self._limit = max(MAX_PAGES - rooms_after, min(used + 1, MAX_PAGES))

    def large_on(self, number: int) -> int:
        return sum(tile["size"] == "large" for tile in self.pages[number])

    def first_fit(self, size: str, *, full_of_large: bool = False) -> _Place | None:
        """Return the first place that holds a size, reading row by row.

        With `full_of_large`, only the pages that already hold the most large
        tiles are looked at.
        """
        width, height = SIZES[size]
        for number in range(self._first, len(self._taken)):
            taken = self._taken[number]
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
        if len(self.pages) >= self._limit:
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

    def _put(self, entity_id: str, choice: Choice, place: _Place | None) -> None:
        place = place or self.open()
        if place is None:
            self.unplaced.append(entity_id)
            return
        self.put(place, choice.size, entity_id)
        self.reasons.append(
            {"ref": entity_id, "code": choice.code, "count": choice.count}
        )

    def put(self, place: _Place, size: str, entity_id: str) -> None:
        number, spot = place
        tile: Tile = {"size": size, "kind": "entity", "entity_id": entity_id}
        if spot:
            tile["col"], tile["row"] = spot
            self._taken[number] |= _cells(*spot, size)
        self.pages[number].append(tile)


def _places(size: str) -> int:
    width, height = SIZES[size]
    return width * height


def _cells(col: int, row: int, size: str) -> set[tuple[int, int]]:
    width, height = SIZES[size]
    return {(col + x, row + y) for x in range(width) for y in range(height)}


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


async def async_propose(  # noqa: PLR0913 -- each is a choice made for the screen
    hass: HomeAssistant,
    domains: Domains,
    area_ids: list[str],
    taken_names: Collection[str],
    form: str = DEFAULT_FORMAT,
    *,
    name: str | None = None,
) -> Proposal:
    """Make the proposal of one or several rooms, or raise `ProposalError`.

    Each room starts a page of its own, in the order given (specs/006, FR-011).
    `taken_names` are the names of the screens that exist, as `fold` writes them;
    without a `name`, the screen is called after its rooms.
    """
    snapshot = catalog.async_snapshot(hass, domains)
    wanted = list(dict.fromkeys(area_ids))
    areas = {area["id"]: area["name"] for area in snapshot["areas"]}
    if any(area_id not in areas for area_id in wanted):
        raise ProposalError(NOT_FOUND)
    rooms: list[tuple[list[Entity], list[Entity]]] = []
    for area_id in wanted:
        here = [
            entity
            for entity in snapshot["entities"]
            if entity["area_id"] == area_id and entity["level"] == 1
        ]
        devices = [e for e in here if _find(domains, e) == "device"]
        scenes = [e for e in here if _find(domains, e) == "area"]
        if devices or scenes:
            rooms.append((devices, scenes))
    devices = [device for of_room, _scenes in rooms for device in of_room]
    if not devices:
        raise ProposalError(EMPTY_AREA)

    report = await usage.async_read(hass, [device["entity_id"] for device in devices])
    pages = _Pages(GRIDS.get(form))
    for index, (of_room, scenes) in enumerate(rooms):
        pages.start_room(len(rooms) - index - 1)
        ranked = sorted(
            of_room,
            key=lambda device: sizing.rank(
                device["entity_id"],
                device["name"],
                report.usage.get(device["entity_id"]),
            ),
        )
        for device in ranked:
            row = domains[split_entity_id(device["entity_id"])[0]]
            choice = sizing.choose(row, report.usage.get(device["entity_id"]))
            pages.place_device(device["entity_id"], row, choice)
        for scene in sorted(scenes, key=lambda e: (fold(e["name"]), e["entity_id"])):
            size = domains[split_entity_id(scene["entity_id"])[0]]["proposed"]
            pages.place(scene["entity_id"], Choice(size, "scene", None))

    by_domain: dict[str, int] = {}
    for device in devices:
        domain = split_entity_id(device["entity_id"])[0]
        by_domain[domain] = by_domain.get(domain, 0) + 1
    # The header of a screen of one room shows its sensors; else it is chosen.
    sensors = [
        sensor
        for sensor in snapshot["sensors"]
        if len(wanted) == 1 and sensor["area_id"] == wanted[0]
    ]
    called = name or ", ".join(areas[area_id] for area_id in wanted)
    return {
        "screen": {
            "name": free_name(called, taken_names),
            "area_ids": wanted,
            "format": form,
            "mode": "auto",
            "sleep_after": SLEEP_AFTER,
            "remind_lights": True,
            "header": _header(sensors),
            "pages": [{"tiles": tiles} for tiles in pages.pages],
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

"""The layout document: its schema, its cross-checks and its defaults.

The shape is in specs/002-wall-display/data-model.md, what version 1.2 adds in
specs/003-editor/data-model.md and what 1.3 adds, the format and the colour of a
screen, in specs/004-screen-formats.
It is checked the same way when an editor saves it and when it is read back from
`.storage` (A-20).
"""

from typing import Any, Final, NamedTuple, NotRequired, TypedDict, cast

from homeassistant.core import split_entity_id
from homeassistant.helpers import config_validation as cv
import probatio

from .domains import Domains

DEFAULT_COLOR: Final = "#FFE14D"
ICON_STYLES: Final = ("zellige", "home_assistant")
MODES: Final = ("light", "dark", "auto")


class Grid(NamedTuple):
    """The places of a page."""

    columns: int
    rows: int


# The grid of each format that has a fixed one. These names are definitive, and the
# interface has the same table (frontend/shared/src/formats.ts).
GRIDS: Final = {
    "square": Grid(4, 3),
    "portrait": Grid(4, 6),
    "landscape": Grid(6, 3),
}
# An adaptive screen has no grid: its tiles have an order, and the window decides
# the columns and rows.
ADAPTIVE: Final = "adaptive"
# The places an adaptive page holds at most: as many as a whole square screen.
ADAPTIVE_PLACES: Final = 60
# What a screen may be.
FORMATS: Final = (*GRIDS, ADAPTIVE)
# The format of a screen that says none: every screen made before the formats.
DEFAULT_FORMAT: Final = "square"
# Seconds before a screen sleeps. A day at most: a browser runs a longer timer at once.
MIN_SLEEP_AFTER: Final = 10
MAX_SLEEP_AFTER: Final = 86_400
# Width and height of each size, in cells.
SIZES: Final = {"small": (1, 1), "medium": (2, 1), "large": (2, 2)}
# The shared "Home" page is written on its own, like each screen, which is named by
# its id: this name is no id, which is never empty.
HOME_OBJECT: Final = ""


class Tile(TypedDict):
    """One tile: a size, what it shows, and on a grid a place."""

    # Not on an adaptive page, where the order of the list is the place.
    col: NotRequired[int]
    row: NotRequired[int]
    size: str
    kind: str
    entity_id: NotRequired[str]
    screen_id: NotRequired[str]
    name: NotRequired[str]
    icon: NotRequired[str]


class Page(TypedDict):
    """The tiles of a page: placed on a grid, or in order on an adaptive one."""

    tiles: list[Tile]


class Header(TypedDict):
    """The measures shown next to the clock."""

    temperature: str | None
    humidity: str | None
    third: str | None


class OwnHome(TypedDict):
    """The "Home" page of one screen, which takes the place of the shared one."""

    weather: str | None
    tiles: list[Tile]


class Screen(TypedDict):
    """What one panel shows."""

    id: str
    rev: int
    name: str
    area_id: str | None
    format: str
    # Its own colour; `None` follows the one of the settings.
    color: str | None
    mode: str
    sleep_after: int | None
    remind_lights: bool
    header: Header
    pages: list[Page]
    home: OwnHome | None


class Home(TypedDict):
    """The "Home" page, shared by the screens that have none of their own."""

    rev: int
    weather: str | None
    # The page of the square format.
    tiles: list[Tile]
    # The pages of the other formats, by name; one that is not there is the square one.
    formats: NotRequired[dict[str, Page]]


class Settings(TypedDict):
    """What holds for the whole installation."""

    rev: int
    color: str
    icons: str


class Layout(TypedDict):
    """The whole document."""

    screens: list[Screen]
    home: Home
    settings: Settings


class Unreadable(TypedDict):
    """How many tiles were left out when reading, by screen and for the shared page."""

    screens: dict[str, int]
    home: int


def _integer(minimum: int, maximum: int | None = None) -> probatio.All:
    def whole(value: object) -> int:
        # `True` is an `int` to Python, not to a layout.
        if type(value) is not int:
            msg = "expected a whole number"
            raise probatio.Invalid(msg)
        return value

    return probatio.All(whole, probatio.Range(min=minimum, max=maximum))


# The version of an object, held by the server: it rises with each write.
REVISION: Final = _integer(1)

_TEXT = probatio.All(str, probatio.Length(min=1, max=100))
_SCREEN_ID = probatio.All(str, probatio.Match(r"^[a-z0-9_]{1,64}\Z"))
_FORMAT = probatio.In(FORMATS)
_COLOR = probatio.All(str, probatio.Match(r"^#[0-9A-Fa-f]{6}\Z"))
_SENSOR = probatio.Any(None, cv.entity_domain("sensor"))
_WEATHER = probatio.Any(None, cv.entity_domain("weather"))

_HEADER = probatio.Schema(
    {
        probatio.Optional("temperature", default=None): _SENSOR,
        probatio.Optional("humidity", default=None): _SENSOR,
        probatio.Optional("third", default=None): _SENSOR,
    }
)

# Tiles are checked one by one: a broken one must not take its page with it.
_PAGE = probatio.Schema({probatio.Required("tiles"): list})

_OWN_HOME = probatio.Schema(
    {
        probatio.Optional("weather", default=None): _WEATHER,
        probatio.Optional("tiles", default=list): list,
    }
)

_SCREEN = probatio.Schema(
    {
        probatio.Required("id"): _SCREEN_ID,
        probatio.Optional("rev", default=1): REVISION,
        probatio.Required("name"): _TEXT,
        probatio.Optional("area_id", default=None): probatio.Any(None, _TEXT),
        probatio.Optional("format", default=DEFAULT_FORMAT): _FORMAT,
        probatio.Optional("color", default=None): probatio.Any(None, _COLOR),
        probatio.Optional("mode", default="auto"): probatio.In(MODES),
        probatio.Optional("sleep_after", default=60): probatio.Any(
            None, _integer(MIN_SLEEP_AFTER, MAX_SLEEP_AFTER)
        ),
        probatio.Optional("remind_lights", default=True): bool,
        probatio.Optional("header", default=dict): _HEADER,
        probatio.Required("pages"): probatio.All(
            [_PAGE], probatio.Length(min=1, max=5)
        ),
        probatio.Optional("home", default=None): probatio.Any(None, _OWN_HOME),
    }
)

_HOME_FORMATS = {
    probatio.Optional(name): {probatio.Optional("tiles", default=list): list}
    for name in FORMATS
    if name != DEFAULT_FORMAT
}

_DOCUMENT = probatio.Schema(
    {
        probatio.Optional("screens", default=list): [_SCREEN],
        probatio.Optional("home", default=dict): {
            probatio.Optional("rev", default=1): REVISION,
            probatio.Optional("weather", default=None): _WEATHER,
            probatio.Optional("tiles", default=list): list,
            probatio.Optional("formats"): _HOME_FORMATS,
        },
        probatio.Optional("settings", default=dict): {
            probatio.Optional("rev", default=1): REVISION,
            probatio.Optional("color", default=DEFAULT_COLOR): _COLOR,
            probatio.Optional("icons", default="zellige"): probatio.In(ICON_STYLES),
        },
    }
)

# The widest and the tallest grid: each page then checks its own, and whether its
# format places its tiles at all.
_PLACE = {
    probatio.Optional("col"): _integer(
        0, max(grid.columns for grid in GRIDS.values()) - 1
    ),
    probatio.Optional("row"): _integer(
        0, max(grid.rows for grid in GRIDS.values()) - 1
    ),
    probatio.Required("size"): probatio.In(tuple(SIZES)),
    probatio.Optional("name"): _TEXT,
    probatio.Optional("icon"): _TEXT,
}
_TILES = {
    "entity": probatio.Schema(
        {
            **_PLACE,
            probatio.Required("kind"): "entity",
            probatio.Required("entity_id"): cv.entity_id,
        }
    ),
    "screen": probatio.Schema(
        {
            **_PLACE,
            probatio.Required("kind"): "screen",
            probatio.Required("screen_id"): _SCREEN_ID,
        }
    ),
    "lights_off": probatio.Schema({**_PLACE, probatio.Required("kind"): "lights_off"}),
}


def empty() -> Layout:
    """Return the document of an installation without screens."""
    return _DOCUMENT({})


def validate(data: object, domains: Domains) -> Layout:
    """Return the document with its defaults, or raise `probatio.Invalid`."""
    document, problems = _check(data, domains)
    if problems:
        raise problems[0]
    return document


def load(data: object, domains: Domains) -> tuple[Layout, list[probatio.Invalid]]:
    """Read a saved document, leaving out the tiles that cannot be shown.

    Their places stay empty. A document whose shape is wrong raises. A delay saved
    before the cap existed is brought down to it: refusing it would stop the setup.
    """
    return _check(_capped(data), domains)


def unreadable(document: Layout, problems: list[probatio.Invalid]) -> dict[str, int]:
    """Count the tiles left out, by the object that holds them.

    An object is a screen, named by its id, or the shared "Home" page, `HOME_OBJECT`.
    The own "Home" page of a screen is part of the screen.
    """
    counts: dict[str, int] = {}
    for problem in problems:
        path = problem.path
        key = HOME_OBJECT if path[0] == "home" else document["screens"][path[1]]["id"]
        counts[key] = counts.get(key, 0) + 1
    return counts


def _capped(data: object) -> object:
    """Return the document with every delay above the cap brought down to it."""
    screens = data.get("screens") if isinstance(data, dict) else None
    if not isinstance(screens, list):
        return data
    return {
        **cast("dict[str, Any]", data),
        "screens": [
            {**screen, "sleep_after": MAX_SLEEP_AFTER}
            if isinstance(screen, dict)
            and type(screen.get("sleep_after")) is int
            and screen["sleep_after"] > MAX_SLEEP_AFTER
            else screen
            for screen in screens
        ],
    }


def _check(data: object, domains: Domains) -> tuple[Layout, list[probatio.Invalid]]:
    document: Layout = _DOCUMENT(data)
    screen_ids: set[str] = set()
    for index, screen in enumerate(document["screens"]):
        if screen["id"] in screen_ids:
            msg = "another screen already has this id"
            raise probatio.Invalid(msg, path=["screens", index, "id"])
        screen_ids.add(screen["id"])

    problems: list[probatio.Invalid] = []
    for path, grid, page in _pages(document):
        kept: list[Tile] = []
        room = _Room(grid)
        for index, item in enumerate(page["tiles"]):
            try:
                tile = _tile(item)
                cells = room.cells(tile)
                _check_content(tile, screen_ids, domains)
                room.take(tile, cells)
            except probatio.Invalid as err:
                err.prepend([*path, "tiles", index])
                problems.append(err)
                continue
            kept.append(tile)
        page["tiles"] = kept
    return document, problems


def _pages(
    document: Layout,
) -> list[tuple[list[Any], Grid | None, Page | OwnHome | Home]]:
    """Return every page of the document, with its path and its grid, if it has one."""
    pages: list[tuple[list[Any], Grid | None, Page | OwnHome | Home]] = [
        (["screens", index, "pages", number], GRIDS.get(screen["format"]), page)
        for index, screen in enumerate(document["screens"])
        for number, page in enumerate(screen["pages"])
    ]
    # A screen's own "Home" page is in its format.
    pages += [
        (["screens", index, "home"], GRIDS.get(screen["format"]), screen["home"])
        for index, screen in enumerate(document["screens"])
        if screen["home"] is not None
    ]
    home = document["home"]
    pages.append((["home"], GRIDS[DEFAULT_FORMAT], home))
    pages += [
        (["home", "formats", name], GRIDS.get(name), page)
        for name, page in home.get("formats", {}).items()
    ]
    return pages


def _tile(item: object) -> Tile:
    kind = item.get("kind") if isinstance(item, dict) else None
    if not isinstance(kind, str) or kind not in _TILES:
        msg = "unknown kind of tile"
        raise probatio.Invalid(msg, path=["kind"])
    return _TILES[kind](item)


class _Room:
    """What is taken on one page, as its tiles are read."""

    def __init__(self, grid: Grid | None) -> None:
        self._grid = grid
        self._taken: set[tuple[int, int]] = set()
        # On an adaptive page, how many places its tiles cover.
        self._places = 0

    def cells(self, tile: Tile) -> set[tuple[int, int]]:
        """Return the places a tile would take: none on an adaptive page."""
        width, height = SIZES[tile["size"]]
        if self._grid is None:
            for key in ("col", "row"):
                if key in tile:
                    msg = "a tile of an adaptive page has no place"
                    raise probatio.Invalid(msg, path=[key])
            return set()
        for key in ("col", "row"):
            if key not in tile:
                msg = "required key not provided"
                raise probatio.Invalid(msg, path=[key])
        col, row = tile["col"], tile["row"]
        for key, end, last in (
            ("col", col + width, self._grid.columns),
            ("row", row + height, self._grid.rows),
        ):
            if end > last:
                msg = "does not fit in the grid"
                raise probatio.Invalid(msg, path=[key])
        return {(col + x, row + y) for x in range(width) for y in range(height)}

    def take(self, tile: Tile, cells: set[tuple[int, int]]) -> None:
        """Keep a tile on the page, or say why there is no room for it."""
        if self._grid is None:
            width, height = SIZES[tile["size"]]
            if self._places + width * height > ADAPTIVE_PLACES:
                msg = "the page is full"
                raise probatio.Invalid(msg)
            self._places += width * height
        elif cells & self._taken:
            msg = "overlaps another tile"
            raise probatio.Invalid(msg)
        self._taken |= cells


def _check_content(tile: Tile, screen_ids: set[str], domains: Domains) -> None:
    """Check that what the tile shows exists, and comes in this size."""
    if tile["kind"] == "entity":
        domain = split_entity_id(tile["entity_id"])[0]
        if domain not in domains:
            msg = f"there is no tile for the domain {domain}"
            raise probatio.Invalid(msg, path=["entity_id"])
        sizes = domains[domain]["sizes"]
    elif tile["kind"] == "screen":
        if tile["screen_id"] not in screen_ids:
            msg = "no screen has this id"
            raise probatio.Invalid(msg, path=["screen_id"])
        sizes = ["small", "medium"]
    else:
        sizes = ["small"]
    if tile["size"] not in sizes:
        msg = "this tile does not come in this size"
        raise probatio.Invalid(msg, path=["size"])

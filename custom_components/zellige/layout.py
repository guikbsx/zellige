"""The layout document: its schema, its cross-checks and its defaults.

The shape is in specs/002-wall-display/data-model.md, what version 1.2 adds in
specs/003-editor/data-model.md, what 1.3 adds, the format and the colour of a
screen, in specs/004-screen-formats, and what 1.4 adds, the rooms and the row of
actions of a screen, the generated "Home" screen and the tall shape, in
specs/006-home-screens, and what 1.5 adds, the bar of a screen, in
specs/008-screens-for-every-device.
It is checked the same way when an editor saves it and when it is read back from
`.storage` (A-20).
"""

from typing import Any, Final, NamedTuple, NotRequired, TypedDict, cast

from homeassistant.core import split_entity_id
from homeassistant.helpers import config_validation as cv
import probatio

from .actions import ACTION_DOMAINS, MAX_ACTIONS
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
SIZES: Final = {"small": (1, 1), "medium": (2, 1), "tall": (1, 2), "large": (2, 2)}
# The id of the generated "Home" screen, which a panel may show. `edit.make_id`
# strips the underscores around an id, so that no screen is ever given it.
HOME_SCREEN_ID: Final = "_home"
# The rooms a screen may have, and those the "Home" screen may hide.
MAX_ROOMS: Final = 20
MAX_HIDDEN_ROOMS: Final = 200
# The shared "Home" page is written on its own, like each screen, which is named by
# its id: this name is no id, which is never empty.
HOME_OBJECT: Final = ""
# What a tile of energy shows, and the sizes it comes in (the same in `layout.ts`).
ENERGY_SIZES: Final = {
    "house": ("small", "medium", "large"),
    "solar": ("small", "medium"),
    "battery": ("small", "medium", "tall"),
    "grid": ("small", "medium"),
    "today": ("small", "medium"),
    "gas": ("small", "medium"),
    "water": ("small", "medium"),
}
# The views of the energy now, chosen for the installation.
ENERGY_VIEWS: Final = ("a", "b", "c")
# The families of the bar above the tiles, in their order of their own accord.
BAR_FAMILIES: Final = ("people", "lights", "scenes")
# The events that may be turned off; an emergency is not among them.
BAR_EVENTS: Final = ("doorbell", "timer", "opening")


class Tile(TypedDict):
    """One tile: a size, what it shows, and on a grid a place."""

    # Not on an adaptive page, where the order of the list is the place.
    col: NotRequired[int]
    row: NotRequired[int]
    size: str
    kind: str
    entity_id: NotRequired[str]
    screen_id: NotRequired[str]
    what: NotRequired[str]
    name: NotRequired[str]
    icon: NotRequired[str]


class Action(TypedDict):
    """One capsule of the row of a screen (`actions.py`)."""

    kind: str
    # For `entity` only: the scene, script, automation or button to run.
    entity_id: NotRequired[str]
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


class Bar(TypedDict):
    """The bar of a screen: the order of its families and what comes in front."""

    order: list[str]
    events_off: list[str]
    # The valve offered on a leak or gas alert, to close only.
    shutoff: str | None


class Screen(TypedDict):
    """What one panel shows."""

    id: str
    rev: int
    name: str
    # None, one or several; a screen without a room is for the whole house.
    area_ids: list[str]
    format: str
    # Its own colour; `None` follows the one of the settings.
    color: str | None
    mode: str
    sleep_after: int | None
    remind_lights: bool
    header: Header
    # The row above the tiles: `None` for the one of its own accord.
    actions: list[Action] | None
    bar: Bar
    pages: list[Page]


class Home(TypedDict):
    """What the person chose for the generated "Home" screen."""

    rev: int
    weather: str | None
    # Always empty: 0.3.0, which kept a page here, reads an empty one.
    tiles: list[Tile]
    actions: list[Action] | None
    hidden_areas: list[str]


class Settings(TypedDict):
    """What holds for the whole installation."""

    rev: int
    color: str
    icons: str
    energy_view: str


class Layout(TypedDict):
    """The whole document."""

    screens: list[Screen]
    home: Home
    settings: Settings


class Unreadable(TypedDict):
    """How many tiles and actions were left out when reading, by screen and "Home"."""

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

_ROOMS = probatio.All([_TEXT], probatio.Unique())


def _every_family(order: list[str]) -> list[str]:
    """Put the families that were not said at the end."""
    return [*order, *(family for family in BAR_FAMILIES if family not in order)]


_BAR = probatio.Schema(
    {
        probatio.Optional("order", default=list): probatio.All(
            [probatio.In(BAR_FAMILIES)], probatio.Unique(), _every_family
        ),
        probatio.Optional("events_off", default=list): probatio.All(
            [probatio.In(BAR_EVENTS)], probatio.Unique()
        ),
        probatio.Optional("shutoff", default=None): probatio.Any(
            None, cv.entity_domain("valve")
        ),
    }
)
# Actions are checked one by one, as tiles are.
_ROW = probatio.Any(None, probatio.All(list, probatio.Length(max=MAX_ACTIONS)))

_SCREEN = probatio.Schema(
    {
        probatio.Required("id"): _SCREEN_ID,
        probatio.Optional("rev", default=1): REVISION,
        probatio.Required("name"): _TEXT,
        probatio.Optional("area_ids", default=list): probatio.All(
            _ROOMS, probatio.Length(max=MAX_ROOMS)
        ),
        probatio.Optional("format", default=DEFAULT_FORMAT): _FORMAT,
        probatio.Optional("color", default=None): probatio.Any(None, _COLOR),
        probatio.Optional("mode", default="auto"): probatio.In(MODES),
        probatio.Optional("sleep_after", default=60): probatio.Any(
            None, _integer(MIN_SLEEP_AFTER, MAX_SLEEP_AFTER)
        ),
        probatio.Optional("remind_lights", default=True): bool,
        probatio.Optional("header", default=dict): _HEADER,
        probatio.Optional("actions", default=None): _ROW,
        probatio.Optional("bar", default=dict): _BAR,
        probatio.Required("pages"): probatio.All(
            [_PAGE], probatio.Length(min=1, max=5)
        ),
    }
)

_DOCUMENT = probatio.Schema(
    {
        probatio.Optional("screens", default=list): [_SCREEN],
        probatio.Optional("home", default=dict): {
            probatio.Optional("rev", default=1): REVISION,
            probatio.Optional("weather", default=None): _WEATHER,
            probatio.Optional("tiles", default=list): probatio.All(
                list, probatio.Length(max=0)
            ),
            probatio.Optional("actions", default=None): _ROW,
            probatio.Optional("hidden_areas", default=list): probatio.All(
                _ROOMS, probatio.Length(max=MAX_HIDDEN_ROOMS)
            ),
        },
        probatio.Optional("settings", default=dict): {
            probatio.Optional("rev", default=1): REVISION,
            probatio.Optional("color", default=DEFAULT_COLOR): _COLOR,
            probatio.Optional("icons", default="zellige"): probatio.In(ICON_STYLES),
            probatio.Optional("energy_view", default="a"): probatio.In(ENERGY_VIEWS),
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
    # What the Energy dashboard holds is not checked: it may change at any time.
    "energy": probatio.Schema(
        {
            **_PLACE,
            probatio.Required("kind"): "energy",
            probatio.Required("what"): probatio.In(tuple(ENERGY_SIZES)),
        }
    ),
}
_LOOK = {
    probatio.Optional("name"): _TEXT,
    probatio.Optional("icon"): _TEXT,
}
_ACTIONS = {
    **{
        kind: probatio.Schema({**_LOOK, probatio.Required("kind"): kind})
        for kind in ("lights", "covers_open", "covers_close", "media_pause")
    },
    "entity": probatio.Schema(
        {
            **_LOOK,
            probatio.Required("kind"): "entity",
            probatio.Required("entity_id"): cv.entity_domain(list(ACTION_DOMAINS)),
        }
    ),
}


def default_bar() -> Bar:
    """Return the bar of a screen nobody set."""
    return cast("Bar", _BAR({}))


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
    """Count the tiles and actions left out, by the object that holds them.

    An object is a screen, named by its id, or the "Home" screen, `HOME_OBJECT`.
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
    document: Layout = _DOCUMENT(_modern(data))
    screen_ids: set[str] = set()
    for index, screen in enumerate(document["screens"]):
        if screen["id"] in screen_ids or screen["id"] == HOME_SCREEN_ID:
            msg = "another screen already has this id"
            raise probatio.Invalid(msg, path=["screens", index, "id"])
        screen_ids.add(screen["id"])

    problems: list[probatio.Invalid] = []
    for index, screen in enumerate(document["screens"]):
        grid = GRIDS.get(screen["format"])
        for number, page in enumerate(screen["pages"]):
            path = ["screens", index, "pages", number, "tiles"]
            kept: list[Tile] = []
            room = _Room(grid)
            for place, item in enumerate(page["tiles"]):
                try:
                    tile = _tile(item)
                    cells = room.cells(tile)
                    _check_content(tile, screen_ids, domains)
                    room.take(tile, cells)
                except probatio.Invalid as err:
                    err.prepend([*path, place])
                    problems.append(err)
                    continue
                kept.append(tile)
            page["tiles"] = kept
        _check_row(screen, ["screens", index], problems)
    _check_row(document["home"], ["home"], problems)
    return document, problems


def _check_row(
    holder: Screen | Home, path: list[Any], problems: list[probatio.Invalid]
) -> None:
    """Keep the actions of a row that can be read, and report the others."""
    if holder["actions"] is None:
        return
    kept: list[Action] = []
    for place, item in enumerate(holder["actions"]):
        try:
            kept.append(_action(item))
        except probatio.Invalid as err:
            err.prepend([*path, "actions", place])
            problems.append(err)
    holder["actions"] = kept


def _action(item: object) -> Action:
    kind = item.get("kind") if isinstance(item, dict) else None
    if not isinstance(kind, str) or kind not in _ACTIONS:
        msg = "unknown kind of action"
        raise probatio.Invalid(msg, path=["kind"])
    return _ACTIONS[kind](item)


def _modern(data: object) -> object:
    """Return the document with what 0.3.0 still says as 1.4 says it.

    A file not written since, or a 0.3.0 editor left open after the update: what
    they send is taken for what it meant.
    """
    if not isinstance(data, dict):
        return data
    result = dict(data)
    if isinstance(screens := data.get("screens"), list):
        result["screens"] = [_modern_screen(screen) for screen in screens]
    home = data.get("home")
    # The pages of the formats, once emptied, say nothing any more.
    if (
        isinstance(home, dict)
        and isinstance(formats := home.get("formats"), dict)
        and all(
            isinstance(page, dict) and not page.get("tiles")
            for page in formats.values()
        )
    ):
        result["home"] = {key: value for key, value in home.items() if key != "formats"}
    return result


def _modern_screen(screen: object) -> object:
    if not isinstance(screen, dict):
        return screen
    result = dict(screen)
    # Only 0.3.0 says `area_id`: it wins over a list of rooms it sends back.
    if "area_id" in result:
        area = result.pop("area_id")
        result["area_ids"] = [] if area is None else [area]
    # The "Home" page a screen had of its own, when it had none.
    if "home" in result and result["home"] is None:
        del result["home"]
    return _lights_to_row(result)


def _lights_to_row(screen: dict[str, Any]) -> dict[str, Any]:
    """Turn the « Tout éteindre » tiles of 0.3.0 into the action of the row (FR-002).

    Their places stay empty. A row nobody set holds that action of its own accord,
    and is only written out to keep the name or the icon the person gave.
    """
    pages = screen.get("pages")
    if not isinstance(pages, list):
        return screen
    buttons: list[dict[str, Any]] = []
    kept: list[Any] = []
    for page in pages:
        if not (isinstance(page, dict) and isinstance(page.get("tiles"), list)):
            kept.append(page)
            continue
        others = []
        for tile in page["tiles"]:
            if isinstance(tile, dict) and tile.get("kind") == "lights_off":
                buttons.append(tile)
            else:
                others.append(tile)
        kept.append({**page, "tiles": others})
    if not buttons:
        return screen
    result = {**screen, "pages": kept}
    look: dict[str, Any] = next(
        (
            {key: tile[key] for key in ("name", "icon") if key in tile}
            for tile in buttons
            if "name" in tile or "icon" in tile
        ),
        {},
    )
    row = result.get("actions")
    if row is None:
        if look:
            result["actions"] = [{"kind": "lights", **look}]
    elif isinstance(row, list) and not any(
        isinstance(action, dict) and action.get("kind") == "lights" for action in row
    ):
        result["actions"] = [{"kind": "lights", **look}, *row]
    return result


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
    elif tile["kind"] == "energy":
        sizes = list(ENERGY_SIZES[tile["what"]])
    else:
        if tile["screen_id"] not in screen_ids:
            msg = "no screen has this id"
            raise probatio.Invalid(msg, path=["screen_id"])
        sizes = ["small", "medium"]
    if tile["size"] not in sizes:
        msg = "this tile does not come in this size"
        raise probatio.Invalid(msg, path=["size"])

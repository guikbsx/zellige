"""A document of 0.3.0 as 0.4.0 keeps it (specs/006, data-model.md, "Migration").

The "Home" pages of 0.3.0 go: those the person had touched become screens of their
own, so that nothing is lost (FR-027). The rest of what changed, `area_id` and the
« Tout éteindre » tiles, `layout` converts as it reads. The store runs this once on
its file, and `zellige/layout/save` on what a tool sends.
"""

from collections.abc import Mapping
from copy import deepcopy
from dataclasses import dataclass
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.translation import async_get_translations

from .const import DOMAIN
from .edit import make_id
from .layout import DEFAULT_FORMAT, FORMATS
from .text import fold, free_name


@dataclass(frozen=True)
class Names:
    """What the screens made from "Home" pages are called."""

    home: str
    # The word for each format but the square one.
    forms: Mapping[str, str]


async def async_names(hass: HomeAssistant) -> Names:
    """Read the names in the language of the house, from the translations."""
    texts = await async_get_translations(
        hass, hass.config.language, "config_panel", [DOMAIN]
    )

    def text(key: str, english: str) -> str:
        return texts.get(f"component.{DOMAIN}.config_panel.server_{key}", english)

    return Names(
        text("home_screen", "My home"),
        {
            form: text(f"home_{form}", form)
            for form in FORMATS
            if form != DEFAULT_FORMAT
        },
    )


def upgrade(data: object, names: Names) -> object:
    """Return the document without "Home" pages, and with screens for those touched.

    What is no document is returned as it is, for the checks that follow to report.
    Running it twice changes nothing.
    """
    if not isinstance(data, dict) or not isinstance(data.get("screens", []), list):
        return data
    result = deepcopy(data)
    screens: list[Any] = result.setdefault("screens", [])
    known = [screen for screen in screens if isinstance(screen, dict)]
    taken_ids = {str(screen.get("id")) for screen in known}
    taken_names = {fold(str(screen.get("name"))) for screen in known}

    def add(base: str, form: str, tiles: list[Any], source: dict[str, Any]) -> None:
        name = free_name(base, taken_names)
        screen_id = make_id(name, taken_ids)
        taken_ids.add(screen_id)
        taken_names.add(fold(name))
        screens.append(_screen(screen_id, name, form, tiles, source))

    for screen in known:
        page = screen.get("home")
        if page is not None and not isinstance(page, dict):
            continue
        screen.pop("home", None)
        if page and _touched(page.get("tiles")):
            form = screen.get("format", DEFAULT_FORMAT)
            add(f"{names.home} ({screen.get('name')})", form, page["tiles"], screen)

    home = result.get("home")
    if isinstance(home, dict):
        _upgrade_home(home, names, add)
    return result


def _upgrade_home(home: dict[str, Any], names: Names, add: Any) -> None:  # noqa: ANN401
    """Make a screen of each shared page that was touched, and empty them."""
    formats = home.get("formats")
    pages = [(DEFAULT_FORMAT, {"tiles": home.get("tiles")})]
    if isinstance(formats, dict):
        pages += [
            (form, page)
            for form, page in formats.items()
            if form in FORMATS and isinstance(page, dict)
        ]
    for form, page in pages:
        if _touched(page.get("tiles")):
            word = names.forms.get(form)
            base = f"{names.home} ({word})" if word else names.home
            add(base, form, page["tiles"], {})
    # A button the person renamed also names the one of the generated screen.
    look = next(
        (
            {key: tile[key] for key in ("name", "icon") if key in tile}
            for tile in _tiles(home.get("tiles"))
            if tile.get("kind") == "lights_off" and ("name" in tile or "icon" in tile)
        ),
        None,
    )
    if look and home.get("actions") is None:
        home["actions"] = [{"kind": "lights", **look}]
    if isinstance(home.get("tiles"), list):
        home["tiles"] = []
    if isinstance(formats, dict) and all(form in FORMATS for form in formats):
        del home["formats"]


def _tiles(tiles: object) -> list[dict[str, Any]]:
    if not isinstance(tiles, list):
        return []
    return [tile for tile in tiles if isinstance(tile, dict)]


def _touched(tiles: object) -> bool:
    """Say if a "Home" page holds something of the person's, the button aside."""
    return any(tile.get("kind") != "lights_off" for tile in _tiles(tiles))


def _screen(
    screen_id: str, name: str, form: str, tiles: list[Any], source: dict[str, Any]
) -> dict[str, Any]:
    """Return a screen as 0.3.0 wrote one, so that it can still be read there."""
    screen: dict[str, Any] = {
        "id": screen_id,
        "rev": 1,
        "name": name,
        "area_id": None,
        "mode": source.get("mode", "auto"),
        "sleep_after": source.get("sleep_after", 60),
        "remind_lights": source.get("remind_lights", True),
        "header": {"temperature": None, "humidity": None, "third": None},
        "pages": [{"tiles": tiles}],
    }
    if form != DEFAULT_FORMAT:
        screen["format"] = form
    if source.get("color") is not None:
        screen["color"] = source["color"]
    return screen

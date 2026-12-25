"""Build screens as the file `zellige.layout` keeps them."""

from typing import Any

LAYOUT_KEY = "zellige.layout"


def tile(
    entity_id: str, col: int = 0, row: int = 0, size: str = "small"
) -> dict[str, Any]:
    """Return the tile of an entity."""
    return {
        "col": col,
        "row": row,
        "size": size,
        "kind": "entity",
        "entity_id": entity_id,
    }


def screen(
    screen_id: str, area_id: str | None, *pages: list[Any], rev: int = 1
) -> dict[str, Any]:
    """Return a screen with one page for each list of tiles, or an empty page."""
    return {
        "id": screen_id,
        "rev": rev,
        "name": screen_id.capitalize(),
        "area_id": area_id,
        "mode": "auto",
        "sleep_after": None,
        "remind_lights": True,
        "header": {"temperature": None, "humidity": None, "third": None},
        "pages": [{"tiles": tiles} for tiles in pages] or [{"tiles": []}],
    }


def document(*screens: dict[str, Any]) -> dict[str, Any]:
    """Return the file, at the version the editor writes."""
    return {
        "version": 1,
        "minor_version": 4,
        "key": LAYOUT_KEY,
        "data": {
            "screens": list(screens),
            "home": {"rev": 1, "weather": None, "tiles": []},
            "settings": {
                "rev": 1,
                "color": "#FFE14D",
                "icons": "zellige",
                "energy_view": "a",
            },
        },
    }

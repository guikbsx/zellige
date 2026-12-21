"""Test the map from the wall's line icons to the icons of Home Assistant."""

import json
from pathlib import Path

from custom_components.zellige import mdi

ICONS = Path(__file__).parent.parent / "frontend" / "shared" / "icons"


def _mapping() -> dict[str, str]:
    return json.loads((ICONS / "home-assistant.json").read_text(encoding="utf-8"))


def test_every_wall_icon_is_mapped() -> None:
    """No icon of the wall misses its Home Assistant twin, and none is left over."""
    drawn = {path.stem for path in ICONS.glob("*.svg")}
    mapped = set(_mapping())

    assert sorted(drawn - mapped) == []
    assert sorted(mapped - drawn) == []


def test_every_target_is_in_the_installed_frontend() -> None:
    """A Home Assistant release that drops an icon fails here, with its name."""
    targets = set(_mapping().values())
    found = set(mdi.read_icons(targets))

    assert sorted(targets - found) == []

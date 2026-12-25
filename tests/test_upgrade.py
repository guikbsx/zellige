"""Test that a file written by 0.3.0 opens with everything it had (FR-060).

`data/layout_1_3.json` and `data/editor_1_1.json` were written by the published
0.3.0, through its own commands (specs/006-home-screens).
"""

from copy import deepcopy
import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige import storage, upgrade

from .helpers import Session, setup_entry

KEY = "zellige.layout"
BACKUP = "zellige.layout_before_0_4"
DATA = Path(__file__).parent / "data"

NAMES = upgrade.Names("My home", {"portrait": "portrait", "adaptive": "adaptive"})


def _published() -> dict[str, Any]:
    return json.loads((DATA / "layout_1_3.json").read_text(encoding="utf-8"))


def _screens(layout: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {screen["id"]: screen for screen in layout["screens"]}


def _without_lights(tiles: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [tile for tile in tiles if tile["kind"] != "lights_off"]


@pytest.fixture
async def after(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    hass_ws_client: WebSocketGenerator,
    static_dir: Path,  # noqa: ARG001
) -> dict[str, Any]:
    """Return what a client is told after Zellige read the file of 0.3.0."""
    hass_storage[KEY] = _published()
    await setup_entry(hass, config_entry)
    event = await Session(await hass_ws_client(hass)).follow()
    assert event["unreadable"] == {"screens": {}, "home": 0}
    return event["layout"]


async def test_every_screen_keeps_what_it_had(after: dict[str, Any]) -> None:
    """Same tiles at the same places, same settings; only the button moved up."""
    screens = _screens(after)
    for before in _published()["data"]["screens"]:
        screen = screens[before["id"]]
        area = before["area_id"]
        assert screen["area_ids"] == ([] if area is None else [area])
        for key in ("name", "mode", "sleep_after", "remind_lights", "header", "rev"):
            assert screen[key] == before[key], key
        assert screen["format"] == before.get("format", "square")
        assert screen["color"] == before.get("color")
        assert [page["tiles"] for page in screen["pages"]] == [
            _without_lights(page["tiles"]) for page in before["pages"]
        ]
        assert "area_id" not in screen
        assert "home" not in screen


async def test_the_lights_button_becomes_the_row(after: dict[str, Any]) -> None:
    """A button the person renamed keeps its name and icon; else the default."""
    screens = _screens(after)

    assert screens["salon"]["actions"] == [
        {"kind": "lights", "name": "Tout le salon", "icon": "light-group"}
    ]
    assert screens["chambre"]["actions"] is None
    assert screens["entree"]["actions"] is None


async def test_touched_home_pages_become_screens(after: dict[str, Any]) -> None:
    """The shared page of each format, and the page of a screen (FR-027)."""
    screens = _screens(after)
    before = _published()["data"]
    shared, own = before["home"], before["screens"][0]["home"]

    assert [screen["name"] for screen in after["screens"]][3:] == [
        "My home (Salon)",
        "My home",
        "My home (portrait)",
        "My home (adaptive)",
    ]
    square = screens["my_home"]
    assert square["pages"] == [{"tiles": _without_lights(shared["tiles"])}]
    assert square["actions"] == [{"kind": "lights", "name": "Tout"}]
    assert (square["area_ids"], square["format"], square["color"]) == (
        [],
        "square",
        None,
    )
    for form in ("portrait", "adaptive"):
        screen = screens[f"my_home_{form}"]
        assert screen["format"] == form
        assert screen["pages"] == [{"tiles": shared["formats"][form]["tiles"]}]
    salon = screens["my_home_salon"]
    assert salon["pages"] == [{"tiles": _without_lights(own["tiles"])}]
    assert (salon["mode"], salon["sleep_after"], salon["format"]) == (
        "dark",
        120,
        "square",
    )


async def test_the_home_screen_keeps_the_weather(after: dict[str, Any]) -> None:
    """The page is empty and the choice of weather stays; its row is the default."""
    assert after["home"] == {
        "rev": 4,
        "weather": "weather.maison",
        "tiles": [],
        "actions": None,
        "hidden_areas": [],
    }
    assert after["settings"] == {
        **_published()["data"]["settings"],
        "energy_view": "a",
    }


async def test_the_file_is_brought_to_1_4_and_the_old_one_kept(
    after: dict[str, Any],  # noqa: ARG001
    hass_storage: dict[str, Any],
) -> None:
    """A copy of the file as it was, and a file that 0.3.0 can still read."""
    stored = hass_storage[KEY]
    published = _published()

    assert (stored["version"], stored["minor_version"]) == (1, 5)
    assert hass_storage[BACKUP]["data"] == published["data"]
    assert hass_storage[BACKUP]["minor_version"] == 3
    # One room or none is written as 0.3.0 wrote it, and no key it does not know is:
    # its schema would refuse the whole document.
    known = {key for screen in published["data"]["screens"] for key in screen}
    known |= {"format", "color"}
    for screen in stored["data"]["screens"]:
        assert set(screen) <= known
        assert "area_id" in screen
    assert set(stored["data"]["home"]) == {"rev", "weather", "tiles"}
    assert stored["data"]["home"]["tiles"] == []
    # The buttons stay in the file until an object is written again.
    assert stored["data"]["screens"][1] == {
        key: value
        for key, value in published["data"]["screens"][1].items()
        if key != "home"
    }


async def test_a_second_reading_changes_nothing(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    after: dict[str, Any],
    hass_storage: dict[str, Any],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A restart, or a file 0.3.0 set back to 1.3, gives the same screens."""
    stored = deepcopy(hass_storage[KEY])
    backup = deepcopy(hass_storage[BACKUP])
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    # A restart reads the file again. 0.3.0 would have set its header back to 1.3,
    # with the same content.
    hass.data[storage.SCREENS].async_reset()
    hass_storage[KEY] = {**deepcopy(stored), "minor_version": 3}

    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    event = await Session(await hass_ws_client(hass)).follow()

    assert event["layout"] == after
    assert hass_storage[KEY] == stored
    # The first copy is the one that counts.
    assert hass_storage[BACKUP] == backup


@pytest.mark.usefixtures("static_dir")
async def test_removing_zellige_removes_the_copy(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """Nothing is left behind (A-14)."""
    hass_storage[KEY] = _published()
    await setup_entry(hass, config_entry)
    assert BACKUP in hass_storage

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    assert KEY not in hass_storage
    assert BACKUP not in hass_storage


@pytest.mark.usefixtures("static_dir")
async def test_the_new_screens_are_named_in_the_language_of_the_house(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """French for a French house, with a number when the name is taken."""
    hass.config.language = "fr"
    stored = _published()
    stored["data"]["screens"][1]["name"] = "Ma Maison"
    hass_storage[KEY] = stored

    await setup_entry(hass, config_entry)
    layout = (await Session(await hass_ws_client(hass)).follow())["layout"]

    assert [screen["name"] for screen in layout["screens"]][3:] == [
        "Ma maison (Salon)",
        "Ma maison 2",
        "Ma maison (portrait)",
        "Ma maison (adaptatif)",
    ]


@pytest.mark.parametrize(
    "home",
    [
        pytest.param({"tiles": []}, id="never touched"),
        pytest.param(
            {"tiles": [{"col": 0, "row": 0, "size": "small", "kind": "lights_off"}]},
            id="only the button",
        ),
        pytest.param(None, id="not a page"),
    ],
)
def test_an_untouched_home_page_makes_no_screen(home: object) -> None:
    """Only a page with something of its own is kept as a screen."""
    data = {"screens": [], "home": home}

    assert upgrade.upgrade(data, NAMES)["screens"] == []


def test_a_home_page_with_only_a_renamed_button_is_kept() -> None:
    """The name the person gave stays somewhere."""
    button = {"col": 0, "row": 0, "size": "small", "kind": "lights_off", "name": "Tout"}

    upgraded = upgrade.upgrade({"screens": [], "home": {"tiles": [button]}}, NAMES)

    assert [screen["pages"] for screen in upgraded["screens"]] == [
        [{"tiles": [button]}]
    ]
    assert upgraded["home"] == {"tiles": []}


@pytest.mark.parametrize(
    "data",
    [
        pytest.param(None, id="nothing"),
        pytest.param({"screens": "none"}, id="screens not a list"),
        pytest.param({"screens": ["hall"], "home": 3}, id="not objects"),
    ],
)
def test_what_is_not_a_document_is_left_to_the_checks(data: object) -> None:
    """The conversion neither reads the schema nor fails: the setup reports it."""
    assert upgrade.upgrade(deepcopy(data), NAMES) == data

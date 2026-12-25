"""Test that the screens stay in Home Assistant, and leave with Zellige."""

from copy import deepcopy
import json
from pathlib import Path
from typing import Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige import storage
from script.load_examples import SCREENS as EXAMPLES

from .helpers import Session

KEY = "zellige.layout"
REFERENCE = Path(__file__).parent / "data" / "layout_1_1.json"

TILE = {
    "col": 0,
    "row": 0,
    "size": "small",
    "kind": "entity",
    "entity_id": "light.ceiling",
}
BROKEN = {
    "col": 0,
    "row": 0,
    "size": "small",
    "kind": "entity",
    "entity_id": "light.other",
}


def _stored(tiles: list[dict[str, Any]], minor: int = 1) -> dict[str, Any]:
    return {
        "version": 1,
        "minor_version": minor,
        "key": KEY,
        "data": {
            "screens": [{"id": "hall", "name": "Entrée", "pages": [{"tiles": tiles}]}]
        },
    }


def _reference() -> dict[str, Any]:
    """Return the file the published version writes, with two screens and a home."""
    return json.loads(REFERENCE.read_text(encoding="utf-8"))


def _posed(stored: dict[str, Any]) -> dict[str, Any]:
    """Return the file with what 1.2 added: a `rev` and `remind_lights`."""
    result = deepcopy(stored)
    data = result["data"]
    for screen in data["screens"]:
        screen["rev"] = 1
        screen["remind_lights"] = True
    for name in ("home", "settings"):
        if name in data:
            data[name]["rev"] = 1
    return result


def _migrated(stored: dict[str, Any]) -> dict[str, Any]:
    """Return what migrating a file of 1.1 to 1.5 must write.

    The "Home" page becomes a screen of its own, and is left empty (specs/006).
    """
    result = _posed(stored)
    result["minor_version"] = 5
    data = result["data"]
    data["screens"].append(
        {
            "id": "my_home",
            "rev": 1,
            "name": "My home",
            "area_id": None,
            "mode": "auto",
            "sleep_after": 60,
            "remind_lights": True,
            "header": {"temperature": None, "humidity": None, "third": None},
            "pages": [{"tiles": data["home"]["tiles"]}],
        }
    )
    data["home"]["tiles"] = []
    return result


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> bool:
    config_entry.add_to_hass(hass)
    done = await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    return done


async def _read(
    hass_ws_client: WebSocketGenerator, hass: HomeAssistant
) -> dict[str, Any]:
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "zellige/layout/subscribe"})
    await client.receive_json()
    return (await client.receive_json())["event"]["layout"]


@pytest.mark.usefixtures("static_dir")
async def test_screens_are_written_and_survive_a_reload(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """The file holds what was saved, and a reload keeps it."""
    assert await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    layout = {"screens": [{"id": "hall", "name": "Entrée", "pages": [{"tiles": []}]}]}
    await client.send_json_auto_id({"type": "zellige/layout/save", "layout": layout})
    assert (await client.receive_json())["success"]

    assert hass_storage[KEY]["version"] == 1
    assert hass_storage[KEY]["minor_version"] == 5
    assert hass_storage[KEY]["data"]["screens"][0]["id"] == "hall"

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    assert (await _read(hass_ws_client, hass))["screens"][0]["id"] == "hall"


@pytest.mark.usefixtures("static_dir")
async def test_removing_zellige_removes_the_screens(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Nothing is left, and a new entry starts empty."""
    hass_storage[KEY] = _stored([TILE])
    assert await _setup(hass, config_entry)

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    assert KEY not in hass_storage
    again = MockConfigEntry(domain="zellige", title="Zellige")
    assert await _setup(hass, again)
    assert (await _read(hass_ws_client, hass))["screens"] == []


@pytest.mark.usefixtures("static_dir")
async def test_removing_an_entry_that_never_loaded(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """A disabled Zellige still takes its screens with it."""
    hass_storage[KEY] = _stored([TILE])
    config_entry.add_to_hass(hass)

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    assert KEY not in hass_storage


@pytest.mark.usefixtures("static_dir")
async def test_a_broken_tile_is_left_out(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Its place stays empty, the page is shown, and the log says why."""
    hass_storage[KEY] = _stored([TILE, BROKEN])

    assert await _setup(hass, config_entry)
    layout = await _read(hass_ws_client, hass)

    assert layout["screens"][0]["pages"][0]["tiles"] == [TILE]
    assert "overlaps another tile" in caplog.text


@pytest.mark.parametrize(
    "delays",
    [
        pytest.param((100_000, 86_400), id="above the cap"),
        pytest.param((86_400, 86_400), id="at the cap"),
        pytest.param((120, 120), id="below the cap"),
        pytest.param((None, None), id="never"),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_a_delay_above_the_cap_is_brought_down_when_read(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    delays: tuple[int | None, int | None],
) -> None:
    """A file written before the cap still loads, and the file is left as it was."""
    stored, expected = delays
    document = _stored([TILE])
    document["data"]["screens"][0]["sleep_after"] = stored
    hass_storage[KEY] = document

    assert await _setup(hass, config_entry)
    layout = await _read(hass_ws_client, hass)

    assert layout["screens"][0]["sleep_after"] == expected
    assert hass_storage[KEY]["data"]["screens"][0]["sleep_after"] == stored


@pytest.mark.parametrize(
    "data",
    [
        pytest.param({"screens": "none"}, id="screens not a list"),
        pytest.param({"screens": [{"id": "hall"}]}, id="screen without a name"),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_a_broken_document_stops_the_setup(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    data: dict[str, Any],
) -> None:
    """A translated error, not a crash, and the file is left as it was."""
    hass_storage[KEY] = {**_stored([], minor=2), "data": data}

    assert not await _setup(hass, config_entry)

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert config_entry.error_reason_translation_key == "storage_invalid"
    assert hass_storage[KEY]["data"] == data


def _examples() -> dict[str, Any]:
    return json.loads(EXAMPLES.read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "stored",
    [
        pytest.param(_reference(), id="file of the published version"),
        pytest.param(
            {"version": 1, "minor_version": 1, "key": KEY, "data": _examples()},
            id="example screens, written by hand",
        ),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_a_1_1_file_becomes_a_1_5_file_without_loss(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
) -> None:
    """Every screen, tile and setting is still there; each object has `rev` 1."""
    hass_storage[KEY] = deepcopy(stored)

    assert await _setup(hass, config_entry)

    # Version 1 stays: only a new major version is a change a 1.1 reader cannot skip.
    assert hass_storage[KEY] == _migrated(stored)
    layout = await _read(hass_ws_client, hass)
    *screens, home = layout["screens"]
    assert home["id"] == "my_home"
    for screen, before in zip(screens, stored["data"]["screens"], strict=True):
        assert screen["rev"] == 1
        assert screen["remind_lights"] is True
        assert screen["actions"] is None
        area = before.get("area_id")
        assert screen["area_ids"] == ([] if area is None else [area])
        # Nothing the file said has changed, but the button now in the row.
        assert all(
            screen[key] == value
            for key, value in before.items()
            if key not in {"area_id", "pages"}
        )
        assert [page["tiles"] for page in screen["pages"]] == [
            [tile for tile in page["tiles"] if tile["kind"] != "lights_off"]
            for page in before["pages"]
        ]
    assert layout["home"]["rev"] == 1
    assert layout["home"]["tiles"] == []
    assert layout["home"]["weather"] == stored["data"]["home"]["weather"]
    assert layout["settings"]["rev"] == 1
    if "settings" in stored["data"]:
        assert layout["settings"]["color"] == stored["data"]["settings"]["color"]


def test_migrating_twice_changes_nothing() -> None:
    """The second pass finds every field already there, and keeps the revisions."""
    once = storage.migrate(_reference()["data"])
    assert once == _posed(_reference())["data"]
    assert storage.migrate(deepcopy(once)) == once

    once["screens"][0]["rev"] = 7
    once["screens"][0]["remind_lights"] = False
    assert storage.migrate(deepcopy(once)) == once


@pytest.mark.parametrize(
    "data",
    [
        pytest.param(None, id="nothing"),
        pytest.param({}, id="empty document"),
        pytest.param({"screens": "none"}, id="screens not a list"),
        pytest.param(
            {"screens": ["hall"], "home": 3, "settings": []}, id="not objects"
        ),
    ],
)
def test_migrating_what_is_not_a_document_leaves_it_to_the_checks(
    data: object,
) -> None:
    """The migration neither reads the schema nor fails: the setup reports it."""
    assert storage.migrate(deepcopy(data)) == data


@pytest.mark.usefixtures("static_dir")
async def test_a_1_5_file_is_loaded_without_migration(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Revisions are read as they are, and the file is not written again."""
    stored = _migrated(_reference())
    stored["data"]["screens"][0]["rev"] = 7
    stored["data"]["screens"][1]["remind_lights"] = False
    stored["data"]["home"]["rev"] = 3
    hass_storage[KEY] = deepcopy(stored)

    assert await _setup(hass, config_entry)

    assert "Migrating" not in caplog.text
    assert hass_storage[KEY] == stored
    layout = await _read(hass_ws_client, hass)
    assert layout["screens"][0]["rev"] == 7
    assert layout["screens"][1]["remind_lights"] is False
    assert layout["home"]["rev"] == 3


@pytest.mark.usefixtures("static_dir")
async def test_a_1_2_file_becomes_a_1_5_file_with_the_same_content(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """The screens of 0.1.0 are square."""
    hass_storage[KEY] = {**_posed(_reference()), "minor_version": 2}

    assert await _setup(hass, config_entry)

    assert hass_storage[KEY] == _migrated(_reference())
    layout = await _read(hass_ws_client, hass)
    assert {screen["format"] for screen in layout["screens"]} == {"square"}


@pytest.mark.usefixtures("static_dir")
async def test_a_1_4_file_gets_the_bar_of_its_own_accord(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Nothing is converted nor copied aside: the same content, in a file of 1.5."""
    stored = {**_migrated(_reference()), "minor_version": 4}
    hass_storage[KEY] = deepcopy(stored)

    assert await _setup(hass, config_entry)

    assert hass_storage[KEY] == {**stored, "minor_version": 5}
    assert "zellige.layout_before_0_4" not in hass_storage
    layout = await _read(hass_ws_client, hass)
    assert layout["settings"]["energy_view"] == "a"
    assert layout["screens"][0]["bar"] == {
        "order": ["people", "lights", "scenes"],
        "events_off": [],
        "shutoff": None,
    }


@pytest.mark.usefixtures("static_dir")
async def test_the_energy_view_is_written_only_once_chosen(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """0.5.0 refuses a setting it does not know: the view of origin stays out."""
    hass_storage[KEY] = _stored([], minor=5)

    assert await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    for view, rev, written in (("a", 1, False), ("b", 2, True), ("a", 3, False)):
        await client.send_json_auto_id(
            {
                "type": "zellige/settings/save",
                "base_rev": rev,
                "settings": {
                    "color": "#FFE14D",
                    "icons": "zellige",
                    "energy_view": view,
                },
            }
        )
        assert (await client.receive_json())["success"]
        assert ("energy_view" in hass_storage[KEY]["data"]["settings"]) is written


@pytest.mark.usefixtures("static_dir")
async def test_a_bar_is_kept_in_the_file_once_it_is_set(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """A family that is not said goes to the end."""
    stored = _stored([], minor=5)
    stored["data"]["screens"][0]["bar"] = {
        "order": ["scenes"],
        "events_off": ["timer"],
        "shutoff": "valve.water",
    }
    hass_storage[KEY] = deepcopy(stored)

    assert await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    layout = await _read(hass_ws_client, hass)
    screen = layout["screens"][0]
    assert screen["bar"]["order"] == ["scenes", "people", "lights"]
    await client.send_json_auto_id(
        {"type": "zellige/screens/save", "base_rev": 1, "screen": screen}
    )
    assert (await client.receive_json())["success"]

    assert hass_storage[KEY]["data"]["screens"][0]["bar"] == screen["bar"]


@pytest.mark.usefixtures("static_dir")
async def test_a_file_of_a_newer_major_version_stops_the_setup(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """A translated error that says so, and the file is left as it was."""
    stored = {**_migrated(_reference()), "version": 2, "minor_version": 0}
    hass_storage[KEY] = deepcopy(stored)

    assert not await _setup(hass, config_entry)

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert config_entry.error_reason_translation_key == "storage_too_new"
    assert hass_storage[KEY] == stored


@pytest.mark.usefixtures("static_dir")
async def test_a_screen_that_cannot_be_read_loses_nothing_to_the_migration(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """The new fields are posed, then the setup stops all the same."""
    hass_storage[KEY] = {**_stored([]), "data": {"screens": [{"id": "hall"}]}}

    assert not await _setup(hass, config_entry)

    assert config_entry.error_reason_translation_key == "storage_invalid"
    assert hass_storage[KEY]["data"]["screens"] == [
        {"id": "hall", "rev": 1, "remind_lights": True}
    ]


def _with_unreadable(stored: dict[str, Any]) -> dict[str, Any]:
    """Return the file with broken tiles on Salon and Chambre, and a broken action."""
    result = deepcopy(stored)
    salon, chambre = result["data"]["screens"][:2]
    # A size the domain has not, and a place that is taken.
    salon["pages"][0]["tiles"] += [
        {"col": 0, "row": 0, "size": "large", "kind": "entity", "entity_id": "lock.a"},
        {
            "col": 0,
            "row": 0,
            "size": "small",
            "kind": "entity",
            "entity_id": "switch.over",
        },
    ]
    chambre["pages"][0]["tiles"].append(
        {"col": 3, "row": 2, "size": "large", "kind": "entity", "entity_id": "lock.b"}
    )
    result["data"]["home"]["actions"] = [{"kind": "dance"}]
    return result


def _file_tiles(hass_storage: dict[str, Any], screen: int) -> int:
    return len(hass_storage[KEY]["data"]["screens"][screen]["pages"][0]["tiles"])


@pytest.mark.usefixtures("static_dir")
async def test_unreadable_tiles_are_counted_and_kept_until_their_object_is_written(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Nothing is lost in silence: an object sheds its broken tiles when it is saved."""
    stored = _with_unreadable(_reference())
    hass_storage[KEY] = deepcopy(stored)
    assert await _setup(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    event = await session.follow()

    assert event["unreadable"] == {"screens": {"salon": 2, "chambre": 1}, "home": 1}
    assert len(event["layout"]["screens"][0]["pages"][0]["tiles"]) == 4
    # The file still holds them: migrating does not read tiles.
    salon = _posed(stored)["data"]["screens"][0]
    assert hass_storage[KEY]["data"]["screens"][0] == salon

    # Saving the settings writes the file, and touches no screen.
    reply = await session.call(
        "settings/save",
        base_rev=1,
        settings={"color": "#112233", "icons": "zellige", "energy_view": "a"},
    )
    assert reply["result"] == {"rev": 2}
    event = await session.event()
    assert event["unreadable"] == {"screens": {"salon": 2, "chambre": 1}, "home": 1}
    assert _file_tiles(hass_storage, 0) == 7
    assert _file_tiles(hass_storage, 1) == 4
    assert hass_storage[KEY]["data"]["home"]["actions"] == [{"kind": "dance"}]

    # Saving one screen sheds the tiles of that screen, and of that screen only.
    reply = await session.call(
        "screens/save", base_rev=1, screen=event["layout"]["screens"][0]
    )
    assert reply["result"] == {"rev": 2}
    event = await session.event()
    assert event["unreadable"] == {"screens": {"chambre": 1}, "home": 1}
    assert _file_tiles(hass_storage, 0) == 4
    assert _file_tiles(hass_storage, 1) == 4
    assert hass_storage[KEY]["data"]["home"]["actions"] == [{"kind": "dance"}]

    reply = await session.call("home/save", base_rev=1, home={"weather": None})
    assert reply["result"] == {"rev": 2}
    event = await session.event()
    assert event["unreadable"] == {"screens": {"chambre": 1}, "home": 0}
    assert hass_storage[KEY]["data"]["home"]["actions"] == []
    assert _file_tiles(hass_storage, 1) == 4


@pytest.mark.usefixtures("static_dir")
async def test_replacing_the_whole_document_sheds_every_unreadable_tile(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """`layout/save` writes everything, so nothing is left to count."""
    hass_storage[KEY] = _with_unreadable(_reference())
    assert await _setup(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    event = await session.follow()

    assert (await session.call("layout/save", layout=event["layout"]))["success"]

    event = await session.event()
    assert event["unreadable"] == {"screens": {}, "home": 0}
    assert _file_tiles(hass_storage, 0) == 4
    assert _file_tiles(hass_storage, 1) == 3
    assert hass_storage[KEY]["data"]["home"]["actions"] == []


@pytest.mark.usefixtures("static_dir")
async def test_deleting_a_screen_rewrites_the_pages_that_showed_it(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Its count goes, and the screen that lost a tile is written anew."""
    hass_storage[KEY] = _with_unreadable(_reference())
    assert await _setup(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    await session.follow()

    assert (await session.call("screens/delete", screen_id="salon", base_rev=1))[
        "success"
    ]

    event = await session.event()
    assert event["unreadable"] == {"screens": {"chambre": 1}, "home": 1}
    screens = hass_storage[KEY]["data"]["screens"]
    assert [screen["id"] for screen in screens] == ["chambre", "atelier", "my_home"]
    shown = [tile.get("screen_id") for tile in screens[-1]["pages"][0]["tiles"]]
    assert "salon" not in shown


@pytest.mark.usefixtures("static_dir")
async def test_the_screens_survive_a_reload_and_leave_with_zellige(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Screens, home page and settings come back identical, and are removed."""
    hass_storage[KEY] = _reference()
    assert await _setup(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    document = (await session.follow())["layout"]
    document["screens"][1]["remind_lights"] = False
    assert (await session.call("layout/save", layout=document))["success"]
    written = (await session.event())["layout"]

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()

    assert await _read(hass_ws_client, hass) == written
    assert written["screens"][1]["remind_lights"] is False
    # The view of origin is read back, and not written.
    kept = hass_storage[KEY]["data"]["settings"]
    assert {**kept, "energy_view": "a"} == written["settings"]

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()
    assert KEY not in hass_storage


@pytest.mark.usefixtures("static_dir")
async def test_every_example_screen_is_read_then_written_without_a_change(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """FR-059: the editor loses nothing of what the wall knows how to read."""
    hass_storage[KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": KEY,
        "data": _examples(),
    }
    assert await _setup(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    before = (await session.follow())["layout"]

    for screen in before["screens"]:
        reply = await session.call("screens/save", base_rev=1, screen=screen)
        assert reply["result"] == {"rev": 2}

    after = await _read(hass_ws_client, hass)
    for was, now in zip(before["screens"], after["screens"], strict=True):
        assert now == {**was, "rev": 2}
    assert after["home"] == before["home"]
    assert after["settings"] == before["settings"]

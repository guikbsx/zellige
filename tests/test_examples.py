"""The screens `script/examples` loads into the Home Assistant of development."""

import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige import domains, layout, storage, upgrade
from script.load_examples import (
    AREAS,
    CONFIGURATIONS,
    CURRENT_MINOR,
    DISABLED,
    FORMAT_SCREENS,
    HIDDEN,
    LARGE_ROOM_SIZE,
    SCREENS,
    arguments,
    large_room_names,
    shared_config,
    stored_document,
    template_switch_steps,
    with_formats,
    with_unreadable,
    without_screens,
    write_storage,
)

NAMES = upgrade.Names("My home", {})


def _current(data: object) -> object:
    """Return the examples as the server takes them: they are written as 0.3.0 did."""
    return upgrade.upgrade(data, NAMES)


def test_the_example_screens_are_valid() -> None:
    """Every tile is kept, and every device it shows is placed in its room."""
    examples = _examples()
    document = layout.validate(_current(examples), domains.load())

    # The last screen is made of the "Home" page, which shows rooms, not devices.
    for screen in document["screens"][: len(examples["screens"])]:
        shown = {
            tile["entity_id"]
            for page in screen["pages"]
            for tile in page["tiles"]
            if tile["kind"] == "entity"
        }
        assert shown <= set(AREAS[screen["name"]])


def test_the_example_screens_cover_the_domains() -> None:
    """FR-030: every domain shows, but the one the demo makes no device of."""
    table = domains.load()
    document = layout.validate(_current(_examples()), table)
    shown = {
        tile["entity_id"].partition(".")[0]
        for screen in document["screens"]
        for page in screen["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    }

    # The demo makes no `image`, and one from the Internet is no example. These screens
    # also pin what a layout of the version 1.1 draws: what came later is tried in the
    # house of `script/rich_house.py`.
    later = {"binary_sensor", "counter", "sensor", "update"}
    assert set(table) - shown == {"image"} | later


def test_all_the_copies_share_the_config_of_the_main_one(tmp_path: Path) -> None:
    """A worktree is a copy whose `.git` is a file that leads to the main one."""
    main = tmp_path.resolve() / "main"
    worktree = tmp_path.resolve() / "worktree"
    worktree.mkdir()
    (worktree / ".git").write_text(f"gitdir: {main}/.git/worktrees/worktree\n")

    assert shared_config(worktree) == main / "config"
    assert shared_config(main) == main / "config"


def _examples() -> dict[str, Any]:
    return json.loads(Path(SCREENS).read_text(encoding="utf-8"))


def test_the_legacy_file_has_the_shape_the_published_version_wrote() -> None:
    """Version 1.1: the fields of the reference file, and none that 1.2 adds."""
    reference = json.loads(
        (Path(__file__).parent / "data" / "layout_1_1.json").read_text(encoding="utf-8")
    )

    stored = stored_document(_examples(), minor=1)

    assert {key: stored[key] for key in ("version", "minor_version", "key")} == {
        key: reference[key] for key in ("version", "minor_version", "key")
    }
    data = stored["data"]
    assert set(data) == set(reference["data"])
    assert set(data["screens"][0]) == set(reference["data"]["screens"][0])
    assert set(data["home"]) == set(reference["data"]["home"])
    assert set(data["settings"]) == set(reference["data"]["settings"])


def test_the_legacy_file_reads_as_the_examples_do() -> None:
    """What 1.1 wrote and what the server migrates is the same screens."""
    table = domains.load()
    examples = layout.validate(_current(_examples()), table)

    migrated = layout.validate(
        _current(storage.migrate(stored_document(_examples(), 1)["data"])), table
    )

    assert migrated == examples


def test_the_file_of_the_script_is_brought_up_to_date_as_the_examples_are() -> None:
    """A file written as 1.3, which Zellige migrates at its next start."""
    table = domains.load()

    stored = stored_document(_examples(), minor=CURRENT_MINOR)

    assert stored["minor_version"] == CURRENT_MINOR < storage.STORAGE_MINOR_VERSION
    migrated = layout.validate(_current(stored["data"]), table)
    assert migrated == layout.validate(_current(_examples()), table)


def test_the_unreadable_file_has_two_tiles_that_cannot_be_read() -> None:
    """On the first screen: a size the domain has not, and one that does not fit."""
    document = stored_document(with_unreadable(_examples()), minor=CURRENT_MINOR)[
        "data"
    ]

    loaded, problems = layout.load(_current(document), domains.load())

    assert len(problems) == 2
    assert layout.unreadable(loaded, problems) == {loaded["screens"][0]["id"]: 2}


def test_no_screens_keeps_the_settings_and_the_weather() -> None:
    """The empty state of the editor: nothing to show, nothing to point to."""
    document = without_screens({**_examples(), "settings": {"color": "#3366FF"}})

    assert document["screens"] == []
    assert document["home"]["tiles"] == []
    assert document["home"]["weather"] == _examples()["home"]["weather"]
    assert document["settings"] == {"color": "#3366FF"}
    layout.validate(_current(document), domains.load())


def test_the_file_is_written_where_zellige_keeps_it(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """In the `.storage` folder of the development config, with a note to restart."""
    target = tmp_path / ".storage" / "zellige.layout"
    monkeypatch.setattr("script.load_examples.STORAGE", target)

    write_storage(_examples(), minor=1)

    assert json.loads(target.read_text(encoding="utf-8")) == stored_document(
        _examples(), minor=1
    )
    assert "Restart Home Assistant" in capsys.readouterr().out


def _formats() -> dict[str, Any]:
    return json.loads(Path(FORMAT_SCREENS).read_text(encoding="utf-8"))


def test_the_screens_of_the_other_formats_are_valid_and_full_of_their_rooms() -> None:
    """One of each, every tile kept, and a room's screen shows only its devices."""
    examples = _examples()
    written = with_formats(examples, _formats())

    layout.validate(_current(written), domains.load())

    added = written["screens"][len(examples["screens"]) :]
    assert [screen["format"] for screen in added] == [
        "portrait",
        "landscape",
        "adaptive",
    ]
    for screen in added[:2]:
        grid = layout.GRIDS[screen["format"]]
        tiles = screen["pages"][0]["tiles"]
        taken = sum(
            layout.SIZES[tile["size"]][0] * layout.SIZES[tile["size"]][1]
            for tile in tiles
        )
        assert taken == grid.columns * grid.rows
        room = next(name for name in AREAS if name.lower() == screen["area_id"].lower())
        assert {tile["entity_id"] for tile in tiles if tile["kind"] == "entity"} <= set(
            AREAS[room]
        )
    # Enough for several pages on a phone (specification, story 3).
    assert len(added[2]["pages"][0]["tiles"]) == 20
    # One screen has a colour of its own, to see it beside the others.
    assert [screen.get("color") for screen in added] == [None, "#4C8DFF", None]


def test_the_home_page_leads_to_the_screens_of_the_other_formats() -> None:
    """The ones of the examples stay, and the added rooms can be visited."""
    examples = _examples()

    document = layout.validate(
        _current(with_formats(examples, _formats())), domains.load()
    )

    shown = [
        tile["screen_id"]
        for tile in document["screens"][-1]["pages"][0]["tiles"]
        if tile["kind"] == "screen"
    ]
    assert shown == ["salon", "chambre", "cuisine_portrait", "salon_paysage"]
    assert examples == _examples()


@pytest.mark.usefixtures("static_dir")
async def test_the_server_takes_the_screens_of_every_format(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The very command `script/examples --formats` sends."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {"type": "zellige/layout/save", "layout": with_formats(_examples(), _formats())}
    )

    assert (await client.receive_json())["success"]


@pytest.mark.parametrize("other", ["--rich", "--legacy", "--no-screens"])
def test_the_formats_are_added_to_the_few_examples_only(
    other: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The rich house, the file of 1.1 and no screen at all take none."""
    monkeypatch.setattr("sys.argv", ["load_examples", "--formats", other])

    with pytest.raises(SystemExit):
        arguments()


def _screens_rooms() -> set[str]:
    return {screen["name"] for screen in _examples()["screens"]}


def test_some_rooms_have_a_screen_and_some_do_not() -> None:
    """The editor offers to make the screen of the ones that have none."""
    without = set(AREAS) - _screens_rooms()

    assert _screens_rooms() == {"Salon", "Chambre"}
    assert without == {"Cuisine", "Cave"}


def test_a_device_is_in_one_room_only() -> None:
    """The room of an entity is its device's: two rooms would fight over it."""
    placed = [entity_id for entity_ids in AREAS.values() for entity_id in entity_ids]

    assert len(placed) == len(set(placed))


def test_the_kitchen_has_twelve_devices_of_the_first_level() -> None:
    """The kitchen proposes twelve devices: each has a tile of its own."""
    table = domains.load()

    devices = [
        entity_id
        for entity_id in AREAS["Cuisine"]
        if table.get(entity_id.partition(".")[0], {}).get("find") == "device"
    ]

    assert len(devices) == 12


def test_the_cellar_has_nothing_the_editor_would_propose() -> None:
    """Only what is hidden, what is disabled, and a scene that cannot make a screen."""
    table = domains.load()
    offered = [
        entity_id
        for entity_id in AREAS["Cave"]
        if table.get(entity_id.partition(".")[0], {}).get("find") == "device"
        and entity_id not in (*HIDDEN, *DISABLED)
    ]

    assert offered == []
    assert set(HIDDEN) | set(DISABLED) <= set(AREAS["Cave"])
    assert not set(HIDDEN) & set(DISABLED)


def test_scenes_and_scripts_are_with_and_without_a_room() -> None:
    """Level two when they have no room: they are added by hand."""
    in_a_room = {entity_id for entity_ids in AREAS.values() for entity_id in entity_ids}
    made = {f"{kind}.{key}" for kind, items in CONFIGURATIONS.items() for key in items}

    assert {"scene.cinema", "scene.dinner", "scene.morning"} <= in_a_room
    assert {"scene.night", "script.tidy"} <= made - in_a_room


def test_the_large_room_has_more_switches_than_five_pages_hold() -> None:
    """Seventy, each with a name of its own: five pages of twelve make sixty."""
    names = large_room_names()

    assert len(names) == LARGE_ROOM_SIZE == 70
    assert len(set(names)) == 70
    square = layout.GRIDS["square"]
    places = 5 * square.columns * square.rows
    assert places < LARGE_ROOM_SIZE


async def test_the_template_helper_takes_the_answers_of_the_script(
    hass: HomeAssistant,
) -> None:
    """The steps the script sends make a switch, alone or on a device (FR-060)."""
    owner = MockConfigEntry(domain="test")
    owner.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=owner.entry_id, identifiers={("test", "bed")}, name="Bed Light"
    )
    for name, device_id in (("Night mode", device.id), ("Plug 01", None)):
        flow = await hass.config_entries.flow.async_init(
            "template", context={"source": "user"}
        )
        for answer in template_switch_steps(name, device_id):
            flow = await hass.config_entries.flow.async_configure(
                flow["flow_id"], answer
            )
        assert flow["type"] == "create_entry"
    await hass.async_block_till_done()

    entities = {
        entry.original_name: entry for entry in er.async_get(hass).entities.values()
    }
    assert entities["Night mode"].device_id == device.id
    assert entities["Plug 01"].device_id is None
    assert {entry.domain for entry in entities.values()} == {"switch"}

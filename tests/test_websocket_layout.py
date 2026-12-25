"""Test saving the screens and following them, through the WebSocket commands."""

from collections.abc import Callable
from copy import deepcopy
import hashlib
import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from .conftest import WALL_SCRIPT
from .helpers import Session

SUBSCRIBE = {"type": "zellige/layout/subscribe"}

EMPTY = {
    "screens": [],
    "home": {
        "rev": 1,
        "weather": None,
        "tiles": [],
        "actions": None,
        "hidden_areas": [],
    },
    "settings": {"rev": 1, "color": "#FFE14D", "icons": "zellige", "energy_view": "a"},
}
NOTHING_UNREADABLE = {"screens": {}, "home": 0}
REFERENCE = Path(__file__).parent / "data" / "layout_1_1.json"

LAYOUT: dict[str, Any] = {
    "screens": [
        {
            "id": "living_room",
            "rev": 1,
            "name": "Salon",
            "area_ids": ["living_room"],
            "mode": "dark",
            "sleep_after": None,
            "remind_lights": True,
            "header": {
                "temperature": "sensor.living_room_temperature",
                "humidity": None,
                "third": None,
            },
            "pages": [
                {
                    "tiles": [
                        {
                            "col": 0,
                            "row": 0,
                            "size": "large",
                            "kind": "entity",
                            "entity_id": "light.ceiling",
                        },
                        {
                            "col": 2,
                            "row": 0,
                            "size": "medium",
                            "kind": "entity",
                            "entity_id": "switch.fan",
                            "name": "Ventilo",
                            "icon": "fan",
                        },
                        {
                            "col": 3,
                            "row": 2,
                            "size": "small",
                            "kind": "entity",
                            "entity_id": "switch.plug",
                        },
                    ]
                },
                {
                    "tiles": [
                        {
                            "col": 0,
                            "row": 0,
                            "size": "medium",
                            "kind": "screen",
                            "screen_id": "living_room",
                        }
                    ]
                },
            ],
        }
    ],
    "home": {"rev": 1, "weather": "weather.home", "tiles": []},
    "settings": {
        "rev": 1,
        "color": "#4DB6FF",
        "icons": "home_assistant",
        "energy_view": "c",
    },
}


# What the first save of LAYOUT leaves: a screen is new, but the shared "Home" page and
# the settings were already there, with their defaults, and have changed.
SAVED: dict[str, Any] = {
    **LAYOUT,
    # The server says of each screen that it is square, with no colour of its own,
    # and with the row of actions of its own accord.
    "screens": [
        {
            "format": "square",
            "color": None,
            "actions": None,
            "bar": {
                "order": ["people", "lights", "scenes"],
                "events_off": [],
                "shutoff": None,
            },
            **screen,
        }
        for screen in LAYOUT["screens"]
    ],
    "home": {**LAYOUT["home"], "rev": 2, "actions": None, "hidden_areas": []},
    "settings": {**LAYOUT["settings"], "rev": 2},
}


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


async def _follow(client: MockHAClientWebSocket) -> dict[str, Any]:
    """Subscribe and return the first document received."""
    await client.send_json_auto_id(SUBSCRIBE)
    assert (await client.receive_json())["success"]
    return (await client.receive_json())["event"]


async def _save(client: MockHAClientWebSocket, layout: object) -> dict[str, Any]:
    await client.send_json_auto_id({"type": "zellige/layout/save", "layout": layout})
    return await client.receive_json()


@pytest.mark.usefixtures("static_dir")
async def test_follow_without_administrator_rights(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """A wall panel account gets the screens, and the fingerprint of the wall."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    event = await _follow(client)

    assert event == {
        "layout": EMPTY,
        "wall": hashlib.sha256(WALL_SCRIPT).hexdigest()[:16],
        "unreadable": NOTHING_UNREADABLE,
    }


@pytest.mark.usefixtures("static_dir")
async def test_saved_screens_reach_the_walls(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Every change is pushed to who already follows."""
    await _setup(hass, config_entry)
    wall = await hass_ws_client(hass)
    admin = await hass_ws_client(hass)
    await _follow(wall)

    assert (await _save(admin, LAYOUT))["success"]

    assert (await wall.receive_json())["event"]["layout"] == SAVED


@pytest.mark.usefixtures("static_dir")
async def test_a_tile_of_energy_needs_no_entity(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """What it shows comes from the Energy dashboard, whatever it holds."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    layout = deepcopy(LAYOUT)
    _energy("house", "large")(layout)

    assert (await _save(client, layout))["success"]

    saved = (await _follow(client))["layout"]
    assert _tiles(saved)[0]["what"] == "house"
    assert "entity_id" not in _tiles(saved)[0]


@pytest.mark.usefixtures("static_dir")
async def test_defaults_are_filled_in(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """What may be left out comes back written."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    bare = {
        "screens": [
            {"id": "hall", "name": "Entrée", "pages": [{"tiles": []}]},
        ]
    }

    assert (await _save(client, bare))["success"]
    event = await _follow(client)

    assert event["layout"] == {
        **EMPTY,
        "screens": [
            {
                "id": "hall",
                "rev": 1,
                "name": "Entrée",
                "area_ids": [],
                "format": "square",
                "color": None,
                "mode": "auto",
                "sleep_after": 60,
                "remind_lights": True,
                "header": {"temperature": None, "humidity": None, "third": None},
                "actions": None,
                "bar": {
                    "order": ["people", "lights", "scenes"],
                    "events_off": [],
                    "shutoff": None,
                },
                "pages": [{"tiles": []}],
            }
        ],
    }


@pytest.mark.parametrize("seconds", [10, 86_400, None])
@pytest.mark.usefixtures("static_dir")
async def test_a_screen_may_sleep_after_ten_seconds_to_a_day_or_never(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    seconds: int | None,
) -> None:
    """The bounds of the delay are the ones the wall can run a timer with."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    document = {
        "screens": [
            {
                "id": "hall",
                "name": "Entrée",
                "sleep_after": seconds,
                "pages": [{"tiles": []}],
            }
        ]
    }

    assert (await _save(client, document))["success"]

    assert (await _follow(client))["layout"]["screens"][0]["sleep_after"] == seconds


@pytest.mark.usefixtures("static_dir")
async def test_saving_needs_an_administrator(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """A wall panel account changes nothing."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    response = await _save(client, LAYOUT)

    assert response["error"]["code"] == "unauthorized"
    assert (await _follow(client))["layout"] == EMPTY


@pytest.mark.usefixtures("static_dir")
async def test_a_document_of_version_1_1_is_taken_as_the_migration_takes_it(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A tool may still send one: its "Home" page becomes a screen."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    published = json.loads(REFERENCE.read_text(encoding="utf-8"))["data"]
    assert (await _save(client, published))["success"]

    layout = (await _follow(client))["layout"]

    *screens, home = layout["screens"]
    for screen, before in zip(screens, published["screens"], strict=True):
        area = before["area_id"]
        assert screen["area_ids"] == ([] if area is None else [area])
        assert [page["tiles"] for page in screen["pages"]] == [
            [tile for tile in page["tiles"] if tile["kind"] != "lights_off"]
            for page in before["pages"]
        ]
    assert home["name"] == "My home"
    assert home["pages"][0]["tiles"] == [
        tile for tile in published["home"]["tiles"] if tile["kind"] != "lights_off"
    ]
    assert layout["home"]["weather"] == published["home"]["weather"]
    assert layout["home"]["tiles"] == []


@pytest.mark.usefixtures("static_dir")
async def test_the_revisions_are_the_servers_and_rise_only_with_a_change(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Unchanged: same rev. Changed: one more. New: one. Whatever was sent."""
    await _setup(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    await session.follow()
    second = {**deepcopy(LAYOUT["screens"][0]), "id": "hall", "name": "Entrée"}
    document = {**deepcopy(LAYOUT), "screens": [deepcopy(LAYOUT["screens"][0])]}

    assert (await session.call("layout/save", layout=document))["success"]
    assert (await session.event())["layout"] == SAVED

    # A rev that was sent is not believed; nothing changed, so nothing rises.
    document["screens"][0]["rev"] = 40
    document["home"]["rev"] = 41
    assert (await session.call("layout/save", layout=document))["success"]
    assert (await session.event())["layout"] == SAVED

    # The settings change: only their rev rises. A new screen starts at one.
    document["settings"]["color"] = "#112233"
    document["screens"].append(second)
    assert (await session.call("layout/save", layout=document))["success"]
    layout = (await session.event())["layout"]
    assert layout["settings"]["rev"] == 3
    assert layout["home"]["rev"] == 2
    assert [(screen["id"], screen["rev"]) for screen in layout["screens"]] == [
        ("living_room", 1),
        ("hall", 1),
    ]

    # A screen changes: its rev rises, the others stay.
    document["screens"][0]["name"] = "Séjour"
    assert (await session.call("layout/save", layout=document))["success"]
    layout = (await session.event())["layout"]
    assert [(screen["id"], screen["rev"]) for screen in layout["screens"]] == [
        ("living_room", 2),
        ("hall", 1),
    ]
    assert layout["settings"]["rev"] == 3


def _screen(layout: dict[str, Any]) -> dict[str, Any]:
    return layout["screens"][0]


def _tiles(layout: dict[str, Any]) -> list[dict[str, Any]]:
    return _screen(layout)["pages"][0]["tiles"]


def _room(layout: dict[str, Any]) -> dict[str, Any]:
    return _screen(layout)["pages"][1]["tiles"][0]


type Change = Callable[[dict[str, Any]], None]


def _energy(what: str, size: str) -> Change:
    """Return a change that makes the large tile one of energy."""

    def change(layout: dict[str, Any]) -> None:
        tile = _tiles(layout)[0]
        del tile["entity_id"]
        tile.update(kind="energy", what=what, size=size)

    return change


def _set(target: str, **values: object) -> Change:
    """Return a change of one part of a valid document."""

    def change(layout: dict[str, Any]) -> None:
        part = {
            "screen": _screen(layout),
            "large": _tiles(layout)[0],
            "medium": _tiles(layout)[1],
            "room": _room(layout),
            "home": layout["home"],
            "settings": layout["settings"],
            "header": _screen(layout)["header"],
        }[target]
        part.update(values)

    return change


def _drop(target: str, key: str) -> Change:
    def change(layout: dict[str, Any]) -> None:
        parts = {"large": _tiles(layout)[0], "room": _room(layout)}
        parts[target].pop(key)

    return change


def _twice(layout: dict[str, Any]) -> None:
    layout["screens"].append(deepcopy(_screen(layout)))


def _overlap(layout: dict[str, Any]) -> None:
    _tiles(layout).append(
        {
            "col": 1,
            "row": 1,
            "size": "small",
            "kind": "entity",
            "entity_id": "light.other",
        },
    )


@pytest.mark.parametrize(
    ("change", "where"),
    [
        pytest.param(_set("screen", id="Salon"), "id", id="id with a capital"),
        pytest.param(_set("screen", id="a" * 65), "id", id="id too long"),
        pytest.param(_twice, "id", id="id used twice"),
        pytest.param(_set("screen", name=""), "name", id="no name"),
        pytest.param(_set("screen", name="a" * 101), "name", id="name too long"),
        pytest.param(_set("screen", area_ids=[3]), "area_ids", id="room not a text"),
        pytest.param(_set("screen", mode="dim"), "mode", id="unknown mode"),
        pytest.param(_set("screen", sleep_after=5), "sleep_after", id="sleeps at once"),
        pytest.param(_set("screen", sleep_after="60"), "sleep_after", id="text delay"),
        pytest.param(
            _set("screen", sleep_after=86_401), "sleep_after", id="sleeps after a day"
        ),
        pytest.param(
            _set("header", third="light.ceiling"), "third", id="header not a sensor"
        ),
        pytest.param(_set("screen", pages=[]), "pages", id="no page"),
        pytest.param(
            _set("screen", pages=[{"tiles": []}] * 6), "pages", id="too many pages"
        ),
        pytest.param(_set("large", col=4), "col", id="column outside"),
        pytest.param(_set("large", col=True), "col", id="column not a number"),
        pytest.param(_set("large", row=3), "row", id="row outside"),
        pytest.param(_set("large", size="huge"), "size", id="unknown size"),
        pytest.param(_set("large", kind="card"), "kind", id="unknown kind"),
        pytest.param(_energy("tide", "small"), "what", id="unknown energy"),
        pytest.param(_energy("solar", "large"), "size", id="energy too large"),
        pytest.param(_drop("large", "entity_id"), "entity_id", id="no entity"),
        pytest.param(_set("large", entity_id="bad"), "entity_id", id="bad entity"),
        pytest.param(_set("large", colour="red"), "colour", id="unknown key"),
        pytest.param(_set("medium", name=""), "name", id="empty tile name"),
        pytest.param(_set("medium", icon="a" * 101), "icon", id="icon too long"),
        pytest.param(_set("medium", col=3), "tiles", id="leaves the grid"),
        pytest.param(_set("large", row=2), "tiles", id="leaves the grid below"),
        pytest.param(_overlap, "tiles", id="two tiles on one place"),
        pytest.param(
            _set("medium", size="large"), "size", id="size the domain does not have"
        ),
        pytest.param(
            _set("large", entity_id="text.label"),
            "entity_id",
            id="domain without a tile",
        ),
        pytest.param(_drop("room", "screen_id"), "screen_id", id="room without screen"),
        pytest.param(
            _set("room", screen_id="attic"), "screen_id", id="screen that is not there"
        ),
        pytest.param(_set("room", size="large"), "size", id="large room tile"),
        pytest.param(
            _set("home", weather="sensor.outside"), "weather", id="not a weather"
        ),
        pytest.param(_set("settings", color="yellow"), "color", id="colour by name"),
        pytest.param(_set("settings", icons="material"), "icons", id="unknown style"),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_invalid_screens_are_refused(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    change: Change,
    where: str,
) -> None:
    """Each rule of the data model, with where it broke."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    layout = deepcopy(LAYOUT)
    change(layout)

    response = await _save(client, layout)

    assert response["error"]["code"] == "invalid_layout"
    assert where in response["error"]["message"]
    assert (await _follow(client))["layout"] == EMPTY


@pytest.mark.usefixtures("static_dir")
async def test_commands_of_an_unloaded_entry(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The commands stay registered, and say Zellige is not there."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    await client.send_json_auto_id(SUBSCRIBE)
    assert (await client.receive_json())["error"]["code"] == "not_loaded"
    assert (await _save(client, LAYOUT))["error"]["code"] == "not_loaded"


async def test_walls_hear_of_a_new_build_after_a_reload(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    static_dir: Path,
) -> None:
    """A wall kept open learns that the script it runs is no longer served."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    first = await _follow(client)
    (static_dir / "wall" / "zellige-wall.js").write_bytes(b"// next build\n")

    assert await hass.config_entries.async_reload(config_entry.entry_id)

    event = (await client.receive_json())["event"]
    assert event["wall"] == hashlib.sha256(b"// next build\n").hexdigest()[:16]
    assert event["wall"] != first["wall"]

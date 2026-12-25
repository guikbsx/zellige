"""Test what the wall learns about the rooms, through the WebSocket command."""

from datetime import timedelta
from typing import Any

from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant.common import (
    MockConfigEntry,
    MockUser,
    async_fire_time_changed,
)
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

SUBSCRIBE = {"type": "zellige/rooms/subscribe"}


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


async def _follow(client: MockHAClientWebSocket) -> dict[str, Any]:
    await client.send_json_auto_id(SUBSCRIBE)
    assert (await client.receive_json())["success"]
    return (await client.receive_json())["event"]


async def _next(hass: HomeAssistant, client: MockHAClientWebSocket) -> dict[str, Any]:
    """Let the changes settle, then read what was sent."""
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=1))
    await hass.async_block_till_done()
    return (await client.receive_json())["event"]


def _add(
    hass: HomeAssistant,
    entity_id: str,
    state: str = "off",
    device_class: str | None = None,
    **registry: object,
) -> None:
    """Add an entity, with a registry entry when registry values are given."""
    domain, object_id = entity_id.split(".")
    if registry:
        entities = er.async_get(hass)
        hidden = registry.pop("hidden", False)
        entry = entities.async_get_or_create(
            domain, "test", object_id, suggested_object_id=object_id
        )
        entities.async_update_entity(
            entry.entity_id,
            hidden_by=er.RegistryEntryHider.USER if hidden else None,
            **registry,
        )
    hass.states.async_set(
        entity_id, state, {"device_class": device_class} if device_class else {}
    )


@pytest.mark.usefixtures("static_dir")
async def test_everything_the_wall_shows(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """Rooms, what the row of actions reaches, openings, safety, people, weather."""
    hall = ar.async_get(hass).async_create("Hall").id
    _add(hass, "light.ceiling", area_id=hall)
    _add(hass, "light.yaml_lamp")
    _add(hass, "light.hidden", area_id=hall, hidden=True)
    _add(hass, "light.screen", entity_category=EntityCategory.CONFIG)
    _add(hass, "binary_sensor.door", device_class="door", area_id=hall)
    _add(hass, "binary_sensor.window", device_class="window", hidden=True)
    _add(
        hass,
        "binary_sensor.case",
        device_class="opening",
        entity_category=EntityCategory.DIAGNOSTIC,
    )
    _add(hass, "binary_sensor.smoke", device_class="smoke", hidden=True)
    _add(hass, "binary_sensor.motion", device_class="motion")
    _add(hass, "binary_sensor.battery", device_class="battery")
    _add(hass, "alarm_control_panel.home", "disarmed", area_id=hall)
    _add(hass, "person.alix", "home")
    _add(hass, "weather.home", "sunny")
    _add(hass, "switch.plug", area_id=hall)
    _add(hass, "cover.shutter", "open", area_id=hall)
    _add(hass, "cover.hidden", "open", area_id=hall, hidden=True)
    _add(hass, "media_player.speaker", "idle", area_id=hall)
    _add(hass, "media_player.setting", entity_category=EntityCategory.CONFIG)
    _add(hass, "lock.door", "locked")
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    assert await _follow(client) == {
        "areas": [{"id": hall, "name": "Hall"}],
        "lights": [
            {"entity_id": "light.ceiling", "area_id": hall},
            {"entity_id": "light.yaml_lamp", "area_id": None},
        ],
        "covers": [{"entity_id": "cover.shutter", "area_id": hall}],
        "players": [{"entity_id": "media_player.speaker", "area_id": hall}],
        "locks": [{"entity_id": "lock.door", "area_id": None}],
        "openings": [{"entity_id": "binary_sensor.door", "area_id": hall}],
        "safety": [
            {"entity_id": "binary_sensor.smoke", "area_id": None, "kind": "smoke"}
        ],
        "alarms": [{"entity_id": "alarm_control_panel.home", "area_id": hall}],
        "cleaners": [],
        "events": [],
        "air": [],
        "persons": ["person.alix"],
        "weather": ["weather.home"],
    }


@pytest.mark.usefixtures("static_dir")
async def test_room_of_the_device(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """An entity without a room of its own is where its device is, child or not."""
    other = MockConfigEntry(domain="test")
    other.add_to_hass(hass)
    hall = ar.async_get(hass).async_create("Hall").id
    devices = dr.async_get(hass)
    parent = devices.async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("test", "parent")}
    )
    devices.async_update_device(parent.id, area_id=hall)
    child = devices.async_get_or_create_child(
        config_entry_id=other.entry_id,
        identifiers={("test", "child")},
        parent_device_id=parent.id,
    )
    entities = er.async_get(hass)
    for name, device in (("main", parent), ("child", child)):
        entry = entities.async_get_or_create(
            "light",
            "test",
            name,
            suggested_object_id=name,
            config_entry=other,
            device_id=device.id,
        )
        hass.states.async_set(entry.entity_id, "off")
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    lights = (await _follow(client))["lights"]

    assert lights == [
        {"entity_id": "light.child", "area_id": hall},
        {"entity_id": "light.main", "area_id": hall},
    ]


@pytest.mark.usefixtures("static_dir")
async def test_changes_are_pushed(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A renamed room, a new entity, a moved one and a removed one all arrive."""
    areas = ar.async_get(hass)
    hall = areas.async_create("Hall").id
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await _follow(client)

    areas.async_update(hall, name="Entrance")
    assert (await _next(hass, client))["areas"] == [{"id": hall, "name": "Entrance"}]

    hass.states.async_set("light.new", "off")
    assert (await _next(hass, client))["lights"] == [
        {"entity_id": "light.new", "area_id": None}
    ]

    hass.states.async_remove("light.new")
    assert (await _next(hass, client))["lights"] == []

    _add(hass, "binary_sensor.door", device_class="door", area_id=hall)
    assert (await _next(hass, client))["openings"] == [
        {"entity_id": "binary_sensor.door", "area_id": hall}
    ]


@pytest.mark.usefixtures("static_dir")
async def test_rooms_of_an_unloaded_entry(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The command stays registered, and says Zellige is not there."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    await client.send_json_auto_id(SUBSCRIBE)

    assert (await client.receive_json())["error"]["code"] == "not_loaded"


@pytest.mark.usefixtures("static_dir")
async def test_a_restricted_account_learns_only_what_it_may_read(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_admin_user: MockUser,
) -> None:
    """Rooms are names; the entities in them follow the rights of the account."""
    hall = ar.async_get(hass).async_create("Hall").id
    _add(hass, "light.allowed", area_id=hall)
    _add(hass, "light.private", area_id=hall)
    _add(hass, "binary_sensor.door", device_class="door", area_id=hall)
    _add(hass, "binary_sensor.smoke", device_class="smoke")
    _add(hass, "alarm_control_panel.home", "disarmed")
    _add(hass, "person.alex", "home")
    _add(hass, "weather.sky", "sunny")
    await _setup(hass, config_entry)
    hass_admin_user.groups = []
    hass_admin_user.mock_policy({"entities": {"entity_ids": {"light.allowed": True}}})

    assert await _follow(await hass_ws_client(hass)) == {
        "areas": [{"id": hall, "name": "Hall"}],
        "lights": [{"entity_id": "light.allowed", "area_id": hall}],
        "covers": [],
        "players": [],
        "locks": [],
        "openings": [],
        "safety": [],
        "alarms": [],
        "cleaners": [],
        "events": [],
        "air": [],
        "persons": [],
        "weather": [],
    }


@pytest.mark.usefixtures("static_dir")
async def test_vacuums_that_clean_by_room(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """Only a vacuum that can clean a room, and is set up for some, is told."""
    hall = ar.async_get(hass).async_create("Hall").id
    entities = er.async_get(hass)
    for name in ("mapped", "unmapped", "plain"):
        entities.async_get_or_create("vacuum", "test", name, suggested_object_id=name)
    entities.async_update_entity_options(
        "vacuum.mapped", "vacuum", {"area_mapping": {hall: [1, 2], "other": [3]}}
    )
    entities.async_update_entity_options(
        "vacuum.plain", "vacuum", {"area_mapping": {hall: [1]}}
    )
    clean_area = 16384
    hass.states.async_set("vacuum.mapped", "docked", {"supported_features": clean_area})
    hass.states.async_set(
        "vacuum.unmapped", "docked", {"supported_features": clean_area}
    )
    # A mapping without the feature is not used by Home Assistant either.
    hass.states.async_set("vacuum.plain", "docked", {"supported_features": 0})
    # Without a registry entry there is no mapping to read.
    hass.states.async_set("vacuum.yaml", "docked", {"supported_features": clean_area})
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    rooms = await _follow(client)

    assert rooms["cleaners"] == [
        {"entity_id": "vacuum.mapped", "area_ids": sorted([hall, "other"])}
    ]


@pytest.mark.usefixtures("static_dir")
async def test_what_may_bring_an_event_and_the_air(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Timers, doorbells and the sensors of humidity and CO2, none of them hidden."""
    hall = ar.async_get(hass).async_create("Hall").id
    _add(hass, "timer.pasta", "idle", area_id=hall)
    _add(hass, "timer.secret", "idle", hidden=True)
    _add(hass, "event.front_door", "unknown", "doorbell")
    _add(hass, "event.remote", "unknown", "button")
    _add(hass, "sensor.hall_co2", "400", "carbon_dioxide", area_id=hall)
    _add(hass, "sensor.hall_damp", "50", "humidity", hidden=True)
    _add(hass, "sensor.hall_power", "50", "power")
    await _setup(hass, config_entry)

    rooms = await _follow(await hass_ws_client(hass))

    assert rooms["events"] == [
        {"entity_id": "event.front_door", "area_id": None, "kind": "doorbell"},
        {"entity_id": "timer.pasta", "area_id": hall, "kind": "timer"},
    ]
    assert rooms["air"] == [
        {"entity_id": "sensor.hall_co2", "area_id": hall, "kind": "carbon_dioxide"}
    ]

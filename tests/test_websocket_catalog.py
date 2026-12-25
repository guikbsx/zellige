"""Test what the editor learns of the devices, through the WebSocket command."""

from datetime import timedelta
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers import label_registry as lr
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from custom_components.zellige import rooms

from .registry import add_area, add_device, add_entity, add_floor, add_label

SUBSCRIBE = {"type": "zellige/catalog/subscribe"}


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


async def _follow(client: MockHAClientWebSocket) -> dict[str, Any]:
    await client.send_json_auto_id(SUBSCRIBE)
    assert (await client.receive_json())["success"]
    return (await client.receive_json())["event"]


async def _next(hass: HomeAssistant, client: MockHAClientWebSocket) -> dict[str, Any]:
    """Let the changes settle for the second they are grouped over, then read."""
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()
    return (await client.receive_json())["event"]


@pytest.mark.usefixtures("static_dir")
async def test_rooms_devices_and_sensors(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """What the editor shows in its list: level one and two, never level three."""
    room = add_area(hass, "Salon")
    lamp = add_device(hass, "Lampe", area_id=room)
    add_entity(
        hass,
        "light.lamp",
        device=lamp,
        has_entity_name=True,
        state="on",
    )
    add_entity(hass, "select.mode", area_id=room, name="Mode")
    add_entity(hass, "light.hidden", area_id=room, hidden=True)
    add_entity(hass, "light.off", area_id=room, disabled=True)
    add_entity(
        hass,
        "sensor.temperature",
        area_id=room,
        name="Température",
        state="20",
        device_class="temperature",
    )
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    catalog = await _follow(client)

    assert catalog["areas"] == [{"id": room, "name": "Salon", "floor_id": None}]
    assert catalog["floors"] == []
    assert catalog["labels"] == []
    assert catalog["integrations"] == [{"domain": "test", "name": "test"}]
    assert {
        entity["entity_id"]: (entity["level"], entity["why"])
        for entity in catalog["entities"]
    } == {
        "light.lamp": (1, None),
        "select.mode": (2, "hand"),
        "light.hidden": (2, "hidden"),
        "sensor.temperature": (2, "hand"),
    }
    assert catalog["sensors"] == [
        {
            "entity_id": "sensor.temperature",
            "name": "Température",
            "area_id": room,
            "slot": "temperature",
        }
    ]
    lamp_entry = next(e for e in catalog["entities"] if e["entity_id"] == "light.lamp")
    assert lamp_entry["device_id"] == lamp.id
    assert lamp_entry["device_name"] == "Lampe"


@pytest.mark.usefixtures("static_dir")
async def test_only_an_administrator_follows_the_catalog(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """A wall panel has no business in the list of every device of the house."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id(SUBSCRIBE)

    assert (await client.receive_json())["error"]["code"] == "unauthorized"


@pytest.mark.usefixtures("static_dir")
async def test_changes_are_pushed(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A renamed room, a new device and a moved or removed one all arrive."""
    areas = ar.async_get(hass)
    room = areas.async_create("Salon").id
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await _follow(client)

    areas.async_update(room, name="Séjour")
    assert (await _next(hass, client))["areas"] == [
        {"id": room, "name": "Séjour", "floor_id": None}
    ]

    entry = add_entity(hass, "light.new", area_id=room)
    event = await _next(hass, client)
    assert [e["entity_id"] for e in event["entities"]] == ["light.new"]

    er.async_get(hass).async_update_entity(
        entry.entity_id, hidden_by=er.RegistryEntryHider.USER
    )
    event = await _next(hass, client)
    assert [(e["entity_id"], e["why"]) for e in event["entities"]] == [
        ("light.new", "hidden")
    ]

    er.async_get(hass).async_remove(entry.entity_id)
    hass.states.async_remove(entry.entity_id)
    assert (await _next(hass, client))["entities"] == []


@pytest.mark.usefixtures("static_dir")
async def test_floors_and_labels_are_followed(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A floor or a label that is created, renamed, coloured or reordered is sent."""
    room = add_area(hass, "Salon")
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await _follow(client)
    floors = fr.async_get(hass)
    labels = lr.async_get(hass)

    ground = add_floor(hass, "Rez-de-chaussée")
    assert (await _next(hass, client))["floors"] == [
        {"id": ground, "name": "Rez-de-chaussée"}
    ]
    ar.async_get(hass).async_update(room, floor_id=ground)
    assert (await _next(hass, client))["areas"][0]["floor_id"] == ground

    attic = add_floor(hass, "Combles")
    assert len((await _next(hass, client))["floors"]) == 2
    floors.async_reorder([attic, ground])
    assert [f["id"] for f in (await _next(hass, client))["floors"]] == [attic, ground]

    mood = add_label(hass, "Ambiance", "amber")
    assert (await _next(hass, client))["labels"] == [
        {"id": mood, "name": "Ambiance", "color": "amber"}
    ]
    labels.async_update(mood, color="teal")
    assert (await _next(hass, client))["labels"][0]["color"] == "teal"


@pytest.mark.usefixtures("static_dir")
async def test_a_change_the_editor_does_not_show_is_not_sent(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A new icon for a device is no new catalog: the next event is the next change."""
    areas = ar.async_get(hass)
    room = areas.async_create("Salon").id
    entry = add_entity(hass, "light.lamp", area_id=room)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await _follow(client)

    er.async_get(hass).async_update_entity(entry.entity_id, icon="mdi:lamp")
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()
    areas.async_update(room, name="Séjour")

    assert (await _next(hass, client))["areas"] == [
        {"id": room, "name": "Séjour", "floor_id": None}
    ]


@pytest.mark.usefixtures("static_dir")
async def test_a_sensor_that_appears_reaches_the_header_choices(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A sensor of YAML has no registry entry: its state is all the editor learns."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await _follow(client)

    hass.states.async_set("sensor.yaml", "20", {"device_class": "temperature"})

    assert (await _next(hass, client))["sensors"] == [
        {
            "entity_id": "sensor.yaml",
            "name": "yaml",
            "area_id": None,
            "slot": "temperature",
        }
    ]


@pytest.mark.usefixtures("static_dir")
async def test_a_burst_of_changes_is_one_event(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Start-up registers entities by the hundred: they are grouped over a second."""
    areas = ar.async_get(hass)
    room = areas.async_create("Salon").id
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await _follow(client)

    areas.async_update(room, name="Séjour")
    await hass.async_block_till_done()
    add_entity(hass, "light.lamp", area_id=room)
    event = await _next(hass, client)
    hass.states.async_set("light.next", "off")

    assert event["areas"] == [{"id": room, "name": "Séjour", "floor_id": None}]
    assert [e["entity_id"] for e in event["entities"]] == ["light.lamp"]
    assert [e["entity_id"] for e in (await _next(hass, client))["entities"]] == [
        "light.lamp",
        "light.next",
    ]


@pytest.mark.usefixtures("static_dir")
async def test_changes_are_grouped_over_a_second(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The contract says one second, as the rooms of the wall do (a lot less often)."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    with patch.object(rooms, "async_listen", wraps=rooms.async_listen) as listen:
        await _follow(client)

    assert listen.call_args.kwargs["cooldown"] == 1.0


@pytest.mark.usefixtures("static_dir")
async def test_the_catalog_of_an_unloaded_entry(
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

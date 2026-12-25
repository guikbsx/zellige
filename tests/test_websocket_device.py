"""Test what the full screen of an entity is told of its device."""

from typing import Any

from homeassistant.components.media_player import MediaPlayerEntityFeature
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from .registry import add_device, add_entity

CONFIG = EntityCategory.CONFIG
DIAGNOSTIC = EntityCategory.DIAGNOSTIC


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


async def _get(client: MockHAClientWebSocket, entity_id: str) -> dict[str, Any]:
    await client.send_json_auto_id(
        {"type": "zellige/device/get", "entity_id": entity_id}
    )
    return await client.receive_json()


def _strip(hass: HomeAssistant) -> None:
    """Add a LED strip with one of each kind of entity."""
    device = add_device(hass, "Strip")
    add = [
        ("light.strip", "Strip", None),
        ("light.strip_second", "Second segment", None),
        ("light.strip_led", "Status light", CONFIG),
        ("number.strip_speed", "Speed", CONFIG),
        ("select.strip_preset", "Preset", None),
        ("switch.strip_reverse", "Reverse", None),
        ("button.strip_identify", "Identify", None),
        ("sensor.strip_current", "Current", None),
        ("sensor.strip_signal", "Signal", DIAGNOSTIC),
        ("number.strip_offset", "Offset", DIAGNOSTIC),
        ("update.strip_firmware", "Firmware", CONFIG),
        ("scene.strip_party", "Party", None),
    ]
    for entity_id, name, category in add:
        add_entity(hass, entity_id, name=name, device=device, category=category)


@pytest.mark.usefixtures("static_dir")
async def test_the_entities_of_the_device_in_their_groups(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Settings, measures and segments of a light, under their own names."""
    _strip(hass)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, "light.strip")

    assert response["success"]
    found = {
        one["entity_id"]: (one["name"], one["group"])
        for one in response["result"]["entities"]
    }
    assert found == {
        "button.strip_identify": ("Identify", "settings"),
        "light.strip_led": ("Status light", "settings"),
        "light.strip_second": ("Second segment", "segment"),
        "number.strip_offset": ("Offset", "info"),
        "number.strip_speed": ("Speed", "settings"),
        "select.strip_preset": ("Preset", "settings"),
        "sensor.strip_current": ("Current", "info"),
        "sensor.strip_signal": ("Signal", "info"),
        "switch.strip_reverse": ("Reverse", "settings"),
        "update.strip_firmware": ("Firmware", "info"),
    }
    # A switch without a category is the device's own to cut.
    mains = [one for one in response["result"]["entities"] if one.get("main")]
    assert [one["entity_id"] for one in mains] == ["switch.strip_reverse"]


@pytest.mark.usefixtures("static_dir")
async def test_a_name_that_repeats_the_device_is_shortened(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Older integrations name an entity after its device: said once is enough."""
    device = add_device(hass, "Vacuum")
    add_entity(hass, "vacuum.one", name="Vacuum", device=device)
    add_entity(hass, "sensor.filter", name="Vacuum filter left", device=device)
    add_entity(hass, "sensor.hours", name="Vacuum", device=device)
    add_entity(hass, "sensor.hoover", name="Vacuumed area", device=device)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, "vacuum.one")

    assert {one["name"] for one in response["result"]["entities"]} == {
        "Filter left",
        "Vacuum",
        "Vacuumed area",
    }


@pytest.mark.usefixtures("static_dir")
async def test_the_other_sockets_of_a_switch_stand_apart(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The sockets of a power strip are no settings; a light beside them is left out."""
    device = add_device(hass, "Power strip")
    for entity_id, category in (
        ("switch.first", None),
        ("switch.second", None),
        ("switch.child_lock", CONFIG),
        ("light.indicator", None),
    ):
        add_entity(hass, entity_id, name=entity_id, device=device, category=category)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, "switch.first")

    assert {
        one["entity_id"]: one["group"] for one in response["result"]["entities"]
    } == {"switch.second": "socket", "switch.child_lock": "settings"}


@pytest.mark.usefixtures("static_dir")
async def test_disabled_and_hidden_are_left_out(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Neither what the person turned off nor what they hid."""
    device = add_device(hass, "Lamp")
    add_entity(hass, "light.lamp", name="Lamp", device=device)
    hidden = add_entity(hass, "sensor.hidden", name="Hidden", device=device)
    disabled = add_entity(hass, "sensor.off", name="Off", device=device)
    registry = er.async_get(hass)
    registry.async_update_entity(hidden.entity_id, hidden_by=er.RegistryEntryHider.USER)
    registry.async_update_entity(
        disabled.entity_id, disabled_by=er.RegistryEntryDisabler.USER
    )
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, "light.lamp")

    assert response["result"]["entities"] == []


@pytest.mark.usefixtures("static_dir")
async def test_alone_or_unknown(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """An entity with no device has nothing beside it; a name of nothing is refused."""
    hass.states.async_set("light.alone", "on")
    add_entity(hass, "switch.registered", name="Registered")
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    assert (await _get(client, "light.alone"))["result"] == {
        "entities": [],
        "players": [],
    }
    assert (await _get(client, "switch.registered"))["result"] == {
        "entities": [],
        "players": [],
    }
    assert (await _get(client, "light.nowhere"))["error"]["code"] == "not_found"


@pytest.mark.usefixtures("static_dir")
async def test_for_an_account_without_administrator_rights(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_admin_user: MockUser,
) -> None:
    """A wall account reads it too, and only what it may read."""
    device = add_device(hass, "Lamp")
    add_entity(hass, "light.lamp", name="Lamp", device=device)
    add_entity(hass, "sensor.seen", name="Seen", device=device)
    add_entity(hass, "sensor.kept", name="Kept", device=device)
    await _setup(hass, config_entry)
    hass_admin_user.groups = []
    hass_admin_user.mock_policy(
        {"entities": {"entity_ids": {"light.lamp": True, "sensor.seen": True}}}
    )
    client = await hass_ws_client(hass)

    response = await _get(client, "light.lamp")

    assert [one["entity_id"] for one in response["result"]["entities"]] == [
        "sensor.seen"
    ]
    assert (await _get(client, "sensor.kept"))["error"]["code"] == "not_found"


@pytest.mark.usefixtures("static_dir")
async def test_not_loaded(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The command stays when Zellige is unloaded, and says so."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    assert (await _get(client, "light.lamp"))["error"]["code"] == "not_loaded"


@pytest.mark.usefixtures("static_dir")
async def test_the_players_a_speaker_can_play_with(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Only those of the same integration that group, without the hidden ones."""
    registry = er.async_get(hass)
    grouping = MediaPlayerEntityFeature.GROUPING
    for name, platform, features in (
        ("salon", "sono", grouping),
        ("cuisine", "sono", grouping),
        ("bureau", "sono", 0),
        ("cave", "sono", grouping),
        ("autre", "other", grouping),
    ):
        entry = registry.async_get_or_create(
            "media_player", platform, name, suggested_object_id=name
        )
        hass.states.async_set(
            entry.entity_id,
            "idle",
            {"supported_features": features, "friendly_name": name.title()},
        )
    registry.async_update_entity(
        "media_player.cave", hidden_by=er.RegistryEntryHider.USER
    )
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, "media_player.salon")

    assert response["result"]["players"] == [
        {"entity_id": "media_player.cuisine", "name": "Cuisine"}
    ]
    assert (await _get(client, "media_player.bureau"))["result"]["players"] == []

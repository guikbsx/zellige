"""Test the generated "Home" screen: by room, what is used (specs/006, FR-021)."""

from typing import Any

from homeassistant.auth.models import User
from homeassistant.components.recorder import Recorder
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from .helpers import Session, setup_entry
from .history import ago, record
from .registry import add_area, add_device, add_entity


@pytest.fixture
def house(hass: HomeAssistant) -> dict[str, str]:
    """Return a house: a living room, a kitchen, a cellar with nothing to show."""
    rooms = {name: add_area(hass, name) for name in ("Salon", "Cuisine", "Cave")}
    living, kitchen, cellar = rooms.values()
    for entity_id, name in (
        ("light.sofa", "Canapé"),
        ("light.ceiling", "Plafond"),
        ("climate.heat", "Chauffage"),
        ("cover.shutter", "Volet"),
        ("media_player.speaker", "Enceinte"),
        ("lock.door", "Porte"),
        ("switch.console", "Console"),
        ("fan.fan", "Ventilateur"),
        ("vacuum.robot", "Aspirateur"),
    ):
        add_entity(
            hass, entity_id, device=add_device(hass, name, area_id=living), name=name
        )
    # Not of the kinds the "Home" screen shows by room.
    add_entity(hass, "alarm_control_panel.house", area_id=living)
    add_entity(hass, "light.hidden", area_id=living, hidden=True)
    add_entity(hass, "switch.kettle", area_id=kitchen, name="Bouilloire")
    add_entity(hass, "switch.coffee", area_id=kitchen, name="Cafetière")
    add_entity(hass, "sensor.b", area_id=living, name="B", device_class="temperature")
    add_entity(hass, "sensor.a", area_id=living, name="A", device_class="temperature")
    add_entity(hass, "scene.evening", area_id=cellar)
    return rooms


async def _follow(session: Session) -> dict[str, Any]:
    assert (await session.call("home/subscribe"))["success"]
    return await session.event()


def _devices(room: dict[str, Any]) -> list[tuple[str, str]]:
    return [(one["entity_id"], one["size"]) for one in room["devices"]]


@pytest.mark.usefixtures("static_dir")
async def test_each_room_shows_what_it_uses_without_a_setting(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    house: dict[str, str],
) -> None:
    """In the order of the house; without history, the core devices (SC-002)."""
    await setup_entry(hass, config_entry)
    wall = Session(await hass_ws_client(hass, hass_read_only_access_token))

    living, kitchen = (await _follow(wall))["rooms"]

    assert (living["area_id"], living["name"]) == (house["Salon"], "Salon")
    assert (living["hidden"], living["temperature"]) == (False, "sensor.a")
    assert _devices(living) == [
        ("light.sofa", "small"),
        ("light.ceiling", "small"),
        ("climate.heat", "medium"),
        ("cover.shutter", "medium"),
        ("media_player.speaker", "medium"),
        ("lock.door", "medium"),
    ]
    # A room with none of those shows its first devices, so that it is not missing.
    assert kitchen["temperature"] is None
    assert _devices(kitchen) == [
        ("switch.kettle", "small"),
        ("switch.coffee", "small"),
    ]


@pytest.mark.usefixtures("static_dir")
async def test_every_light_a_device_drives_is_shown(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """What « All lights off » reaches is seen, not one entity by device (FR-021).

    Neither an indicator kept as a setting, a diagnostic or a hidden one, nor the
    other secondary entities.
    """
    office = add_area(hass, "Bureau")
    module = add_device(hass, "Module", area_id=office)
    add_entity(hass, "light.desk", device=module, name="Bureau")
    add_entity(hass, "light.shelf", device=module, name="Étagère")
    add_entity(hass, "light.indicator", device=module, category=EntityCategory.CONFIG)
    add_entity(hass, "light.status", device=module, category=EntityCategory.DIAGNOSTIC)
    add_entity(hass, "light.spare", device=module, hidden=True)
    add_entity(hass, "switch.relay", device=module, name="Relais")
    # A fan is the main entity of its device: its light is shown all the same.
    fan = add_device(hass, "Ventilateur", area_id=office)
    add_entity(hass, "fan.ceiling", device=fan, name="Ventilateur")
    add_entity(hass, "light.ceiling", device=fan, name="Plafond")
    await setup_entry(hass, config_entry)

    (room,) = (await _follow(Session(await hass_ws_client(hass))))["rooms"]

    assert _devices(room) == [
        ("light.desk", "small"),
        ("light.shelf", "small"),
        ("light.ceiling", "small"),
    ]


@pytest.mark.usefixtures("static_dir")
async def test_the_rooms_follow_the_house_and_the_choices(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    house: dict[str, str],
) -> None:
    """A new order, the sensor chosen for a room, a hidden room: each is sent."""
    hass.states.async_set("sensor.b", "20", {"device_class": "temperature"})
    await setup_entry(hass, config_entry)
    admin = Session(await hass_ws_client(hass))
    await _follow(admin)
    areas = ar.async_get(hass)

    areas.async_reorder([house["Cuisine"], house["Cave"], house["Salon"]])
    areas.async_update(house["Salon"], temperature_entity_id="sensor.b")
    await hass.async_block_till_done(wait_background_tasks=True)
    kitchen, living = (await admin.event())["rooms"]
    assert (kitchen["name"], living["temperature"]) == ("Cuisine", "sensor.b")

    await admin.call("home/save", base_rev=1, home={"hidden_areas": [house["Cuisine"]]})
    kitchen, living = (await admin.event())["rooms"]
    assert (kitchen["hidden"], living["hidden"]) == (True, False)


@pytest.mark.usefixtures("static_dir")
async def test_the_other_devices_used_the_most_are_added(
    recorder_mock: Recorder,  # noqa: ARG001
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    house: dict[str, str],
) -> None:
    """Four at most, ordered by kind and name whatever the usage (constitution II)."""
    living = house["Salon"]
    for name in ("lamp", "tv", "desk"):
        entity_id = f"switch.{name}"
        add_entity(hass, entity_id, area_id=living, name=name, state=None)
    for entity_id, times in (
        ("switch.tv", 9),
        ("switch.lamp", 7),
        ("switch.desk", 5),
        ("switch.console", 3),
        ("fan.fan", 1),
        ("vacuum.robot", 0),
    ):
        await record(
            hass,
            entity_id,
            *(
                (ago(20 - day), "on" if day % 2 else "off", {})
                for day in range(times + 1)
            ),
        )
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))

    (living_room, _kitchen) = (await _follow(session))["rooms"]

    shown = [entity_id for entity_id, _size in _devices(living_room)]
    assert shown == [
        "light.sofa",
        "light.ceiling",
        "switch.console",
        "switch.desk",
        "switch.lamp",
        "switch.tv",
        "climate.heat",
        "cover.shutter",
        "media_player.speaker",
        "lock.door",
    ]


@pytest.mark.usefixtures("static_dir")
async def test_a_restricted_account_sees_what_it_may_read(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_admin_user: User,
    house: dict[str, str],  # noqa: ARG001
) -> None:
    """As Home Assistant does for the states it hands out."""
    await setup_entry(hass, config_entry)
    hass_admin_user.groups = []
    hass_admin_user.mock_policy({"entities": {"entity_ids": {"light.sofa": True}}})

    rooms = (await _follow(Session(await hass_ws_client(hass))))["rooms"]

    assert [_devices(room) for room in rooms] == [[("light.sofa", "small")]]


@pytest.mark.usefixtures("static_dir")
async def test_the_home_screen_of_an_unloaded_zellige(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The command stays; its subscription stops with the connection."""
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    subscribed = await session.call("home/subscribe")
    await session.event()
    await session.client.send_json_auto_id(
        {"type": "unsubscribe_events", "subscription": subscribed["id"]}
    )
    assert (await session.client.receive_json())["success"]
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    reply = await session.call("home/subscribe")

    assert reply["error"]["code"] == "not_loaded"


@pytest.mark.usefixtures("static_dir")
async def test_the_home_screen_shows_no_reading_counter_or_update(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    house: dict[str, str],
) -> None:
    """FR-031: the generated "Home" screen keeps to the devices."""
    living = house["Salon"]
    add_entity(hass, "binary_sensor.window", area_id=living, device_class="window")
    add_entity(hass, "counter.coffees", area_id=living)
    add_entity(hass, "update.firmware", area_id=living)
    await setup_entry(hass, config_entry)
    wall = Session(await hass_ws_client(hass, hass_read_only_access_token))

    shown = {
        entity_id.split(".")[0]
        for room in (await _follow(wall))["rooms"]
        for entity_id, _size in _devices(room)
    }

    assert not shown & {"sensor", "binary_sensor", "counter", "update"}

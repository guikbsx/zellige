"""Test what the editor may propose: the levels of rule 7, read in the registries."""

from typing import Any

from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.loader import async_get_integration
import pytest

from custom_components.zellige import catalog, domains
from custom_components.zellige.domains import Domains

from .registry import add_area, add_device, add_entity, add_floor, add_label


@pytest.fixture(name="table", scope="module")
def table_fixture() -> Domains:
    """Return the table of the 33 domains."""
    return domains.load()


def _entities(hass: HomeAssistant, table: Domains) -> dict[str, dict[str, Any]]:
    """Read the catalog, by entity."""
    return {
        entity["entity_id"]: entity
        for entity in catalog.async_snapshot(hass, table)["entities"]
    }


def _levels(hass: HomeAssistant, table: Domains) -> dict[str, tuple[int, Any]]:
    return {
        entity_id: (entity["level"], entity["why"])
        for entity_id, entity in _entities(hass, table).items()
    }


def test_the_rooms_are_listed_by_name(hass: HomeAssistant, table: Domains) -> None:
    """Every room, the same way each time."""
    kitchen = add_area(hass, "Cuisine")
    bedroom = add_area(hass, "Chambre")

    assert catalog.async_snapshot(hass, table)["areas"] == [
        {"id": bedroom, "name": "Chambre", "floor_id": None},
        {"id": kitchen, "name": "Cuisine", "floor_id": None},
    ]


def test_the_main_entity_of_a_device_is_level_one(
    hass: HomeAssistant, table: Domains
) -> None:
    """The entity that carries the name of its device; the others come after."""
    lounge = add_area(hass, "Salon")
    lamp = add_device(hass, "Plafonnier", area_id=lounge)
    add_entity(hass, "light.ceiling", device=lamp, has_entity_name=True)
    add_entity(
        hass, "switch.ceiling_night", device=lamp, has_entity_name=True, name="Night"
    )
    add_entity(
        hass, "select.ceiling_mode", device=lamp, has_entity_name=True, name="Mode"
    )

    entities = _entities(hass, table)

    assert entities["light.ceiling"] == {
        "entity_id": "light.ceiling",
        "name": "Plafonnier",
        "area_id": lounge,
        "device_id": lamp.id,
        "device_name": "Plafonnier",
        "level": 1,
        "why": None,
        "added": entities["light.ceiling"]["added"],
        "platform": "test",
        "device_class": None,
        "labels": [],
    }
    assert entities["switch.ceiling_night"]["level"] == 2
    assert entities["switch.ceiling_night"]["why"] == "secondary"
    assert entities["switch.ceiling_night"]["name"] == "Plafonnier Night"
    # A domain that is added by hand stays so, whatever its device.
    assert entities["select.ceiling_mode"]["why"] == "hand"


def test_a_device_without_a_nameless_entity_falls_back_on_the_domains(
    hass: HomeAssistant, table: Domains
) -> None:
    """The first domain of the table, then the identifier."""
    dock = add_device(hass, "Dock")
    add_entity(hass, "switch.dock_charge", device=dock, has_entity_name=True, name="A")
    add_entity(hass, "light.dock_b", device=dock, has_entity_name=True, name="B")
    add_entity(hass, "light.dock_a", device=dock, has_entity_name=True, name="C")

    assert _levels(hass, table) == {
        "switch.dock_charge": (2, "secondary"),
        "light.dock_b": (2, "secondary"),
        "light.dock_a": (1, None),
    }


def test_an_entity_named_by_its_device_wins_over_the_domain_order(
    hass: HomeAssistant, table: Domains
) -> None:
    """The convention of Home Assistant: no name of its own, the main feature."""
    plug = add_device(hass, "Prise TV")
    add_entity(hass, "light.plug_led", device=plug, has_entity_name=True, name="Led")
    add_entity(hass, "switch.plug", device=plug, has_entity_name=True)

    assert _levels(hass, table) == {
        "light.plug_led": (2, "secondary"),
        "switch.plug": (1, None),
    }


def test_the_name_of_an_entity_that_is_not_named_by_its_device(
    hass: HomeAssistant, table: Domains
) -> None:
    """An integration that does not follow the convention keeps its full name."""
    add_entity(hass, "light.shelf", name="Etagère")

    assert _entities(hass, table)["light.shelf"]["name"] == "Etagère"


def test_what_the_registry_sets_aside(hass: HomeAssistant, table: Domains) -> None:
    """Hidden and configuration go to level two, the rest never comes."""
    add_entity(hass, "light.visible")
    add_entity(hass, "light.hidden", hidden=True)
    add_entity(hass, "select.setting", category=EntityCategory.CONFIG)
    add_entity(hass, "switch.setting", category=EntityCategory.CONFIG)
    add_entity(hass, "switch.diagnostic", category=EntityCategory.DIAGNOSTIC)
    add_entity(hass, "light.off", disabled=True)
    add_entity(
        hass, "light.hidden_setting", hidden=True, category=EntityCategory.CONFIG
    )
    add_entity(
        hass, "light.hidden_diagnostic", hidden=True, category=EntityCategory.DIAGNOSTIC
    )

    assert _levels(hass, table) == {
        "light.visible": (1, None),
        "light.hidden": (2, "hidden"),
        "select.setting": (2, "config"),
        "switch.setting": (2, "config"),
        "light.hidden_setting": (2, "hidden"),
    }


def test_the_hidden_main_entity_gives_its_place_to_the_next(
    hass: HomeAssistant, table: Domains
) -> None:
    """A hidden entity is not a candidate: the device still has one at level one."""
    heater = add_device(hass, "Radiateur")
    add_entity(hass, "switch.heater", device=heater, has_entity_name=True, hidden=True)
    add_entity(hass, "climate.heater", device=heater, has_entity_name=True, name="Mode")

    assert _levels(hass, table) == {
        "switch.heater": (2, "hidden"),
        "climate.heater": (1, None),
    }


def test_domains_without_a_tile_never_come(hass: HomeAssistant, table: Domains) -> None:
    """`text`, `event` and `person` have no place at all."""
    add_entity(hass, "event.ring")
    add_entity(hass, "person.someone")
    add_entity(hass, "text.label")
    add_entity(hass, "light.lamp")

    assert set(_entities(hass, table)) == {"light.lamp"}


def test_scenes_and_actions_follow_their_room(
    hass: HomeAssistant, table: Domains
) -> None:
    """With a room, or the room of their device, level one; else by hand."""
    lounge = add_area(hass, "Salon")
    remote = add_device(hass, "Boîtier", area_id=lounge)
    add_entity(hass, "scene.evening", area_id=lounge, state="2026-12-22T09:00:00")
    add_entity(hass, "script.goodnight", state="off")
    add_entity(hass, "script.relax", device=remote, has_entity_name=True)
    add_entity(hass, "scene.hidden", area_id=lounge, hidden=True)

    assert _levels(hass, table) == {
        "scene.evening": (1, None),
        "script.goodnight": (2, "no_area"),
        "script.relax": (1, None),
        "scene.hidden": (2, "hidden"),
    }


def test_the_room_of_an_entity_is_its_own_or_its_devices(
    hass: HomeAssistant, table: Domains
) -> None:
    """Its own, else the device's, else the parent device's (A-34)."""
    hall = add_area(hass, "Entrée")
    study = add_area(hass, "Bureau")
    parent = add_device(hass, "Parent", area_id=hall)
    child = add_device(hass, "Enfant", parent=parent)
    add_entity(hass, "light.of_parent", device=parent, has_entity_name=True)
    add_entity(hass, "light.of_child", device=child, has_entity_name=True)
    add_entity(hass, "light.moved", device=parent, area_id=study, name="Moved")
    add_entity(hass, "light.nowhere")

    areas = {
        entity_id: entity["area_id"]
        for entity_id, entity in _entities(hass, table).items()
    }

    assert areas == {
        "light.of_parent": hall,
        "light.of_child": hall,
        "light.moved": study,
        "light.nowhere": None,
    }


def test_an_entity_without_a_registry_entry_follows_its_domain(
    hass: HomeAssistant, table: Domains
) -> None:
    """Written in a file, it has no room and no date of arrival."""
    hass.states.async_set("light.yaml_lamp", "off", {"friendly_name": "Lampe YAML"})
    hass.states.async_set("select.yaml_mode", "a")
    hass.states.async_set("scene.yaml_scene", "unknown")

    entities = _entities(hass, table)

    assert entities["light.yaml_lamp"] == {
        "entity_id": "light.yaml_lamp",
        "name": "Lampe YAML",
        "area_id": None,
        "device_id": None,
        "device_name": None,
        "level": 1,
        "why": None,
        "added": None,
        "platform": None,
        "device_class": None,
        "labels": [],
    }
    assert _levels(hass, table)["select.yaml_mode"] == (2, "hand")
    assert _levels(hass, table)["scene.yaml_scene"] == (2, "no_area")


def test_the_date_of_arrival_is_the_one_of_the_registry(
    hass: HomeAssistant, table: Domains
) -> None:
    """It feeds the "New" mark of the editor."""
    entry = add_entity(hass, "light.lamp")

    assert _entities(hass, table)["light.lamp"]["added"] == entry.created_at.isoformat()


@pytest.mark.parametrize("domain", sorted(domains.load()))
def test_every_domain_comes_as_its_sheet_says(
    hass: HomeAssistant, table: Domains, domain: str
) -> None:
    """Rule 7 for every domain: found with a device, by hand, or with a room."""
    room = add_area(hass, "Salon")
    add_entity(hass, f"{domain}.alone")
    add_entity(hass, f"{domain}.placed", area_id=room)
    find = table[domain]["find"]
    expected_alone, expected_placed = {
        "device": ((1, None), (1, None)),
        "hand": ((2, "hand"), (2, "hand")),
        "area": ((2, "no_area"), (1, None)),
    }[find]

    assert _levels(hass, table) == {
        f"{domain}.alone": expected_alone,
        f"{domain}.placed": expected_placed,
    }


@pytest.mark.parametrize(
    ("device_class", "slot"),
    [
        ("temperature", "temperature"),
        ("humidity", "humidity"),
        ("carbon_dioxide", "third"),
        ("power", "third"),
        ("illuminance", "third"),
    ],
)
def test_the_sensors_that_fit_the_header(
    hass: HomeAssistant, table: Domains, device_class: str, slot: str
) -> None:
    """Temperature and humidity, and a third measure among three."""
    room = add_area(hass, "Salon")
    add_entity(
        hass,
        "sensor.measure",
        area_id=room,
        device_class=device_class,
        state="21",
        name="Mesure",
    )

    assert catalog.async_snapshot(hass, table)["sensors"] == [
        {
            "entity_id": "sensor.measure",
            "name": "Mesure",
            "area_id": room,
            "slot": slot,
        }
    ]


def test_the_sensors_that_never_fit_the_header(
    hass: HomeAssistant, table: Domains
) -> None:
    """Battery, signal, problem, cumulated energy, diagnostics and hidden ones."""
    room = add_area(hass, "Salon")
    for object_id, device_class in (
        ("battery", "battery"),
        ("signal", "signal_strength"),
        ("energy", "energy"),
        ("voltage", "voltage"),
        ("none", None),
    ):
        add_entity(hass, f"sensor.{object_id}", area_id=room, device_class=device_class)
    add_entity(
        hass,
        "sensor.total",
        area_id=room,
        device_class="power",
        state_class="total_increasing",
    )
    add_entity(hass, "sensor.hidden", area_id=room, device_class="power", hidden=True)
    add_entity(
        hass,
        "sensor.internal",
        area_id=room,
        device_class="temperature",
        category=EntityCategory.DIAGNOSTIC,
    )
    add_entity(hass, "sensor.off", area_id=room, device_class="power", disabled=True)
    add_entity(
        hass,
        "binary_sensor.problem",
        area_id=room,
        device_class="problem",
        state="off",
    )

    assert catalog.async_snapshot(hass, table)["sensors"] == []


def test_a_sensor_in_a_file_is_read_from_its_state(
    hass: HomeAssistant, table: Domains
) -> None:
    """No registry entry: the class and the cumulated mark are in the state."""
    hass.states.async_set(
        "sensor.yaml_temperature", "20", {"device_class": "temperature"}
    )
    hass.states.async_set(
        "sensor.yaml_total",
        "20",
        {"device_class": "power", "state_class": "total"},
    )

    assert [
        (sensor["entity_id"], sensor["slot"], sensor["area_id"])
        for sensor in catalog.async_snapshot(hass, table)["sensors"]
    ] == [("sensor.yaml_temperature", "temperature", None)]


def test_a_renamed_room_is_found_again(hass: HomeAssistant, table: Domains) -> None:
    """The snapshot reads the registries as they are now."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.lamp", area_id=room)
    ar.async_get(hass).async_update(room, name="Séjour")

    assert catalog.async_snapshot(hass, table)["areas"] == [
        {"id": room, "name": "Séjour", "floor_id": None}
    ]


def test_the_floors_come_in_the_order_of_home_assistant(
    hass: HomeAssistant, table: Domains
) -> None:
    """The order the person chose, not the alphabet; each room says its floor."""
    ground = add_floor(hass, "Rez-de-chaussée")
    attic = add_floor(hass, "Combles")
    lounge = add_area(hass, "Salon", floor_id=ground)
    garden = add_area(hass, "Jardin")

    read = catalog.async_snapshot(hass, table)

    assert read["floors"] == [
        {"id": ground, "name": "Rez-de-chaussée"},
        {"id": attic, "name": "Combles"},
    ]
    assert read["areas"] == [
        {"id": garden, "name": "Jardin", "floor_id": None},
        {"id": lounge, "name": "Salon", "floor_id": ground},
    ]

    fr.async_get(hass).async_reorder([attic, ground])

    assert [f["id"] for f in catalog.async_snapshot(hass, table)["floors"]] == [
        attic,
        ground,
    ]


def test_the_labels_of_an_entity_and_of_its_device(
    hass: HomeAssistant, table: Domains
) -> None:
    """Both, once each, sorted; the labels are listed by name with their colour."""
    zone = add_label(hass, "Zone", "#ff0000")
    mood = add_label(hass, "Ambiance", "amber")
    plain = add_label(hass, "Veille")
    lamp = add_device(hass, "Lampe")
    dr.async_get(hass).async_update_device(lamp.id, labels={zone, mood})
    add_entity(hass, "light.lamp", device=lamp, has_entity_name=True)
    er.async_get(hass).async_update_entity("light.lamp", labels={mood, plain})
    add_entity(hass, "light.alone")

    read = catalog.async_snapshot(hass, table)

    assert read["labels"] == [
        {"id": mood, "name": "Ambiance", "color": "amber"},
        {"id": plain, "name": "Veille", "color": None},
        {"id": zone, "name": "Zone", "color": "#ff0000"},
    ]
    assert {e["entity_id"]: e["labels"] for e in read["entities"]} == {
        "light.alone": [],
        "light.lamp": sorted([mood, plain, zone]),
    }


def test_the_integrations_of_the_entities_sent(
    hass: HomeAssistant, table: Domains
) -> None:
    """Only those of a line of the list, by name; the identifier when not loaded."""
    entities = er.async_get(hass)
    add_entity(hass, "light.lamp")
    for platform, object_id in (("websocket_api", "a"), ("websocket_api", "b")):
        entry = entities.async_get_or_create("switch", platform, object_id)
        hass.states.async_set(entry.entity_id, "off")
    # A text has no line, so its integration is not listed.
    entities.async_get_or_create("text", "only_texts", "c")
    # A diagnostic entity is never sent.
    entities.async_get_or_create(
        "switch", "only_diagnostic", "d", entity_category=EntityCategory.DIAGNOSTIC
    )
    hass.states.async_set("light.yaml", "off")

    read = catalog.async_snapshot(hass, table)

    assert read["integrations"] == [
        {"domain": "test", "name": "test"},
        {"domain": "websocket_api", "name": "websocket_api"},
    ]
    assert {e["entity_id"]: e["platform"] for e in read["entities"]}[
        "light.yaml"
    ] is None


async def test_an_integration_that_is_loaded_is_called_by_its_name(
    hass: HomeAssistant, table: Domains
) -> None:
    """The name of its manifest."""
    integration = await async_get_integration(hass, "websocket_api")
    entry = er.async_get(hass).async_get_or_create("switch", "websocket_api", "a")
    hass.states.async_set(entry.entity_id, "off")

    assert catalog.async_snapshot(hass, table)["integrations"] == [
        {"domain": "websocket_api", "name": integration.name}
    ]


def test_the_class_of_a_device(hass: HomeAssistant, table: Domains) -> None:
    """The one set by the person, else of the integration, else of the state."""
    add_entity(hass, "cover.original", device_class="shutter")
    add_entity(hass, "cover.chosen", device_class="shutter")
    er.async_get(hass).async_update_entity("cover.chosen", device_class="garage")
    add_entity(hass, "cover.stated", attributes={"device_class": "gate"})
    add_entity(hass, "cover.bare")
    hass.states.async_set("switch.yaml", "off", {"device_class": "outlet"})

    assert {
        entity_id: entity["device_class"]
        for entity_id, entity in _entities(hass, table).items()
    } == {
        "cover.original": "shutter",
        "cover.chosen": "garage",
        "cover.stated": "gate",
        "cover.bare": None,
        "switch.yaml": "outlet",
    }


def test_readings_counters_and_updates_are_added_by_hand(
    hass: HomeAssistant, table: Domains
) -> None:
    """A sensor, a detector, a counter, an update: found, never placed by itself."""
    room = add_area(hass, "Salon")
    device = add_device(hass, "Station", area_id=room)
    add_entity(hass, "sensor.temperature", device=device, device_class="temperature")
    add_entity(hass, "binary_sensor.window", device=device, device_class="window")
    add_entity(hass, "counter.coffees", area_id=room)
    add_entity(
        hass,
        "update.firmware",
        device=device,
        category=EntityCategory.CONFIG,
    )
    add_entity(hass, "sensor.signal", device=device, category=EntityCategory.DIAGNOSTIC)

    snapshot = catalog.async_snapshot(hass, table)

    assert {
        entity["entity_id"]: (entity["level"], entity["why"])
        for entity in snapshot["entities"]
    } == {
        "binary_sensor.window": (2, "hand"),
        "counter.coffees": (2, "hand"),
        "sensor.temperature": (2, "hand"),
        "update.firmware": (2, "config"),
    }
    # The header still takes its measures from the sensors.
    assert [one["entity_id"] for one in snapshot["sensors"]] == ["sensor.temperature"]

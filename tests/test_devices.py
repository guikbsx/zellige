"""Test the screen as a device of Home Assistant, with its three entities (FR-053)."""

from copy import deepcopy
from typing import Any
from unittest.mock import patch

from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity import Entity
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige.const import DOMAIN

from .helpers import Session, setup_entry
from .screens import LAYOUT_KEY, document, screen

# The three entities of a screen: key, platform.
ENTITIES = {
    "brightness": "number",
    "asleep": "binary_sensor",
    "page": "sensor",
}

NEW_SCREEN: dict[str, Any] = {
    "name": "Cuisine",
    "area_id": None,
    "mode": "auto",
    "sleep_after": 60,
    "remind_lights": True,
    "header": {"temperature": None, "humidity": None, "third": None},
    "pages": [{"tiles": []}],
    "home": None,
}


@pytest.fixture
async def admin(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    static_dir: object,  # noqa: ARG001
) -> Session:
    """Return an administrator, on a Home Assistant where two screens exist."""
    await setup_entry(hass, config_entry)
    return Session(await hass_ws_client(hass))


@pytest.fixture(autouse=True)
def _two_screens(hass_storage: dict[str, Any]) -> None:
    """Start with a screen in the living room and one in the kitchen."""
    hass_storage[LAYOUT_KEY] = document(screen("living", None), screen("kitchen", None))


def _device(hass: HomeAssistant, screen_id: str) -> dr.DeviceEntry | None:
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    return dr.async_get(hass).async_get_device_by_identifier(
        (DOMAIN, screen_id), entry.entry_id
    )


def _entries(hass: HomeAssistant, screen_id: str) -> dict[str, er.RegistryEntry]:
    """Return the entities of the device of a screen, by translation key."""
    device = _device(hass, screen_id)
    assert device is not None
    return {
        entry.translation_key: entry
        for entry in er.async_entries_for_device(
            er.async_get(hass), device.id, include_disabled_entities=True
        )
        if entry.translation_key
    }


def _everything(hass: HomeAssistant) -> tuple[list[str], list[str]]:
    """Return the devices and the entities that Zellige has in the registries."""
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    devices = [
        device.name or ""
        for device in dr.async_entries_for_config_entry(
            dr.async_get(hass), entry.entry_id
        )
    ]
    entities = [
        one.entity_id
        for one in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id)
    ]
    return sorted(devices), sorted(entities)


async def test_each_screen_is_a_device_of_a_service(
    hass: HomeAssistant, admin: Session
) -> None:
    """Identified by its screen, never by its name, and not a physical object."""
    del admin
    living = _device(hass, "living")
    assert living is not None
    assert living.identifiers == {(DOMAIN, "living")}
    assert living.entry_type is dr.DeviceEntryType.SERVICE
    assert living.name == "Screen Living"
    assert living.manufacturer == "Zellige Dashboard"
    assert living.configuration_url == "homeassistant://zellige"
    assert hass.config_entries.async_entries(DOMAIN)[0].entry_id == (
        living.config_entry_id
    )
    assert _everything(hass)[0] == ["Screen Kitchen", "Screen Living"]


async def test_each_device_has_the_three_entities(
    hass: HomeAssistant, admin: Session
) -> None:
    """One for each of the three platforms, named by their translation key."""
    del admin
    entries = _entries(hass, "living")

    assert set(entries) == set(ENTITIES)
    for key, platform in ENTITIES.items():
        entry = entries[key]
        assert entry.domain == platform
        assert entry.platform == DOMAIN
        assert entry.unique_id == f"living_{key}"
        assert entry.has_entity_name
        # The name comes from the translation: it is not written in the code.
        assert entry.original_name in {"Brightness", "Sleep", "Page shown"}
        assert entry.entity_category is None
        assert not entry.disabled
        assert hass.states.get(entry.entity_id) is not None


async def test_the_friendly_names_put_the_device_first(
    hass: HomeAssistant, admin: Session
) -> None:
    """« Screen Living Brightness », as the device page and the lists show it."""
    del admin
    names = {
        key: hass.states.get(entry.entity_id).attributes["friendly_name"]  # type: ignore[union-attr]
        for key, entry in _entries(hass, "living").items()
    }

    assert names == {
        "brightness": "Screen Living Brightness",
        "asleep": "Screen Living Sleep",
        "page": "Screen Living Page shown",
    }


async def test_the_unique_id_is_the_screen_and_the_key(
    hass: HomeAssistant, admin: Session
) -> None:
    """Two screens never share one, and neither the domain nor the platform is in it."""
    del admin
    unique_ids = [
        entry.unique_id
        for screen_id in ("living", "kitchen")
        for entry in _entries(hass, screen_id).values()
    ]

    assert len(set(unique_ids)) == 6
    assert all(
        not unique_id.startswith((f"{DOMAIN}_", "sensor_", "number_"))
        for unique_id in unique_ids
    )


async def test_the_names_are_in_the_language_of_home_assistant(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: object,  # noqa: ARG001
) -> None:
    """The device and its entities, in French, as the editor says them."""
    hass.config.language = "fr"
    await setup_entry(hass, config_entry)

    assert _device(hass, "living").name == "Écran Living"  # type: ignore[union-attr]
    assert {
        key: entry.original_name for key, entry in _entries(hass, "living").items()
    } == {
        "brightness": "Luminosité",
        "asleep": "Veille",
        "page": "Page affichée",
    }


async def test_a_zellige_that_has_no_screen_has_nothing(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
) -> None:
    """Without a screen: no device, no entity, no state."""
    hass_storage[LAYOUT_KEY] = document()
    await setup_entry(hass, config_entry)

    assert _everything(hass) == ([], [])
    assert not [s for s in hass.states.async_all() if "zellige" in s.entity_id]
    assert config_entry.state is ConfigEntryState.LOADED


async def test_a_zellige_that_has_never_had_a_file_has_nothing(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
) -> None:
    """The very first start."""
    del hass_storage[LAYOUT_KEY]
    await setup_entry(hass, config_entry)

    assert _everything(hass) == ([], [])


async def test_renaming_the_screen_renames_the_device(
    hass: HomeAssistant, admin: Session
) -> None:
    """The entities keep their identifiers: what an automation calls them stays."""
    before = {key: e.entity_id for key, e in _entries(hass, "living").items()}
    device_id = _device(hass, "living").id  # type: ignore[union-attr]
    saved = deepcopy(screen("living", None))
    saved["name"] = "Sejour"

    assert (await admin.call("screens/save", base_rev=1, screen=saved))["success"]
    await hass.async_block_till_done()

    renamed = _device(hass, "living")
    assert renamed is not None
    assert renamed.id == device_id
    assert renamed.name == "Screen Sejour"
    assert {key: e.entity_id for key, e in _entries(hass, "living").items()} == before
    assert (
        hass.states.get(before["brightness"]).attributes["friendly_name"]  # type: ignore[union-attr]
        == "Screen Sejour Brightness"
    )


async def test_a_name_the_person_gave_is_kept(
    hass: HomeAssistant, admin: Session
) -> None:
    """Renaming a screen only changes the name Zellige gave."""
    device = _device(hass, "living")
    assert device is not None
    dr.async_get(hass).async_update_device(device.id, name_by_user="Hall")
    saved = deepcopy(screen("living", None))
    saved["name"] = "Sejour"

    assert (await admin.call("screens/save", base_rev=1, screen=saved))["success"]
    await hass.async_block_till_done()

    renamed = _device(hass, "living")
    assert renamed is not None
    assert renamed.name == "Screen Sejour"
    assert renamed.name_by_user == "Hall"


async def test_saving_a_screen_without_a_new_name_writes_nothing_to_the_device(
    hass: HomeAssistant, admin: Session
) -> None:
    """A tile moved on the screen is no business of the device registry."""
    modified = _device(hass, "living").modified_at  # type: ignore[union-attr]
    saved = deepcopy(screen("living", None))
    saved["sleep_after"] = 300

    assert (await admin.call("screens/save", base_rev=1, screen=saved))["success"]
    await hass.async_block_till_done()

    assert _device(hass, "living").modified_at == modified  # type: ignore[union-attr]


async def test_deleting_the_screen_removes_the_device_and_its_entities(
    hass: HomeAssistant, admin: Session
) -> None:
    """From the registries and from the states; the other screen is untouched."""
    gone = [entry.entity_id for entry in _entries(hass, "living").values()]

    assert (await admin.call("screens/delete", screen_id="living", base_rev=1))[
        "success"
    ]
    await hass.async_block_till_done()

    assert _device(hass, "living") is None
    devices, entities = _everything(hass)
    assert devices == ["Screen Kitchen"]
    assert len(entities) == 3
    assert all(hass.states.get(entity_id) is None for entity_id in gone)


async def test_a_screen_created_later_has_its_device_without_a_reload(
    hass: HomeAssistant, admin: Session, config_entry: MockConfigEntry
) -> None:
    """The new device and its three entities are there, the entry is not reloaded."""
    created = await admin.call("screens/create", screen=NEW_SCREEN)
    await hass.async_block_till_done()

    assert created["result"]["id"] == "cuisine"
    assert config_entry.state is ConfigEntryState.LOADED
    assert _device(hass, "cuisine") is not None
    assert set(_entries(hass, "cuisine")) == set(ENTITIES)
    assert all(
        hass.states.get(entry.entity_id) is not None
        for entry in _entries(hass, "cuisine").values()
    )
    assert len(_everything(hass)[1]) == 9


async def test_a_screen_deleted_then_created_again_has_a_device_again(
    hass: HomeAssistant, admin: Session
) -> None:
    """The device that came back is a new one, with its entities."""
    assert (await admin.call("screens/delete", screen_id="living", base_rev=1))[
        "success"
    ]
    await hass.async_block_till_done()
    created = await admin.call(
        "screens/create", screen={**NEW_SCREEN, "name": "Living"}
    )
    await hass.async_block_till_done()

    assert created["result"]["id"] == "living"
    assert set(_entries(hass, "living")) == set(ENTITIES)
    assert len(_everything(hass)[1]) == 6


async def test_the_command_of_the_tools_replaces_the_devices_with_the_screens(
    hass: HomeAssistant, admin: Session
) -> None:
    """`layout/save` rewrites the whole document: devices follow, in both ways."""
    replaced = document(screen("kitchen", None), screen("attic", None))["data"]

    assert (await admin.call("layout/save", layout=replaced))["success"]
    await hass.async_block_till_done()

    assert _device(hass, "living") is None
    assert _device(hass, "kitchen") is not None
    assert _device(hass, "attic") is not None
    assert _everything(hass)[0] == ["Screen Attic", "Screen Kitchen"]


async def test_a_device_whose_screen_is_gone_is_removed_at_start(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: object,  # noqa: ARG001
) -> None:
    """A screen that left the file while Home Assistant was stopped (stale-devices)."""
    config_entry.add_to_hass(hass)
    stale = dr.async_get(hass).async_get_or_create(
        config_entry_id=config_entry.entry_id,
        identifiers={(DOMAIN, "attic")},
        name="Screen Attic",
    )
    stale_entity = er.async_get(hass).async_get_or_create(
        "sensor",
        DOMAIN,
        "attic_page",
        config_entry=config_entry,
        device_id=stale.id,
    )

    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    assert _device(hass, "attic") is None
    assert er.async_get(hass).async_get(stale_entity.entity_id) is None
    assert _everything(hass)[0] == ["Screen Kitchen", "Screen Living"]


async def test_a_device_of_another_integration_is_never_touched(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: object,  # noqa: ARG001
) -> None:
    """Only the devices of Zellige are looked at."""
    other = MockConfigEntry(domain="other")
    other.add_to_hass(hass)
    foreign = dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("other", "living")}, name="Hi"
    )

    await setup_entry(hass, config_entry)

    assert dr.async_get(hass).async_get(foreign.id) is not None


async def test_reloading_keeps_the_same_devices_and_entities(
    hass: HomeAssistant,
    admin: Session,
    config_entry: MockConfigEntry,
) -> None:
    """Identifiers, entity identifiers and names do not move; nothing is added twice."""
    del admin
    before = (_everything(hass), _device(hass, "living").id)  # type: ignore[union-attr]

    for _ in range(3):
        assert await hass.config_entries.async_reload(config_entry.entry_id)
        await hass.async_block_till_done()

    assert config_entry.state is ConfigEntryState.LOADED
    assert (_everything(hass), _device(hass, "living").id) == before  # type: ignore[union-attr]


async def test_unloading_takes_the_entities_down_and_keeps_the_registries(
    hass: HomeAssistant, admin: Session, config_entry: MockConfigEntry
) -> None:
    """The platforms unload with the entry; the states say `unavailable`."""
    del admin
    entity_ids = [entry.entity_id for entry in _entries(hass, "living").values()]

    assert await hass.config_entries.async_unload(config_entry.entry_id)
    await hass.async_block_till_done()

    assert config_entry.state is ConfigEntryState.NOT_LOADED
    assert [hass.states.get(entity_id).state for entity_id in entity_ids] == [  # type: ignore[union-attr]
        STATE_UNAVAILABLE
    ] * 3
    assert len(_everything(hass)[1]) == 6


async def test_removing_zellige_removes_every_device_and_entity(
    hass: HomeAssistant, admin: Session, config_entry: MockConfigEntry
) -> None:
    """Home Assistant clears the registries of an entry that is removed."""
    del admin
    entry_id = config_entry.entry_id

    assert await hass.config_entries.async_remove(entry_id)
    await hass.async_block_till_done()

    assert not dr.async_entries_for_config_entry(dr.async_get(hass), entry_id)
    assert not er.async_entries_for_config_entry(er.async_get(hass), entry_id)


async def test_changing_an_entity_id_does_it_in_place(
    hass: HomeAssistant, admin: Session
) -> None:
    """The entity stays loaded when its identifier changes: nothing is rebuilt."""
    del admin
    registry = er.async_get(hass)
    entries = _entries(hass, "living")
    removed: list[str] = []
    original = Entity.async_remove

    async def watch(self: Entity, *, force_remove: bool = False) -> None:
        removed.append(str(self.entity_id))
        await original(self, force_remove=force_remove)

    with patch.object(Entity, "async_remove", watch):
        for key, entry in entries.items():
            registry.async_update_entity(
                entry.entity_id, new_entity_id=f"{ENTITIES[key]}.living_wall_{key}"
            )
        await hass.async_block_till_done()

    assert removed == []
    for key, platform in ENTITIES.items():
        assert hass.states.get(f"{platform}.living_wall_{key}") is not None
    assert hass.states.get(entries["page"].entity_id) is None

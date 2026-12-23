"""Build rooms, devices and entities in the registries of Home Assistant."""

from typing import Any

from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers import label_registry as lr
from pytest_homeassistant.common import MockConfigEntry

OWNER = "test"


def _owner(hass: HomeAssistant) -> MockConfigEntry:
    """Return the entry of the invented integration the devices belong to."""
    entries = hass.config_entries.async_entries(OWNER)
    if entries:
        return entries[0]
    entry = MockConfigEntry(domain=OWNER)
    entry.add_to_hass(hass)
    return entry


def add_area(hass: HomeAssistant, name: str, *, floor_id: str | None = None) -> str:
    """Create a room, on a floor or not, and return its id."""
    return ar.async_get(hass).async_create(name, floor_id=floor_id).id


def add_floor(hass: HomeAssistant, name: str) -> str:
    """Create a floor and return its id."""
    return fr.async_get(hass).async_create(name).floor_id


def add_label(hass: HomeAssistant, name: str, color: str | None = None) -> str:
    """Create a label and return its id."""
    return lr.async_get(hass).async_create(name, color=color).label_id


def add_device(
    hass: HomeAssistant,
    name: str,
    *,
    area_id: str | None = None,
    parent: dr.DeviceEntry | None = None,
) -> dr.DeviceEntry:
    """Create a device, in a room, or as the child of another device."""
    devices = dr.async_get(hass)
    entry = _owner(hass)
    if parent is not None:
        device = devices.async_get_or_create_child(
            config_entry_id=entry.entry_id,
            identifiers={(OWNER, name)},
            name=name,
            parent_device_id=parent.id,
        )
    else:
        device = devices.async_get_or_create(
            config_entry_id=entry.entry_id, identifiers={(OWNER, name)}, name=name
        )
    if area_id is not None:
        device = devices.async_update_device(device.id, area_id=area_id)
    return device


def add_entity(  # noqa: PLR0913 -- one call says everything about an entity
    hass: HomeAssistant,
    entity_id: str,
    *,
    device: dr.DeviceEntry | None = None,
    area_id: str | None = None,
    name: str | None = None,
    has_entity_name: bool = False,
    state: str | None = "off",
    attributes: dict[str, Any] | None = None,
    category: EntityCategory | None = None,
    hidden: bool = False,
    disabled: bool = False,
    device_class: str | None = None,
    state_class: str | None = None,
) -> er.RegistryEntry:
    """Create an entity in the registry, with a state unless it is disabled."""
    domain, object_id = entity_id.split(".")
    entities = er.async_get(hass)
    entry = entities.async_get_or_create(
        domain,
        OWNER,
        entity_id,
        suggested_object_id=object_id,
        config_entry=_owner(hass),
        device_id=device.id if device else None,
        entity_category=category,
        has_entity_name=has_entity_name,
        original_device_class=device_class,
        original_name=name,
        capabilities={"state_class": state_class} if state_class else None,
        hidden_by=er.RegistryEntryHider.USER if hidden else None,
        disabled_by=er.RegistryEntryDisabler.USER if disabled else None,
    )
    if area_id is not None:
        entry = entities.async_update_entity(entry.entity_id, area_id=area_id)
    if state is not None and not disabled:
        hass.states.async_set(entry.entity_id, state, attributes)
    return entry

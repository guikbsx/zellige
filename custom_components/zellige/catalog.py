"""What the editor may propose, read in the registries of Home Assistant.

Rule 7 of docs/produit/domaines.md sorts every entity in one of three levels:
generated from a room (1), added by hand (2), never proposed (3, left out here).
The browser never reads the registries itself (research.md, R9): the same rule
serves the list, the proposal and the suggestions.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Final, TypedDict

from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant, State, callback, split_entity_id
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers import label_registry as lr
from homeassistant.loader import IntegrationNotLoaded, async_get_loaded_integration

from .domains import Domains
from .rooms import area_id_of

SENSOR = "sensor"
# The measures that may fill the header, and the place each one takes.
HEADER_SLOTS: Final = {
    "temperature": "temperature",
    "humidity": "humidity",
    "carbon_dioxide": "third",
    "power": "third",
    "illuminance": "third",
}
# A sensor that adds up, as the energy of a meter does, is no measure of the room.
CUMULATIVE: Final = frozenset({"total", "total_increasing"})


class Area(TypedDict):
    """A room, and the floor it is on."""

    id: str
    name: str
    floor_id: str | None


class Floor(TypedDict):
    """A floor of the house."""

    id: str
    name: str


class Label(TypedDict):
    """A label, and its colour: a name of the theme, a code, or none."""

    id: str
    name: str
    color: str | None


class Integration(TypedDict):
    """An integration that provides some of the entities."""

    domain: str
    name: str


class Entity(TypedDict):
    """An entity that has a tile, and the level it is proposed at."""

    entity_id: str
    name: str
    area_id: str | None
    device_id: str | None
    device_name: str | None
    # 1: generated from a room; 2: added by hand.
    level: int
    # For level 2: hidden, config, hand, secondary or no_area.
    why: str | None
    # When it entered the registry; None for an entity written in a file.
    added: str | None
    # The integration that provides it; None without a registry entry.
    platform: str | None
    device_class: str | None
    # Its own labels and those of its device, sorted.
    labels: list[str]


class Sensor(TypedDict):
    """A measure that may fill a place of the header."""

    entity_id: str
    name: str
    area_id: str | None
    slot: str


class Catalog(TypedDict):
    """Everything the editor may propose."""

    areas: list[Area]
    floors: list[Floor]
    labels: list[Label]
    integrations: list[Integration]
    entities: list[Entity]
    sensors: list[Sensor]


@dataclass(frozen=True)
class _Item:
    """An entity as the catalog reads it, in the registry or only as a state."""

    entity_id: str
    domain: str
    entry: er.RegistryEntry | None
    state: State | None
    area_id: str | None
    device: dr.DeviceEntry | None

    @property
    def category(self) -> EntityCategory | None:
        return self.entry.entity_category if self.entry else None

    @property
    def hidden(self) -> bool:
        return self.entry.hidden if self.entry else False

    @property
    def named_by_its_device(self) -> bool:
        """Say if it has no name of its own: it is the main feature of its device."""
        return bool(
            self.entry and self.entry.has_entity_name and not self.entry.original_name
        )

    def attribute(self, key: str) -> object:
        return self.state.attributes.get(key) if self.state else None

    @property
    def device_class(self) -> str | None:
        """The one the person chose, else of the integration, else of the state."""
        entry = self.entry
        value = (
            entry and (entry.device_class or entry.original_device_class)
        ) or self.attribute("device_class")
        return value if isinstance(value, str) else None

    @property
    def labels(self) -> list[str]:
        own = self.entry.labels if self.entry else set()
        of_device = self.device.labels if self.device else set()
        return sorted(own | of_device)


@callback
def _items(hass: HomeAssistant, domains: Iterable[str]) -> list[_Item]:
    """Read the entities of these domains: the registry first, then bare states."""
    wanted = frozenset(domains)
    entities = er.async_get(hass)
    devices = dr.async_get(hass)
    items: list[_Item] = []
    for entry in entities.entities.values():
        # A disabled entity has no state and is never proposed (level 3).
        if entry.domain not in wanted or entry.disabled:
            continue
        device = devices.async_get(entry.device_id) if entry.device_id else None
        items.append(
            _Item(
                entry.entity_id,
                entry.domain,
                entry,
                hass.states.get(entry.entity_id),
                area_id_of(hass, entry),
                device,
            )
        )
    items.extend(
        _Item(state.entity_id, state.domain, None, state, None, None)
        for state in hass.states.async_all(wanted)
        if entities.async_get(state.entity_id) is None
    )
    return items


def _name(hass: HomeAssistant, item: _Item) -> str:
    if item.entry:
        # What the state will call it once there is one.
        name = er.async_get_legacy_friendly_name(hass, item.entry)
    else:
        name = item.state.name if item.state else ""
    return name or split_entity_id(item.entity_id)[1]


def _mains(items: Iterable[_Item], domains: Domains) -> set[str]:
    """Pick the main entity of each device among those level 1 may take.

    The one that carries the name of its device, else the first domain of the
    table, then the first identifier.
    """
    order = {domain: index for index, domain in enumerate(domains)}
    best: dict[str, _Item] = {}
    for item in items:
        if (
            item.device is None
            or item.hidden
            or item.category is not None
            or domains[item.domain]["find"] != "device"
        ):
            continue
        known = best.get(item.device.id)
        if known is None or _rank(item, order) < _rank(known, order):
            best[item.device.id] = item
    return {item.entity_id for item in best.values()}


def _rank(item: _Item, order: dict[str, int]) -> tuple[bool, int, str]:
    return not item.named_by_its_device, order[item.domain], item.entity_id


def _level(item: _Item, domains: Domains, mains: set[str]) -> tuple[int, str | None]:
    """Return the level of an entity, and why it is not the first.

    Never called for a diagnostic entity: it is level 3, left out.
    """
    if item.hidden:
        return 2, "hidden"
    if item.category is not None:
        return 2, "config"
    find = domains[item.domain]["find"]
    if find == "hand":
        return 2, "hand"
    if find == "area":
        return (1, None) if item.area_id else (2, "no_area")
    if item.device is None or item.entity_id in mains:
        return 1, None
    return 2, "secondary"


def _slot(item: _Item) -> str | None:
    """Return the place of the header a sensor may fill, or None."""
    device_class = item.device_class
    state_class = item.attribute("state_class")
    if item.entry:
        state_class = (item.entry.capabilities or {}).get("state_class") or state_class
    if (
        item.hidden
        or item.category is not None
        or state_class in CUMULATIVE
        or device_class is None
    ):
        return None
    return HEADER_SLOTS.get(device_class)


def _integration_name(hass: HomeAssistant, domain: str) -> str:
    try:
        return async_get_loaded_integration(hass, domain).name
    except IntegrationNotLoaded:
        return domain


@callback
def async_snapshot(hass: HomeAssistant, domains: Domains) -> Catalog:
    """Read the registries and the states, in a fixed order."""
    items = _items(hass, [*domains, SENSOR])
    tiles = [item for item in items if item.domain in domains]
    mains = _mains(tiles, domains)
    entities: list[Entity] = []
    for item in tiles:
        if item.category is EntityCategory.DIAGNOSTIC:
            continue
        level, why = _level(item, domains, mains)
        entities.append(
            {
                "entity_id": item.entity_id,
                "name": _name(hass, item),
                "area_id": item.area_id,
                "device_id": item.device.id if item.device else None,
                "device_name": (item.device.name_by_user or item.device.name)
                if item.device
                else None,
                "level": level,
                "why": why,
                "added": item.entry.created_at.isoformat() if item.entry else None,
                "platform": item.entry.platform if item.entry else None,
                "device_class": item.device_class,
                "labels": item.labels,
            }
        )
    sensors: list[Sensor] = [
        {
            "entity_id": item.entity_id,
            "name": _name(hass, item),
            "area_id": item.area_id,
            "slot": slot,
        }
        for item in items
        if item.domain == SENSOR and (slot := _slot(item))
    ]
    platforms = {entity["platform"] for entity in entities}
    return {
        "areas": sorted(
            (
                {"id": area.id, "name": area.name, "floor_id": area.floor_id}
                for area in ar.async_get(hass).async_list_areas()
            ),
            key=lambda area: (area["name"].casefold(), area["id"]),
        ),
        # The order of the registry is the one the person chose.
        "floors": [
            {"id": floor.floor_id, "name": floor.name}
            for floor in fr.async_get(hass).async_list_floors()
        ],
        "labels": sorted(
            (
                {"id": label.label_id, "name": label.name, "color": label.color}
                for label in lr.async_get(hass).async_list_labels()
            ),
            key=lambda label: (label["name"].casefold(), label["id"]),
        ),
        "integrations": sorted(
            (
                {"domain": domain, "name": _integration_name(hass, domain)}
                for domain in platforms
                if domain is not None
            ),
            key=lambda one: (one["name"].casefold(), one["domain"]),
        ),
        "entities": sorted(entities, key=lambda entity: entity["entity_id"]),
        "sensors": sorted(sensors, key=lambda sensor: sensor["entity_id"]),
    }

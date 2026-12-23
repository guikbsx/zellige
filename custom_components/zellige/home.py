"""The generated "Home" screen (specs/006, FR-021): by room, what is used.

Nothing is stored: it is composed from the registries, the states and, for the
devices that are not of the core kinds, the history. The order comes from the kind
and the name of a device only, so that nothing moves because the usage did
(constitution II).
"""

from collections.abc import Callable, Collection
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final, TypedDict

from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.core import HomeAssistant, split_entity_id
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey

from . import catalog, usage
from .catalog import Entity, Sensor
from .const import DOMAIN
from .domains import Domains
from .text import fold

# Shown in every room that has them; the others only when they are used.
CORE: Final = frozenset({"climate", "cover", "light", "lock", "media_player"})
# How many of the others a room shows at most.
EXTRAS: Final = 4
ORDER: Final = (
    "light",
    "switch",
    "fan",
    "climate",
    "water_heater",
    "humidifier",
    "cover",
    "media_player",
    "lock",
    "valve",
    "vacuum",
    "lawn_mower",
)
# Drawn as a small tile; the others as a wide one, which says their state.
SMALL: Final = frozenset({"fan", "light", "switch"})
# The history is read again after this long, or sooner when it could not be read.
USAGE_FOR: Final = timedelta(days=1)
RETRY_AFTER: Final = timedelta(minutes=10)


class HomeDevice(TypedDict):
    """A device of a room, and the size it is drawn at."""

    entity_id: str
    size: str


class HomeRoom(TypedDict):
    """A room of the "Home" screen."""

    area_id: str
    name: str
    temperature: str | None
    # Left out of the "Home" screen; it can still be opened.
    hidden: bool
    devices: list[HomeDevice]


class Composed(TypedDict):
    """What `zellige/home/subscribe` sends."""

    rooms: list[HomeRoom]


@dataclass(frozen=True)
class _Read:
    """The history of some devices, and until when it is believed."""

    until: datetime
    entity_ids: frozenset[str]
    usage: dict[str, usage.Usage]


_USAGE: HassKey[_Read] = HassKey(f"{DOMAIN}_home_usage")


async def _async_usage(
    hass: HomeAssistant, entity_ids: frozenset[str]
) -> dict[str, usage.Usage]:
    """Return how the devices were used, without reading the history at each change."""
    now = dt_util.utcnow()
    read = hass.data.get(_USAGE)
    if read and now < read.until and entity_ids <= read.entity_ids:
        return read.usage
    if not entity_ids:
        return {}
    report = await usage.async_read(hass, entity_ids)
    until = now + (RETRY_AFTER if report.history == "none" else USAGE_FOR)
    hass.data[_USAGE] = _Read(until, entity_ids, report.usage)
    return report.usage


def _domain(entity: Entity) -> str:
    return split_entity_id(entity["entity_id"])[0]


def _shown(entity: Entity) -> bool:
    """Say if a device entity may be in a room of the "Home" screen.

    The main entity of its device, as a proposal takes it (rule 7, level 1),
    and every other light the device drives: « All lights off » reaches them.
    A setting, a diagnostic or a hidden entity is neither.
    """
    if entity["level"] == 1:
        return True
    return entity["why"] == "secondary" and _domain(entity) == "light"


def _order(entity: Entity) -> tuple[int, str, str]:
    domain = _domain(entity)
    rank = ORDER.index(domain) if domain in ORDER else len(ORDER)
    return rank, fold(entity["name"]), entity["entity_id"]


def _recommended(here: list[Entity], used: dict[str, usage.Usage]) -> list[Entity]:
    """Return the core devices of a room and the others it uses most.

    A room with neither shows its first ones, so that it is not missing.
    """

    def gestures(entity: Entity) -> int:
        known = used.get(entity["entity_id"])
        return known.settings + known.toggles if known else 0

    ordered = sorted(here, key=_order)
    shown = [entity for entity in ordered if _domain(entity) in CORE]
    others = [e for e in ordered if _domain(e) not in CORE and gestures(e)]
    shown += sorted(others, key=lambda e: -gestures(e))[:EXTRAS]
    return sorted(shown, key=_order) if shown else ordered[:EXTRAS]


def _size(domains: Domains, entity: Entity) -> str:
    domain = _domain(entity)
    if domain in SMALL or "medium" not in domains[domain]["sizes"]:
        return "small"
    return "medium"


def _temperature(
    hass: HomeAssistant,
    area: ar.AreaEntry,
    sensors: list[Sensor],
    readable: Callable[[str], bool],
) -> str | None:
    """Take the sensor chosen for the room, else its first one by name."""
    chosen = area.temperature_entity_id
    if chosen and hass.states.get(chosen) and readable(chosen):
        return chosen
    found = sorted(
        (
            sensor
            for sensor in sensors
            if sensor["area_id"] == area.id
            and sensor["slot"] == "temperature"
            and readable(sensor["entity_id"])
        ),
        key=lambda sensor: (fold(sensor["name"]), sensor["entity_id"]),
    )
    return found[0]["entity_id"] if found else None


async def async_compose(
    hass: HomeAssistant, domains: Domains, user: User, hidden: Collection[str]
) -> Composed:
    """Compose the "Home" screen with what this account may read."""
    # As Home Assistant does for the states it hands out.
    everything = user.is_admin or user.permissions.access_all_entities(POLICY_READ)

    def readable(entity_id: str) -> bool:
        return everything or user.permissions.check_entity(entity_id, POLICY_READ)

    snapshot = catalog.async_snapshot(hass, domains)
    devices = [
        entity
        for entity in snapshot["entities"]
        if _shown(entity)
        and entity["area_id"]
        and domains[_domain(entity)]["find"] == "device"
        and readable(entity["entity_id"])
    ]
    used = await _async_usage(
        hass,
        frozenset(e["entity_id"] for e in devices if _domain(e) not in CORE),
    )
    rooms: list[HomeRoom] = []
    # The order of the rooms is the one the person gave them in Home Assistant.
    for area in ar.async_get(hass).async_list_areas():
        here = [entity for entity in devices if entity["area_id"] == area.id]
        if not here:
            continue
        rooms.append(
            {
                "area_id": area.id,
                "name": area.name,
                "temperature": _temperature(hass, area, snapshot["sensors"], readable),
                "hidden": area.id in hidden,
                "devices": [
                    {"entity_id": e["entity_id"], "size": _size(domains, e)}
                    for e in _recommended(here, used)
                ],
            }
        )
    return {"rooms": rooms}

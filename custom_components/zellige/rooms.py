"""What the wall shows of the rooms, so that it never reads a registry.

One block for the whole installation: the rooms, the lights to turn off, the
covers, players and locks, the openings, the safety sensors, the alarms, the
vacuums that clean by room, who is home, the weather, what may bring an event
to the bar and the sensors of the air.
"""

from collections.abc import Callable, Iterable
import logging
from typing import Final, TypedDict

from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components.event import EventDeviceClass
from homeassistant.components.vacuum import VacuumEntityFeature
from homeassistant.const import EntityCategory
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, State, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.event import (
    async_track_state_added_domain,
    async_track_state_removed_domain,
)

OPENINGS: Final = frozenset({"door", "window", "garage_door", "opening"})
SAFETY: Final = frozenset({"smoke", "gas", "carbon_monoxide", "moisture"})
# The measures of the air the header adds when out of the ordinary.
AIR: Final = frozenset({"humidity", "carbon_dioxide"})
# The domains listed as they are, and the name of each list.
LISTED: Final = {
    "cover": "covers",
    "light": "lights",
    "lock": "locks",
    "media_player": "players",
}
DOMAINS: Final = (
    "alarm_control_panel",
    "binary_sensor",
    "event",
    "person",
    "sensor",
    "timer",
    "vacuum",
    "weather",
    *LISTED,
)
# Registries change in bursts, at start-up above all.
COOLDOWN: Final = 0.5

_LOGGER = logging.getLogger(__name__)


class Area(TypedDict):
    """A room."""

    id: str
    name: str


class Placed(TypedDict):
    """An entity and the room it is in."""

    entity_id: str
    area_id: str | None


class Sensor(Placed):
    """A sensor and what it is for."""

    kind: str


class Cleaner(TypedDict):
    """A vacuum that cleans by room, and the rooms it knows."""

    entity_id: str
    area_ids: list[str]


class Rooms(TypedDict):
    """Everything the wall knows about the rooms."""

    areas: list[Area]
    lights: list[Placed]
    covers: list[Placed]
    players: list[Placed]
    locks: list[Placed]
    openings: list[Placed]
    safety: list[Sensor]
    alarms: list[Placed]
    cleaners: list[Cleaner]
    persons: list[str]
    weather: list[str]
    # The timers and the doorbells; the openings and detectors are listed above.
    events: list[Sensor]
    air: list[Sensor]


def area_id_of(hass: HomeAssistant, entry: er.RegistryEntry | None) -> str | None:
    """Return the room of an entity: its own, or else its device's."""
    if entry is None:
        return None
    if entry.area_id is not None or entry.device_id is None:
        return entry.area_id
    device = dr.async_get(hass).async_get(entry.device_id)
    return dr.async_get_effective_area_id(hass, device) if device else None


def _sort_binary_sensor(
    rooms: Rooms, state: State, placed: Placed, entry: er.RegistryEntry | None
) -> None:
    device_class = state.attributes.get("device_class")
    # A hidden smoke detector still raises the alarm.
    if device_class in SAFETY:
        rooms["safety"].append({**placed, "kind": device_class})
    elif device_class in OPENINGS and not (
        entry and (entry.hidden or entry.entity_category is EntityCategory.DIAGNOSTIC)
    ):
        rooms["openings"].append(placed)


def _sort_vacuum(rooms: Rooms, state: State, entry: er.RegistryEntry | None) -> None:
    """Keep a vacuum that can clean one room, with the rooms it is set up for."""
    features = state.attributes.get("supported_features", 0)
    if not (entry and features & VacuumEntityFeature.CLEAN_AREA):
        return
    # Where Home Assistant itself looks when the action `vacuum.clean_area` runs.
    mapping = (entry.options.get("vacuum") or {}).get("area_mapping") or {}
    if mapping:
        rooms["cleaners"].append(
            {"entity_id": state.entity_id, "area_ids": sorted(mapping)}
        )


def _sort_shown(
    rooms: Rooms, state: State, placed: Placed, entry: er.RegistryEntry | None
) -> None:
    """Keep a timer, a doorbell or a sensor of the air, unless hidden or a setting."""
    if entry and (entry.hidden or entry.entity_category):
        return
    device_class = state.attributes.get("device_class")
    if state.domain == "timer":
        rooms["events"].append({**placed, "kind": "timer"})
    elif state.domain == "event":
        if device_class == EventDeviceClass.DOORBELL:
            rooms["events"].append({**placed, "kind": "doorbell"})
    elif device_class in AIR:
        rooms["air"].append({**placed, "kind": device_class})


@callback
def async_snapshot(hass: HomeAssistant, user: User) -> Rooms:
    """Read the registries and the states this account may read."""
    entities = er.async_get(hass)
    # As Home Assistant does for the states it hands out.
    everything = user.is_admin or user.permissions.access_all_entities(POLICY_READ)
    rooms: Rooms = {
        "areas": [
            {"id": area.id, "name": area.name}
            for area in ar.async_get(hass).async_list_areas()
        ],
        "lights": [],
        "covers": [],
        "players": [],
        "locks": [],
        "openings": [],
        "safety": [],
        "alarms": [],
        "cleaners": [],
        "persons": [],
        "weather": [],
        "events": [],
        "air": [],
    }
    for state in sorted(
        hass.states.async_all(DOMAINS), key=lambda state: state.entity_id
    ):
        entity_id = state.entity_id
        if not (everything or user.permissions.check_entity(entity_id, POLICY_READ)):
            continue
        entry = entities.async_get(state.entity_id)
        placed: Placed = {
            "entity_id": state.entity_id,
            "area_id": area_id_of(hass, entry),
        }
        match state.domain:
            # FR-015: neither a setting of a device nor a hidden entity.
            case "cover" | "light" | "lock" | "media_player" if not (
                entry and (entry.hidden or entry.entity_category)
            ):
                rooms[LISTED[state.domain]].append(placed)
            case "binary_sensor":
                _sort_binary_sensor(rooms, state, placed, entry)
            case "alarm_control_panel":
                rooms["alarms"].append(placed)
            case "vacuum":
                _sort_vacuum(rooms, state, entry)
            case "person":
                rooms["persons"].append(state.entity_id)
            case "weather":
                rooms["weather"].append(state.entity_id)
            case "event" | "sensor" | "timer":
                _sort_shown(rooms, state, placed, entry)
    return rooms


@callback
def async_listen(
    hass: HomeAssistant,
    on_change: Callable[[], None],
    domains: Iterable[str] = DOMAINS,
    cooldown: float = COOLDOWN,
    events: Iterable[str] = (),
) -> CALLBACK_TYPE:
    """Call `on_change` when the snapshot may differ, until unsubscribed.

    The registries and the states of `domains` are what it watches; `events` adds
    others, such as those of the floors and the labels.
    """
    debouncer = Debouncer(
        hass, _LOGGER, cooldown=cooldown, immediate=False, function=callback(on_change)
    )
    watched = tuple(domains)

    @callback
    def changed(_event: Event) -> None:
        debouncer.async_schedule_call()

    unsubscribes = [
        hass.bus.async_listen(ar.EVENT_AREA_REGISTRY_UPDATED, changed),
        hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, changed),
        hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, changed),
        *(hass.bus.async_listen(event, changed) for event in events),
        async_track_state_added_domain(hass, watched, changed),
        async_track_state_removed_domain(hass, watched, changed),
    ]

    @callback
    def unsubscribe() -> None:
        debouncer.async_shutdown()
        for one in unsubscribes:
            one()

    return unsubscribe

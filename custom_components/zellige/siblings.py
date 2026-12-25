"""The entities beside one, on its device: what its full screen shows on more pages.

The wall never reads the registries itself: this says which entity is a setting of
the device, which is a measure, and which is one more light of a strip.
"""

from typing import Final, Literal, NotRequired, TypedDict

from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components.media_player import MediaPlayerEntityFeature
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant, callback, split_entity_id
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

type Group = Literal["settings", "info", "segment", "socket"]

# What is only read, whatever its category.
MEASURES: Final = frozenset({"binary_sensor", "sensor", "update"})
# What adjusts a device even when its integration gives it no category.
ADJUSTMENTS: Final = frozenset({"button", "number", "select", "switch"})


class Sibling(TypedDict):
    """An entity of the same device, its own name, and the page it goes on."""

    entity_id: str
    name: str
    group: Group
    main: NotRequired[bool]


def _group(entry: er.RegistryEntry, asked: str) -> Group | None:
    """Return where an entity goes beside one of the domain `asked`, or nowhere."""
    domain = entry.domain
    if domain == "update" or entry.entity_category is EntityCategory.DIAGNOSTIC:
        return "info"
    if entry.entity_category is EntityCategory.CONFIG:
        return "settings"
    if domain in MEASURES:
        return "info"
    if domain == "light":
        return "segment" if asked == "light" else None
    if domain not in ADJUSTMENTS:
        return None
    # The other switches of a switch are its other sockets, not its settings.
    return "socket" if domain == asked == "switch" else "settings"


class Player(TypedDict):
    """A player that can play together with the one asked."""

    entity_id: str
    name: str


@callback
def async_players(hass: HomeAssistant, user: User, entity_id: str) -> list[Player]:
    """Return the players of the same integration that can be grouped with this one.

    As Home Assistant's own dialog does; hidden and unreadable ones are left out.
    """

    def groups(one: str) -> bool:
        state = hass.states.get(one)
        return state is not None and bool(
            state.attributes.get("supported_features", 0)
            & MediaPlayerEntityFeature.GROUPING
        )

    registry = er.async_get(hass)
    entry = registry.async_get(entity_id)
    if entry is None or entry.domain != "media_player" or not groups(entity_id):
        return []
    found: list[Player] = []
    for other in registry.entities.values():
        if (
            other.domain != "media_player"
            or other.platform != entry.platform
            or other.id == entry.id
            or other.hidden
            or not groups(other.entity_id)
            or not (
                user.is_admin
                or user.permissions.check_entity(other.entity_id, POLICY_READ)
            )
        ):
            continue
        if state := hass.states.get(other.entity_id):
            found.append({"entity_id": other.entity_id, "name": state.name})
    return sorted(found, key=lambda one: one["name"].casefold())


def _own_name(name: str, device: dr.DeviceEntry | None) -> str:
    """Return `name` without the name of the device, which the screen already says."""
    if device is None:
        return name
    for said in (device.name_by_user, device.name):
        if said and name.casefold().startswith(f"{said} ".casefold()):
            rest = name[len(said) + 1 :].strip()
            if rest:
                return rest[0].upper() + rest[1:]
    return name


@callback
def async_of(hass: HomeAssistant, user: User, entity_id: str) -> list[Sibling] | None:
    """Return what else the device of `entity_id` has, None without such an entity.

    Disabled and hidden entities are left out, as are those the account may not read.
    """

    def readable(one: str) -> bool:
        return user.is_admin or user.permissions.check_entity(one, POLICY_READ)

    registry = er.async_get(hass)
    entry = registry.async_get(entity_id)
    if not readable(entity_id) or (
        entry is None and hass.states.get(entity_id) is None
    ):
        return None
    if entry is None or entry.device_id is None:
        return []
    asked = split_entity_id(entity_id)[0]
    device = dr.async_get(hass).async_get(entry.device_id)
    found: list[Sibling] = []
    for other in sorted(
        er.async_entries_for_device(registry, entry.device_id),
        key=lambda one: one.entity_id,
    ):
        if other.id == entry.id or other.hidden or not readable(other.entity_id):
            continue
        if group := _group(other, asked):
            state = hass.states.get(other.entity_id)
            name = other.name or other.original_name
            one: Sibling = {
                "entity_id": other.entity_id,
                "name": _own_name(
                    name or (state.name if state else other.entity_id), device
                ),
                "group": group,
            }
            # The switch of a plug, not one of its settings: it cuts the device.
            if other.domain == "switch" and other.entity_category is None:
                one["main"] = True
            found.append(one)
    return found

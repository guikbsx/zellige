"""The screen as a device of Home Assistant, with its three entities (FR-053, R21).

A device is the screen itself, identified by the id of the screen and never by its name.
It exists when its screen does: a screen made after the start has its device at once, a
screen that is gone takes its device and entities with it, and a screen that was renamed
renames its device.
"""

from collections.abc import Callable

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.entity import Entity
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_point_in_utc_time

from .const import DOMAIN, PANEL_URL_PATH
from .layout import Screen
from .memory import MEMORY, ONLINE_FOR, Shown
from .storage import SCREENS

# The three entities of a screen: their keys are in the translations and in the unique
# identifiers, and never change once published.
BRIGHTNESS = "brightness"
ASLEEP = "asleep"
PAGE = "page"


@callback
def device_info(screen: Screen) -> dr.DeviceInfo:
    """Describe the device of a screen: it is a service, not a physical object."""
    return dr.DeviceInfo(
        identifiers={(DOMAIN, screen["id"])},
        entry_type=dr.DeviceEntryType.SERVICE,
        manufacturer="Zellige Dashboard",
        # A link from the device page to the editor, inside Home Assistant.
        configuration_url=f"homeassistant://{PANEL_URL_PATH}",
        translation_key="screen",
        translation_placeholders={"name": screen["name"]},
    )


@callback
def async_track_screens(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
    build: Callable[[Screen], Entity],
) -> None:
    """Add the entities of the screens that exist, and of those that come later.

    A screen that is gone and comes back is new again: its entities were taken with its
    device.
    """
    screens = hass.data[SCREENS]
    known: set[str] = set()

    @callback
    def add() -> None:
        current = {screen["id"]: screen for screen in screens.layout["screens"]}
        known.intersection_update(current)
        new = [
            screen for screen_id, screen in current.items() if screen_id not in known
        ]
        known.update(screen["id"] for screen in new)
        if new:
            async_add_entities([build(screen) for screen in new])

    add()
    entry.async_on_unload(screens.async_listen(add))


@callback
def async_sync(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Make the devices what the screens say: take a stale one away, rename the others.

    Removing a device removes its entities (stale-devices). A name the person chose is
    kept: only the one Zellige gave follows the screen.
    """
    screens = {screen["id"]: screen for screen in hass.data[SCREENS].layout["screens"]}
    registry = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(registry, entry.entry_id):
        screen = next(
            (
                screens.get(screen_id)
                for domain, screen_id in device.identifiers
                if domain == DOMAIN
            ),
            None,
        )
        if screen is None:
            registry.async_remove_device(device.id)
        else:
            registry.async_get_or_create_from_info(
                config_entry_id=entry.entry_id, device_info=device_info(screen)
            )


class ScreenEntity(Entity):
    """What the three entities of a screen share."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, screen: Screen, key: str) -> None:
        """Name it by its key, and put it on the device of its screen."""
        self.screen_id = screen["id"]
        self._attr_translation_key = key
        self._attr_unique_id = f"{screen['id']}_{key}"
        self._attr_device_info = device_info(screen)


class PanelEntity(ScreenEntity):
    """An entity that says what the wall of its screen says, and only while it is there.

    Without a wall online on its screen, it is unavailable: it would lie to say more.
    """

    _expiry: CALLBACK_TYPE | None = None

    @property
    def shown(self) -> Shown | None:
        """Return what the wall that spoke last says, if one is online."""
        return self.hass.data[MEMORY].live_of(self.screen_id)

    @property
    def available(self) -> bool:
        """Say whether a wall shows this screen."""
        return self.shown is not None

    async def async_added_to_hass(self) -> None:
        """Follow the walls, and the end of the two minutes of the last one."""
        await super().async_added_to_hass()
        self.async_on_remove(self.hass.data[MEMORY].async_listen_live(self._follow))
        self.async_on_remove(self._stop_waiting)
        self._wait()

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Nothing here is keyed on the entity id: it stays where it is (R21)."""
        super().async_entity_id_changed(old_entity_id)

    @callback
    def _follow(self) -> None:
        self._wait()
        self.async_write_ha_state()

    @callback
    def _wait(self) -> None:
        """Look again when the wall that speaks would be taken for gone."""
        self._stop_waiting()
        if (shown := self.shown) is not None:
            self._expiry = async_track_point_in_utc_time(
                self.hass, self._expire, shown.seen_at + ONLINE_FOR
            )

    @callback
    def _expire(self, _now: object) -> None:
        # The wall may have spoken since: look again rather than take it for gone.
        self._expiry = None
        self._follow()

    @callback
    def _stop_waiting(self) -> None:
        if self._expiry is not None:
            self._expiry()
            self._expiry = None

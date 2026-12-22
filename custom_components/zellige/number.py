"""« Brightness »: how dark the wall of a screen draws itself, from 0 to 100 (R21).

It is not the brightness of the hardware: a web page cannot set that (specification 002,
R26). The wall puts a black veil over itself, more or less dense, and an automation can
change how dense.
"""

from homeassistant.components.number import NumberMode, RestoreNumber
from homeassistant.const import PERCENTAGE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import ZelligeConfigEntry
from .devices import BRIGHTNESS, ScreenEntity, async_track_screens
from .display import DISPLAY, MAX_LEVEL, MIN_LEVEL
from .layout import Screen

# Nothing here waits for Home Assistant: the level is kept at once.
PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ZelligeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the number of each screen, and of the screens made later."""
    async_track_screens(hass, entry, async_add_entities, BrightnessNumber)


def _level(value: float) -> int:
    """Bring a value to a whole level in range."""
    return min(MAX_LEVEL, max(MIN_LEVEL, round(value)))


class BrightnessNumber(ScreenEntity, RestoreNumber):
    """The level the wall of a screen is dimmed to; 100 leaves it as it is."""

    _attr_native_min_value = MIN_LEVEL
    _attr_native_max_value = MAX_LEVEL
    _attr_native_step = 1
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_mode = NumberMode.SLIDER
    _attr_native_value = MAX_LEVEL

    def __init__(self, screen: Screen) -> None:
        """Make the number of a screen."""
        super().__init__(screen, BRIGHTNESS)

    async def async_added_to_hass(self) -> None:
        """Take back the level it had, and tell the walls."""
        await super().async_added_to_hass()
        data = await self.async_get_last_number_data()
        level = (
            MAX_LEVEL
            if data is None or data.native_value is None
            else _level(data.native_value)
        )
        self._keep(level)

    async def async_will_remove_from_hass(self) -> None:
        """Let the wall go back to full light when the person turns this number off.

        An unload does not: the walls keep the level they have until it loads again.
        """
        if self.registry_entry is not None and self.registry_entry.disabled:
            self.hass.data[DISPLAY].async_forget(self.screen_id)
        await super().async_will_remove_from_hass()

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Nothing here is keyed on the entity id: it stays where it is (R21)."""
        super().async_entity_id_changed(old_entity_id)

    async def async_set_native_value(self, value: float) -> None:
        """Keep the level, and tell the walls."""
        self._keep(_level(value))
        self.async_write_ha_state()

    @callback
    def _keep(self, level: int) -> None:
        self._attr_native_value = level
        self.hass.data[DISPLAY].async_set(self.screen_id, level)

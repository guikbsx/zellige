"""« Page shown »: the page in front on the wall of a screen (R21)."""

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import ZelligeConfigEntry
from .devices import PAGE, PanelEntity, async_track_screens
from .layout import Screen
from .memory import PAGES

# Nothing here waits for Home Assistant: the wall says it, the entity follows.
PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ZelligeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the sensor of each screen, and of the screens made later."""
    async_track_screens(hass, entry, async_add_entities, PageSensor)


class PageSensor(PanelEntity, SensorEntity):
    """`1` to `5`, or `home`: true while a wall shows this screen, unavailable else."""

    _attr_device_class = SensorDeviceClass.ENUM

    def __init__(self, screen: Screen) -> None:
        """Make the sensor of a screen."""
        super().__init__(screen, PAGE)
        self._attr_options = list(PAGES)

    @property
    def native_value(self) -> str | None:
        """Return the page, or nothing when the wall does not say it."""
        return shown.page if (shown := self.shown) else None

"""« Sleep »: whether the wall of a screen sleeps (R21)."""

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import ZelligeConfigEntry
from .devices import ASLEEP, PanelEntity, async_track_screens
from .layout import Screen

# Nothing here waits for Home Assistant: the wall says it, the entity follows.
PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ZelligeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the sensor of each screen, and of the screens made later."""
    async_track_screens(hass, entry, async_add_entities, SleepSensor)


class SleepSensor(PanelEntity, BinarySensorEntity):
    """On when the wall that shows this screen sleeps.

    Read only: a server does not put a browser to sleep.
    """

    def __init__(self, screen: Screen) -> None:
        """Make the sensor of a screen."""
        super().__init__(screen, ASLEEP)

    @property
    def is_on(self) -> bool | None:
        """Return whether it sleeps, or nothing when the wall does not say it."""
        return shown.asleep if (shown := self.shown) else None

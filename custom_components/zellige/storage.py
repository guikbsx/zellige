"""The screens, kept in `.storage` and pushed to the walls that follow them."""

from collections.abc import Callable
import logging
from typing import Final

from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util.hass_dict import HassKey

from . import layout
from .const import DOMAIN
from .domains import Domains
from .layout import Layout

STORAGE_KEY: Final = f"{DOMAIN}.layout"
STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 1

_LOGGER = logging.getLogger(__name__)


class Screens:
    """The one layout document of the installation.

    It outlives the reloads of the entry, so that a reload never reads back a
    file that is still being written (A-19).
    """

    def __init__(self, hass: HomeAssistant, domains: Domains) -> None:
        """Start empty: `async_load` reads the file."""
        self.domains = domains
        self.layout = layout.empty()
        # The fingerprint of the wall script served: a wall running another reloads.
        self.wall = ""
        self._store = _store(hass)
        self._loaded = False
        self._listeners: set[Callable[[], None]] = set()

    async def async_load(self) -> None:
        """Read the document, once per run.

        Raises `probatio.Invalid` when its shape is wrong.
        """
        if self._loaded:
            return
        if (data := await self._store.async_load()) is not None:
            self.layout, problems = layout.load(data, self.domains)
            for problem in problems:
                _LOGGER.warning("A saved tile cannot be shown: %s", problem)
        self._loaded = True

    async def async_save(self, document: Layout) -> None:
        """Replace the document, already validated."""
        self.layout = document
        self._loaded = True
        await self._store.async_save(document)
        self.async_notify()

    @callback
    def async_reset(self) -> None:
        """Forget the document, once its file is gone."""
        self.layout = layout.empty()
        self._loaded = False
        self.async_notify()

    @callback
    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` on every change, until unsubscribed."""
        self._listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._listeners.discard(listener)

        return unsubscribe

    @callback
    def async_notify(self) -> None:
        """Tell the listeners to send what they follow again."""
        for listener in list(self._listeners):
            listener()


SCREENS: HassKey[Screens] = HassKey(f"{DOMAIN}_screens")


async def async_remove(hass: HomeAssistant) -> None:
    """Delete the file, even if the entry never loaded."""
    await _store(hass).async_remove()
    if screens := hass.data.get(SCREENS):
        screens.async_reset()


def _store(hass: HomeAssistant) -> Store[Layout]:
    return Store(
        hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
    )

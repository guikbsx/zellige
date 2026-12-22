"""The screens, kept in `.storage` and pushed to the walls that follow them."""

from collections.abc import Callable, Collection, Mapping
import logging
from typing import Any, Final

from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util.hass_dict import HassKey

from . import layout
from .const import DOMAIN
from .domains import Domains
from .layout import HOME_OBJECT, Layout, Unreadable

STORAGE_KEY: Final = f"{DOMAIN}.layout"
# 1.2 adds fields that all have a default: a new major version is for a change that
# the code could not read without converting the file first.
STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 2

_LOGGER = logging.getLogger(__name__)


def migrate(data: object) -> object:
    """Bring a document of version 1.1 to 1.2, and leave the rest as it is.

    Version 1.2 gives each screen, the shared "Home" page and the settings a `rev`,
    and each screen `remind_lights`. Nothing is read, rejected or removed: a tile
    that cannot be read stays in the file until its object is written, and a
    document that is no document is for the checks that follow to report. What is
    there already is kept, so that running it again changes nothing.
    """
    if not isinstance(data, dict):
        return data
    if isinstance(screens := data.get("screens"), list):
        for screen in screens:
            if isinstance(screen, dict):
                screen.setdefault("rev", 1)
                screen.setdefault("remind_lights", True)
    for name in ("home", "settings"):
        if isinstance(data.get(name), dict):
            data[name].setdefault("rev", 1)
    return data


class LayoutStore(Store[Mapping[str, Any]]):
    """The `Store` of the screens, which knows how to migrate its file (A-17)."""

    async def _async_migrate_func(
        self,
        old_major_version: int,  # noqa: ARG002
        old_minor_version: int,  # noqa: ARG002
        old_data: object,
    ) -> object:
        """Migrate a 1.1 file; Home Assistant writes the result straight away."""
        return migrate(old_data)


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
        # The tiles that could not be read are not in `layout`, but they are still in
        # the file, until the object that holds them is written. For each such object,
        # how many there are, and the object as it was read, to write it back as is.
        self._broken: dict[str, int] = {}
        self._as_read: dict[str, Mapping[str, Any]] = {}

    @property
    def unreadable(self) -> Unreadable:
        """Count the tiles that were left out, by screen and for the shared page."""
        return {
            "screens": {
                key: count for key, count in self._broken.items() if key != HOME_OBJECT
            },
            "home": self._broken.get(HOME_OBJECT, 0),
        }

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
            self._broken = layout.unreadable(self.layout, problems)
            self._as_read = {
                key: data["home"]
                if key == HOME_OBJECT
                else next(s for s in data["screens"] if s["id"] == key)
                for key in self._broken
            }
        self._loaded = True

    async def async_save(
        self, document: Layout, rewritten: Collection[str] | None = None
    ) -> None:
        """Replace the document, already validated, and keep it.

        `rewritten` names the objects the write is about: the screens by their id and
        the shared page as `HOME_OBJECT`. The others are written as they were read,
        so that no tile that could not be read is lost in silence. Without it, the
        whole document is written anew.

        The document is in place before the first wait: a write that comes next
        compares its revision with this one.
        """
        self.layout = document
        self._loaded = True
        for key in list(self._broken) if rewritten is None else rewritten:
            self._broken.pop(key, None)
            self._as_read.pop(key, None)
        await self._store.async_save(self._document_to_keep())
        self.async_notify()

    def _document_to_keep(self) -> Mapping[str, Any]:
        document: dict[str, Any] = dict(self.layout)
        if self._as_read:
            document["screens"] = [
                self._as_read.get(screen["id"], screen)
                for screen in self.layout["screens"]
            ]
            document["home"] = self._as_read.get(HOME_OBJECT, self.layout["home"])
        return document

    @callback
    def async_reset(self) -> None:
        """Forget the document, once its file is gone."""
        self.layout = layout.empty()
        self._broken = {}
        self._as_read = {}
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


def _store(hass: HomeAssistant) -> LayoutStore:
    return LayoutStore(
        hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
    )

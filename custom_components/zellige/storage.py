"""The screens, kept in `.storage` and pushed to the walls that follow them."""

from collections.abc import Callable, Collection, Mapping
from copy import deepcopy
import logging
from typing import Any, Final

from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util.hass_dict import HassKey

from . import layout, upgrade
from .const import DOMAIN
from .domains import Domains
from .layout import (
    DEFAULT_FORMAT,
    ENERGY_VIEWS,
    HOME_OBJECT,
    Home,
    Layout,
    Screen,
    Settings,
    Unreadable,
)

STORAGE_KEY: Final = f"{DOMAIN}.layout"
# The file of 0.3.0 and before, as it was, kept once for whoever goes back to it.
BACKUP_KEY: Final = f"{DOMAIN}.layout_before_0_4"
# A new major version is for a change that an older code could not take back. A minor
# one lets 0.3.0 and before have the file: it rewrites the header and reads what it
# knows (specs/006-home-screens/research.md, R1).
STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 5
# The first minor version that needs nothing posed: 1.3 changes no content of 1.2.
_COMPLETE_MINOR_VERSION: Final = 2
# The first without "Home" pages: what comes after it only adds fields that have a
# default, so that nothing is converted (1.5, the bar of a screen).
_CONVERTED_MINOR_VERSION: Final = 4

_LOGGER = logging.getLogger(__name__)


def migrate(data: object) -> object:
    """Bring a document of 1.1 to the fields of 1.3, and leave the rest as it is.

    Version 1.2 gives each screen, the shared "Home" page and the settings a `rev`,
    and each screen `remind_lights`. Version 1.3 poses nothing: a screen without a
    format is square, one without a colour follows the settings, and the "Home" page
    without `formats` is the square one for all. Nothing is read, rejected or removed:
    a tile that cannot be read stays in the file until its object is written, and a
    document that is no document is for the checks that follow to report. What is
    there already is kept, what 1.3 added to a file that 0.1.0 set back to 1.2
    included, so that running it again changes nothing.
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
        old_major_version: int,
        old_minor_version: int,
        old_data: object,
    ) -> object:
        """Migrate an older file; Home Assistant writes the result straight away.

        The file is copied aside first: the conversion of 1.4 makes screens of the
        "Home" pages, and 0.3.0 has no way to make pages of them again.
        """
        if (
            old_major_version == STORAGE_VERSION
            and old_minor_version >= _CONVERTED_MINOR_VERSION
        ):
            return old_data
        backup: Store[object] = Store(
            self.hass, old_major_version, BACKUP_KEY, minor_version=old_minor_version
        )
        # Once: a file that 0.3.0 set back and that comes again is already converted.
        if await backup.async_load() is None:
            await backup.async_save(deepcopy(old_data))
        data = old_data
        if old_minor_version < _COMPLETE_MINOR_VERSION:
            data = migrate(data)
        return upgrade.upgrade(data, await upgrade.async_names(self.hass))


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
        document["screens"] = [
            self._as_read.get(screen["id"]) or _screen_to_keep(screen)
            for screen in self.layout["screens"]
        ]
        document["settings"] = _settings_to_keep(self.layout["settings"])
        document["home"] = self._as_read.get(HOME_OBJECT) or _home_to_keep(
            self.layout["home"]
        )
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


# What an earlier version does not know stays out of the file until it is used, so
# that going back to 0.3.0 still reads it (specs/004, specs/006).
def _screen_to_keep(screen: Screen) -> Mapping[str, Any]:
    kept: dict[str, Any] = dict(screen)
    # One room or none is written as 0.3.0 wrote it.
    if len(screen["area_ids"]) <= 1:
        del kept["area_ids"]
        kept["area_id"] = next(iter(screen["area_ids"]), None)
    if kept["format"] == DEFAULT_FORMAT:
        del kept["format"]
    if kept["color"] is None:
        del kept["color"]
    if kept["actions"] is None:
        del kept["actions"]
    if kept["bar"] == layout.default_bar():
        del kept["bar"]
    return kept


def _home_to_keep(home: Home) -> Mapping[str, Any]:
    kept: dict[str, Any] = dict(home)
    if kept["actions"] is None:
        del kept["actions"]
    if not kept["hidden_areas"]:
        del kept["hidden_areas"]
    return kept


def _settings_to_keep(settings: Settings) -> Mapping[str, Any]:
    kept: dict[str, Any] = dict(settings)
    if kept["energy_view"] == ENERGY_VIEWS[0]:
        del kept["energy_view"]
    return kept


SCREENS: HassKey[Screens] = HassKey(f"{DOMAIN}_screens")


async def async_remove(hass: HomeAssistant) -> None:
    """Delete the file and its copy, even if the entry never loaded."""
    await _store(hass).async_remove()
    await Store(hass, STORAGE_VERSION, BACKUP_KEY).async_remove()
    if screens := hass.data.get(SCREENS):
        screens.async_reset()


def _store(hass: HomeAssistant) -> LayoutStore:
    return LayoutStore(
        hass, STORAGE_VERSION, STORAGE_KEY, minor_version=STORAGE_MINOR_VERSION
    )

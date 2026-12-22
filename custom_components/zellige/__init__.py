"""Zellige Dashboard: tiled dashboards for wall screens."""

from dataclasses import dataclass
from functools import partial
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError, UnsupportedStorageVersionError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration
import probatio

from . import domains, memory, panel, static_files, storage, suggestions, websocket
from .const import DEVELOPMENT_VERSION, DOMAIN, PANEL_ENTRY, WALL_ENTRY

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

_LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class ZelligeData:
    """What the loaded entry serves."""

    version: str
    panel_fingerprint: str
    wall_fingerprint: str


type ZelligeConfigEntry = ConfigEntry[ZelligeData]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:  # noqa: ARG001
    """Serve the interface and take the commands, once per run."""
    await static_files.async_register(hass)
    table = await hass.async_add_executor_job(domains.load)
    screens = hass.data[storage.SCREENS] = storage.Screens(hass, table)
    marks = hass.data[memory.MEMORY] = memory.Memory(hass)
    hass.data[suggestions.SUGGESTIONS] = suggestions.Suggestions(hass)
    # A screen that is deleted takes its marks with it, and so does one that is not
    # in the file any more.
    screens.async_listen(
        lambda: marks.async_keep_screens({s["id"] for s in screens.layout["screens"]})
    )
    websocket.async_register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ZelligeConfigEntry) -> None:
    """Read the screens, then add the tab and the wall."""
    panel_fingerprint = await static_files.async_fingerprint(hass, PANEL_ENTRY)
    wall_fingerprint = await static_files.async_fingerprint(hass, WALL_ENTRY)
    if panel_fingerprint is None or wall_fingerprint is None:
        raise ConfigEntryError(
            translation_domain=DOMAIN, translation_key="frontend_missing"
        )
    screens = hass.data[storage.SCREENS]
    try:
        await screens.async_load()
        await hass.data[memory.MEMORY].async_load()
    except UnsupportedStorageVersionError as err:
        _LOGGER.error("The saved screens cannot be read: %s", err)  # noqa: TRY400
        raise ConfigEntryError(
            translation_domain=DOMAIN, translation_key="storage_too_new"
        ) from err
    except probatio.Invalid as err:
        _LOGGER.error("The saved screens cannot be read: %s", err)  # noqa: TRY400
        raise ConfigEntryError(
            translation_domain=DOMAIN, translation_key="storage_invalid"
        ) from err
    integration = await async_get_integration(hass, DOMAIN)
    entry.runtime_data = ZelligeData(
        str(integration.version), panel_fingerprint, wall_fingerprint
    )
    entry.async_on_unload(partial(panel.async_remove, hass))
    version = entry.runtime_data.version
    await panel.async_register_tab(hass, version, panel_fingerprint)
    await panel.async_register_wall(hass, version, wall_fingerprint)
    screens.wall = wall_fingerprint
    screens.async_notify()
    # Files are cached for a month: in development, pick up each new build.
    if version == DEVELOPMENT_VERSION:
        served = {PANEL_ENTRY: panel_fingerprint, WALL_ENTRY: wall_fingerprint}
        reload = partial(hass.config_entries.async_schedule_reload, entry.entry_id)
        entry.async_on_unload(static_files.async_watch(hass, served, reload))


async def async_unload_entry(hass: HomeAssistant, entry: ZelligeConfigEntry) -> None:
    """Unload: what was added is removed by the `async_on_unload` callbacks."""


async def async_remove_entry(hass: HomeAssistant, entry: ZelligeConfigEntry) -> None:  # noqa: ARG001
    """Take the screens and the panels away, each file on its own (A-14)."""
    for remove in (storage.async_remove, memory.async_remove):
        try:
            await remove(hass)
        except Exception:
            # One file that cannot be deleted must not keep the other.
            _LOGGER.exception("A file of Zellige could not be removed")

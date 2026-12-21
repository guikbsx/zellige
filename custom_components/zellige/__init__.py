"""Zellige Dashboard: tiled dashboards for wall screens."""

from dataclasses import dataclass
from functools import partial

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from . import panel, static_files
from .const import DEVELOPMENT_VERSION, DOMAIN

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@dataclass(frozen=True)
class ZelligeData:
    """What the loaded entry serves."""

    version: str
    fingerprint: str


type ZelligeConfigEntry = ConfigEntry[ZelligeData]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:  # noqa: ARG001
    """Serve the interface."""
    await static_files.async_register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ZelligeConfigEntry) -> None:
    """Add the sidebar tab."""
    fingerprint = await static_files.async_fingerprint(hass)
    if fingerprint is None:
        raise ConfigEntryError(
            translation_domain=DOMAIN, translation_key="frontend_missing"
        )
    integration = await async_get_integration(hass, DOMAIN)
    entry.runtime_data = ZelligeData(str(integration.version), fingerprint)
    await panel.async_register(hass, entry.runtime_data.version, fingerprint)
    entry.async_on_unload(partial(panel.async_remove, hass))
    # Files are cached for a month: in development, pick up each new build.
    if entry.runtime_data.version == DEVELOPMENT_VERSION:
        reload = partial(hass.config_entries.async_schedule_reload, entry.entry_id)
        entry.async_on_unload(static_files.async_watch(hass, fingerprint, reload))


async def async_unload_entry(hass: HomeAssistant, entry: ZelligeConfigEntry) -> None:
    """Unload: what was added is removed by the `async_on_unload` callbacks."""

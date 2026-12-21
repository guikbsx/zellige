"""Downloadable diagnostics."""

from typing import Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from . import ZelligeConfigEntry
from .const import DOMAIN


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: ZelligeConfigEntry
) -> dict[str, Any]:
    """Return the version and the interface served.

    Nothing here is personal: redact what could be before adding it (A-37).
    """
    integration = await async_get_integration(hass, DOMAIN)
    # An entry that failed to set up serves nothing, and has no runtime data.
    served = (
        entry.runtime_data.fingerprint
        if entry.state is ConfigEntryState.LOADED
        else None
    )
    return {
        "version": str(integration.version),
        "frontend": {"fingerprint": served},
    }

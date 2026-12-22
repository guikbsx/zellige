"""Downloadable diagnostics."""

from typing import Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from . import ZelligeConfigEntry, memory
from .const import DOMAIN
from .storage import SCREENS, STORAGE_MINOR_VERSION, STORAGE_VERSION


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: ZelligeConfigEntry
) -> dict[str, Any]:
    """Return versions, what is served, and how many screens and panels there are.

    No name of a screen, a panel, a room or an entity: nothing here is personal (A-37).
    """
    integration = await async_get_integration(hass, DOMAIN)
    # An entry that failed to set up serves nothing, and has no runtime data.
    served = entry.runtime_data if entry.state is ConfigEntryState.LOADED else None
    return {
        "version": str(integration.version),
        "frontend": {
            "fingerprint": served.panel_fingerprint if served else None,
            "wall_fingerprint": served.wall_fingerprint if served else None,
        },
        "storage": {
            "version": f"{STORAGE_VERSION}.{STORAGE_MINOR_VERSION}",
            "screens": len(hass.data[SCREENS].layout["screens"]) if served else None,
            "editor": {
                "version": f"{memory.STORAGE_VERSION}.{memory.STORAGE_MINOR_VERSION}",
                "panels": len(hass.data[memory.MEMORY].panels) if served else None,
            },
        },
    }

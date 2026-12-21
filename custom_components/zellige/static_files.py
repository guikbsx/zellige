"""Serve the built interface from the integration folder."""

import hashlib
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN, PANEL_ENTRY, STATIC_URL

STATIC_DIR = Path(__file__).parent / "static"

# A static path cannot be removed: this survives reloads, not restarts (A-27).
_REGISTERED: HassKey[bool] = HassKey(f"{DOMAIN}_static_path")


async def async_register(hass: HomeAssistant) -> None:
    """Register the static path, once per run."""
    if hass.http is None or not await hass.async_add_executor_job(STATIC_DIR.is_dir):
        return
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC_URL, str(STATIC_DIR), cache_headers=True)]
    )
    hass.data[_REGISTERED] = True


async def async_fingerprint(hass: HomeAssistant) -> str | None:
    """Return the fingerprint of the entry script, or None if it cannot be served."""
    # A folder that appeared after the start is not registered: only a restart helps.
    if not hass.data.get(_REGISTERED):
        return None
    return await hass.async_add_executor_job(_fingerprint, STATIC_DIR / PANEL_ENTRY)


def _fingerprint(script: Path) -> str | None:
    try:
        content = script.read_bytes()
    except FileNotFoundError:
        return None
    return hashlib.sha256(content).hexdigest()[:16] if content else None

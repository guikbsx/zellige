"""Serve the built interface from the integration folder."""

from collections.abc import Callable
from datetime import datetime, timedelta
import hashlib
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN, STATIC_URL

STATIC_DIR = Path(__file__).parent / "static"
WATCH_INTERVAL = timedelta(seconds=2)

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


async def async_fingerprint(hass: HomeAssistant, script: str) -> str | None:
    """Return the fingerprint of an entry script, or None if it cannot be served."""
    # A folder that appeared after the start is not registered: only a restart helps.
    if not hass.data.get(_REGISTERED):
        return None
    return await hass.async_add_executor_job(_fingerprint, STATIC_DIR / script)


@callback
def async_watch(
    hass: HomeAssistant, served: dict[str, str], on_change: Callable[[], None]
) -> CALLBACK_TYPE:
    """Call `on_change` when a script of `served` is rewritten, until unsubscribed."""

    async def check(_now: datetime) -> None:
        for script, fingerprint in served.items():
            current = await async_fingerprint(hass, script)
            # None while a build is writing: keep what is served.
            if current not in (None, fingerprint):
                on_change()
                return

    return async_track_time_interval(
        hass, check, WATCH_INTERVAL, cancel_on_shutdown=True
    )


def _fingerprint(script: Path) -> str | None:
    try:
        content = script.read_bytes()
    except FileNotFoundError:
        return None
    return hashlib.sha256(content).hexdigest()[:16] if content else None

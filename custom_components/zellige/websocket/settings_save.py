"""`zellige/settings/save`: replace the settings of the installation."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import edit, layout
from ..const import DOMAIN
from ..storage import SCREENS
from .common import require_loaded, write


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/settings/save",
        probatio.Required("base_rev"): layout.REVISION,
        probatio.Required("settings"): dict,
    }
)
@require_loaded
@websocket_api.async_response
async def save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Check the whole document with the settings as they will be, then keep it."""
    screens = hass.data[SCREENS]
    await write(
        connection,
        msg,
        screens,
        lambda: edit.save_settings(
            screens.layout, msg["base_rev"], msg["settings"], screens.domains
        ),
    )

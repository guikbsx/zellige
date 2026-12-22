"""`zellige/screens/delete`: remove a screen and the tiles that show it."""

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
        probatio.Required("type"): f"{DOMAIN}/screens/delete",
        probatio.Required("screen_id"): str,
        probatio.Required("base_rev"): layout.REVISION,
    }
)
@require_loaded
@websocket_api.async_response
async def delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Remove the screen and its tiles from every page, in one write."""
    screens = hass.data[SCREENS]
    await write(
        connection,
        msg,
        screens,
        lambda: edit.delete(screens.layout, msg["screen_id"], msg["base_rev"]),
    )
